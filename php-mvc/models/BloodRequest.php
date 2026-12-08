<?php
declare(strict_types=1);
final class BloodRequest extends Model
{
    public function listing(?int $seeker = null, bool $all = false): array
    {
        $where =
            $seeker !== null
                ? 'r.seeker_id=?'
                : ($all
                    ? '1=1'
                    : "r.status='Open' AND r.needed_by>=CURDATE()");
        $rows = $this->all(
            "SELECT r.id,r.blood_group AS bloodGroup,r.hospital,z.name AS district,r.area,r.urgency,r.units,r.status,r.notes,r.needed_by AS neededBy,r.created_at AS createdAt,(SELECT COUNT(*) FROM request_responses x WHERE x.request_id=r.id) AS offers FROM blood_requests r JOIN districts z ON z.id=r.district_id WHERE {$where} ORDER BY r.created_at DESC,r.id DESC LIMIT 250",
            $seeker === null ? [] : [$seeker],
        );
        foreach ($rows as &$r) {
            $r['createdAt'] = (new DateTimeImmutable(
                $r['createdAt'],
                new DateTimeZone('Asia/Dhaka'),
            ))->format(DATE_ATOM);
            $r['units'] = (int) $r['units'];
            $r['offers'] = (int) $r['offers'];
        }
        unset($r);
        return $rows;
    }
    public function create(int $uid, array $b): int
    {
        $bg = Validator::group($b['bloodGroup'] ?? '');
        $loc = (new Donor($this->db))->location($b);
        $hospital = Validator::text($b['hospital'] ?? null, 'hospital name', 3, 160);
        $units = filter_var($b['units'] ?? 0, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1, 'max_range' => 20],
        ]);
        if ($units === false) {
            throw new HttpError('Choose between 1 and 20 units.');
        }
        $urgency = $b['urgency'] ?? '';
        if (!in_array($urgency, ['Critical', 'Urgent', 'Normal'], true)) {
            throw new HttpError('Choose a valid urgency.');
        }
        $needed = Validator::dateValue($b['neededBy'] ?? null);
        if ($needed < date('Y-m-d') || $needed > date('Y-m-d', strtotime('+90 days'))) {
            throw new HttpError('Needed-by date must be within the next 90 days.');
        }
        $notes = Validator::text($b['notes'] ?? '', 'additional details', 0, 1000);
        $this->run(
            'INSERT INTO blood_requests(seeker_id,blood_group,hospital,district_id,area,units,urgency,needed_by,notes) VALUES(?,?,?,?,?,?,?,?,?)',
            [
                $uid,
                $bg,
                $hospital,
                $loc['districtId'],
                $loc['area'],
                $units,
                $urgency,
                $needed,
                $notes,
            ],
        );
        return (int) $this->db->lastInsertId();
    }
    public function offer(int $uid, int $rid): void
    {
        $this->atomic(function () use ($uid, $rid) {
            $r = $this->one(
                "SELECT blood_group FROM blood_requests WHERE id=? AND status='Open' AND needed_by>=CURDATE() FOR UPDATE",
                [$rid],
            );
            if (!$r) {
                throw new HttpError('This request is no longer open.', 409);
            }
            $d = $this->one(
                'SELECT id,blood_group,is_available,(last_donation_date IS NULL OR DATEDIFF(CURDATE(),last_donation_date)>=90) AS eligible FROM donors WHERE user_id=? FOR UPDATE',
                [$uid],
            );
            if (!$d || !$d['is_available'] || !$d['eligible']) {
                throw new HttpError(
                    'You must be available and outside the 90-day cooldown to offer.',
                    409,
                );
            }
            if ($d['blood_group'] !== $r['blood_group']) {
                throw new HttpError('Your blood group does not match this request.', 409);
            }
            if (
                $this->one('SELECT id FROM request_responses WHERE request_id=? AND donor_id=?', [
                    $rid,
                    $d['id'],
                ])
            ) {
                throw new HttpError('You have already offered to help with this request.', 409);
            }
            $this->run('INSERT INTO request_responses(request_id,donor_id) VALUES(?,?)', [
                $rid,
                $d['id'],
            ]);
        });
    }
    public function fulfill(array $u, int $id): void
    {
        $where = $u['role'] === 'admin' ? '' : ' AND seeker_id=?';
        $args = $u['role'] === 'admin' ? [$id] : [$id, $u['id']];
        $st = $this->run(
            "UPDATE blood_requests SET status='Fulfilled' WHERE id=? AND status='Open'" . $where,
            $args,
        );
        if (!$st->rowCount()) {
            throw new HttpError('Open request not found.', 404);
        }
    }
    public function replies(array $u): array
    {
        $where = match ($u['role']) {
            'seeker' => 'r.seeker_id=?',
            'donor' => 'd.user_id=?',
            'admin' => '1=1',
            default => '1=0',
        };
        return $this->all(
            "SELECT x.id,r.id AS requestId,u.name,u.phone,u.email,d.blood_group AS bloodGroup,r.hospital,r.status FROM request_responses x JOIN blood_requests r ON r.id=x.request_id JOIN donors d ON d.id=x.donor_id JOIN users u ON u.id=d.user_id WHERE {$where} ORDER BY x.id DESC LIMIT 250",
            $u['role'] === 'admin' ? [] : [$u['id']],
        );
    }
}
