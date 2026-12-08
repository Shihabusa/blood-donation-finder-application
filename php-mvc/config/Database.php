<?php
declare(strict_types=1);
final class Database
{
    private static ?PDO $instance = null;
    private static ?array $local = null;
    private function __construct() {}
    public static function setting(string $key, string $fallback = ''): string
    {
        $env = getenv($key);
        if ($env !== false && $env !== '') {
            return $env;
        }
        if (self::$local === null) {
            $file = __DIR__ . '/local.php';
            self::$local = is_file($file) ? (array) require $file : [];
        }
        return (string) (self::$local[$key] ?? $fallback);
    }
    public static function connect(): PDO
    {
        if (self::$instance !== null) {
            return self::$instance;
        }
        $host = self::setting('DB_HOST', '127.0.0.1');
        $port = self::setting('DB_PORT', '3306');
        $name = self::setting('DB_NAME', 'hemolink');
        $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
            PDO::ATTR_TIMEOUT => 8,
        ];
        $cert = self::setting('DB_SSL_CA');
        if ($cert !== '') {
            $options[PDO::MYSQL_ATTR_SSL_CA] = $cert;
            $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
        }
        $pdo = new PDO(
            $dsn,
            self::setting('DB_USER', 'hemolink'),
            self::setting('DB_PASS'),
            $options,
        );
        $pdo->prepare("SET time_zone = '+06:00'")->execute();
        self::$instance = $pdo;
        // Activate the locked installation seed exactly once, never a public default password.
        $initial = self::setting('ADMIN_PASSWORD');
        if ($initial !== '' && strlen($initial) >= 14 && strlen($initial) <= 72) {
            $s = $pdo->prepare(
                "SELECT id FROM users WHERE role='admin' AND password_hash='!activate-on-install' LIMIT 1",
            );
            $s->execute();
            $id = $s->fetchColumn();
            if ($id !== false) {
                $email = strtolower(self::setting('ADMIN_EMAIL', 'admin@hemolink.local'));
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    throw new RuntimeException('Invalid administrator configuration.');
                }
                $s = $pdo->prepare(
                    "UPDATE users SET email=?, password_hash=? WHERE id=? AND password_hash='!activate-on-install'",
                );
                $s->execute([$email, password_hash($initial, PASSWORD_DEFAULT), $id]);
            }
        }
        return $pdo;
    }
}
