<?php
declare(strict_types=1);
final class Auth
{
    public static function boot(): void
    {
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        session_name('hemolink_session');
        $secure =
            Database::setting('COOKIE_SECURE') === 'true' ||
            (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
        if (isset($_SESSION['expires']) && (int) $_SESSION['expires'] < time()) {
            $_SESSION = [];
            session_regenerate_id(true);
        }
        if (!isset($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
    }
    public static function csrf(): string
    {
        return $_SESSION['csrf'];
    }
    public static function checkCsrf(): void
    {
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (
            !is_string($token) ||
            !hash_equals(self::csrf(), $token) ||
            ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site'
        ) {
            throw new HttpError('Your security token expired. Refresh and try again.', 403);
        }
    }
    public static function login(int $id): void
    {
        session_regenerate_id(true);
        $st = Database::connect()->prepare(
            'SELECT session_version FROM users WHERE id=? AND disabled=0',
        );
        $st->execute([$id]);
        $version = $st->fetchColumn();
        if ($version === false) {
            throw new HttpError('Account is not available.', 403);
        }
        $_SESSION['session_version'] = (int) $version;
        $_SESSION['user_id'] = $id;
        $_SESSION['expires'] = time() + 7 * 86400;
    }
    public static function logout(): void
    {
        $token = self::csrf();
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf'] = $token;
    }
    public static function user(PDO $db): ?array
    {
        if (!isset($_SESSION['user_id'])) {
            return null;
        }
        $u = (new User($db))->viewer(
            (int) $_SESSION['user_id'],
            (int) ($_SESSION['session_version'] ?? -1),
        );
        if (!$u) {
            self::logout();
        }
        return $u;
    }
    public static function requireRole(PDO $db, ?string $role = null): array
    {
        $u = self::user($db);
        if (!$u) {
            throw new HttpError('Please log in to continue.', 401);
        }
        if ($role !== null && $u['role'] !== $role) {
            throw new HttpError('This action is not available for your account role.', 403);
        }
        return $u;
    }
    public static function throttle(): void
    {
        $a = $_SESSION['auth_attempts'] ?? ['until' => 0, 'count' => 0];
        if ($a['until'] < time()) {
            $a = ['until' => time() + 900, 'count' => 0];
        }
        $a['count']++;
        $_SESSION['auth_attempts'] = $a;
        if ($a['count'] > 50) {
            throw new HttpError('Too many attempts. Try again in 15 minutes.', 429);
        }
    }
}
