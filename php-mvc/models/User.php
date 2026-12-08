<?php
declare(strict_types=1);
final class User extends Model
{
    public function viewer(int $id, int $version): ?array
    {
        return $this->one(
            'SELECT id,name,email,role,phone FROM users WHERE id=? AND disabled=0 AND session_version=?',
            [$id, $version],
        );
    }
    public function register(array $b): int
    {
        $name = Validator::text($b['name'] ?? null, 'name', 2, 100);
        $email = strtolower(Validator::text($b['email'] ?? null, 'email', 4, 180));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new HttpError('Enter a valid email address.');
        }
        $pass = $b['password'] ?? null;
        if (!is_string($pass) || strlen($pass) < 10 || strlen($pass) > 72) {
            throw new HttpError('Use a password between 10 and 72 bytes.');
        }
        $phone = preg_replace(
            '/[\s-]/',
            '',
            Validator::text($b['phone'] ?? null, 'phone number', 11, 16),
        );
        if (!preg_match('/^(?:\+?88)?01[3-9]\d{8}$/D', $phone)) {
            throw new HttpError('Enter a valid Bangladesh mobile number.');
        }
        $role = $b['role'] ?? '';
        if (!in_array($role, ['donor', 'seeker'], true)) {
            throw new HttpError('Choose a donor or seeker account.');
        }
        if (($b['consent'] ?? false) !== true) {
            throw new HttpError('Confirm the community agreement.');
        }
        $profile = null;
        if ($role === 'donor') {
            $donor = new Donor($this->db);
            $profile = $donor->location($b);
            $profile['bloodGroup'] = Validator::group($b['bloodGroup'] ?? '');
            $last = empty($b['lastDonationDate'])
                ? null
                : Validator::dateValue($b['lastDonationDate']);
            if ($last !== null && $last > date('Y-m-d')) {
                throw new HttpError('Last donation cannot be in the future.');
            }
            $profile['last'] = $last;
        }
        $hash = password_hash($pass, PASSWORD_DEFAULT);
        return $this->atomic(function () use ($name, $email, $phone, $role, $hash, $profile) {
            $this->run('INSERT INTO users(name,email,phone,role,password_hash) VALUES(?,?,?,?,?)', [
                $name,
                $email,
                $phone,
                $role,
                $hash,
            ]);
            $uid = (int) $this->db->lastInsertId();
            if ($profile) {
                $this->run(
                    'INSERT INTO donors(user_id,blood_group,district_id,area,last_donation_date) VALUES(?,?,?,?,?)',
                    [
                        $uid,
                        $profile['bloodGroup'],
                        $profile['districtId'],
                        $profile['area'],
                        $profile['last'],
                    ],
                );
                $did = (int) $this->db->lastInsertId();
                if ($profile['last']) {
                    $this->run(
                        'INSERT INTO donations(donor_id,donation_date,hospital) VALUES(?,?,?)',
                        [$did, $profile['last'], 'Previous donation (self-reported)'],
                    );
                }
            }
            return $uid;
        });
    }
    public function authenticate(string $email, string $password): int
    {
        $u = $this->one(
            'SELECT id,password_hash,disabled,locked_until,failed_logins FROM users WHERE email=?',
            [strtolower($email)],
        );
        if ($u && $u['locked_until'] && strtotime($u['locked_until']) > time()) {
            throw new HttpError('Please wait 15 minutes before trying again.', 429);
        }
        $hash =
            $u['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
        $valid = password_verify($password, $hash);
        if (!$u || !$valid || $u['disabled']) {
            if ($u) {
                $this->run(
                    'UPDATE users SET locked_until=IF(failed_logins>=9,DATE_ADD(NOW(),INTERVAL 15 MINUTE),NULL),failed_logins=failed_logins+1 WHERE id=?',
                    [$u['id']],
                );
            }
            throw new HttpError(
                'The email or password is incorrect, or the account is inactive.',
                401,
            );
        }
        $this->run('UPDATE users SET failed_logins=0,locked_until=NULL WHERE id=?', [$u['id']]);
        if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
            $this->run('UPDATE users SET password_hash=? WHERE id=?', [
                password_hash($password, PASSWORD_DEFAULT),
                $u['id'],
            ]);
        }
        return (int) $u['id'];
    }
    public function members(): array
    {
        $rows = $this->all(
            'SELECT id,name,email,role,disabled FROM users ORDER BY id DESC LIMIT 500',
        );
        foreach ($rows as &$u) {
            $u['disabled'] = (bool) $u['disabled'];
        }
        unset($u);
        return $rows;
    }
    public function setDisabled(int $id, bool $disabled): void
    {
        if (!$this->one('SELECT id FROM users WHERE id=?', [$id])) {
            throw new HttpError('Account not found.', 404);
        }
        $this->run('UPDATE users SET disabled=?,session_version=session_version+1 WHERE id=?', [
            $disabled,
            $id,
        ]);
    }
}
