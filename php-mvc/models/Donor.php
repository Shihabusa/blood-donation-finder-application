<?php
declare(strict_types=1);
final class Donor extends Model
{
    private const ELIGIBLE = 'u.disabled=0 AND d.is_available=1 AND (d.last_donation_date IS NULL OR DATEDIFF(CURDATE(),d.last_donation_date)>=90)';
    public function districts(): array
    {
        $rows = $this->all('SELECT id,name,areas FROM districts ORDER BY id');
        foreach ($rows as &$d) {
            $d['areas'] = json_decode($d['areas'], true, 16, JSON_THROW_ON_ERROR);
        }
        unset($d);
        return $rows;
    }
    public function location(array $b): array
    {
        $id = Validator::id($b['districtId'] ?? null);
        $d = $this->one('SELECT areas FROM districts WHERE id=?', [$id]);
        $area = $b['area'] ?? null;
        if (!$d || !is_string($area) || !in_array($area, json_decode($d['areas'], true), true)) {
            throw new HttpError('Select a district and one of its areas.');
        }
        return ['districtId' => $id, 'area' => $area];
    }
    public function find(array $filters = []): array
    {
        $where = [self::ELIGIBLE];
        $args = [];
        foreach (
            ['bloodGroup' => 'd.blood_group', 'district' => 'd.district_id', 'area' => 'd.area']
            as $key => $col
        ) {
            if (isset($filters[$key]) && $filters[$key] !== '') {
                if (!is_scalar($filters[$key])) {
                    throw new HttpError('Invalid filter.');
                }
                $where[] = $col . '=?';
                $args[] =
                    $key === 'district' ? Validator::id($filters[$key]) : (string) $filters[$key];
            }
        }
        $joins =
            ' FROM donors d JOIN users u ON u.id=d.user_id JOIN districts z ON z.id=d.district_id WHERE ' .
            implode(' AND ', $where);
        $total = (int) $this->run('SELECT COUNT(*)' . $joins, $args)->fetchColumn();
        $take = max(1, min(48, (int) ($filters['limit'] ?? 4)));
        $skip = max(0, min(100000, (int) ($filters['offset'] ?? 0)));
        $list = $this->all(
            'SELECT d.id,u.name,d.blood_group AS bloodGroup,z.name AS district,d.area,d.last_donation_date AS lastDonationDate,(SELECT COUNT(*) FROM donations h WHERE h.donor_id=d.id) AS donationCount' .
                $joins .
                ' ORDER BY d.id LIMIT ? OFFSET ?',
            [...$args, $take, $skip],
        );
        return ['donors' => $list, 'total' => $total];
    }
    public function profile(int $uid): ?array
    {
        $d = $this->one(
            'SELECT id,blood_group AS bloodGroup,district_id AS districtId,area,is_available AS isAvailable,last_donation_date AS lastDonationDate,IF(last_donation_date IS NULL,0,GREATEST(0,90-DATEDIFF(CURDATE(),last_donation_date))) AS cooldown FROM donors WHERE user_id=?',
            [$uid],
        );
        if ($d) {
            $d['isAvailable'] = (bool) $d['isAvailable'];
            $d['cooldown'] = (int) $d['cooldown'];
        }
        return $d;
    }
    public function history(int $id): array
    {
        return $this->all(
            'SELECT id,donation_date AS donationDate,hospital FROM donations WHERE donor_id=? ORDER BY donation_date DESC',
            [$id],
        );
    }
    public function donationCount(): int
    {
        return (int) $this->run('SELECT COUNT(*) FROM donations')->fetchColumn();
    }
    public function availability(int $uid, bool $value): void
    {
        $this->run('UPDATE donors SET is_available=? WHERE user_id=?', [$value, $uid]);
    }
    public function record(int $uid, string $day, string $hospital): void
    {
        if ($day > date('Y-m-d')) {
            throw new HttpError('A donation cannot be recorded in the future.');
        }
        $this->atomic(function () use ($uid, $day, $hospital) {
            $d = $this->one('SELECT id,last_donation_date FROM donors WHERE user_id=? FOR UPDATE', [
                $uid,
            ]);
            if (!$d) {
                throw new HttpError('Donor profile not found.', 404);
            }
            if (
                $d['last_donation_date'] &&
                $day <
                    (new DateTimeImmutable($d['last_donation_date']))
                        ->modify('+90 days')
                        ->format('Y-m-d')
            ) {
                throw new HttpError('Donations must be at least 90 days apart.');
            }
            $this->run('INSERT INTO donations(donor_id,donation_date,hospital) VALUES(?,?,?)', [
                $d['id'],
                $day,
                $hospital,
            ]);
            $this->run('UPDATE donors SET last_donation_date=? WHERE id=?', [$day, $d['id']]);
        });
    }
}
