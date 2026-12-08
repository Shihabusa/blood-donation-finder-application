<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit();
}
require dirname(__DIR__) . '/config/Database.php';
$email = strtolower(trim(Database::setting('ADMIN_EMAIL', 'admin@hemolink.local')));
$pass = Database::setting('ADMIN_PASSWORD');
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 14 || strlen($pass) > 72) {
    fwrite(STDERR, "Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of 14–72 bytes.\n");
    exit(1);
}
try {
    $db = Database::connect();
    $db->beginTransaction();
    $s = $db->prepare("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1 FOR UPDATE");
    $s->execute();
    $id = $s->fetchColumn();
    if ($id !== false) {
        $s = $db->prepare(
            'UPDATE users SET email=?,password_hash=?,disabled=0,locked_until=NULL,failed_logins=0,session_version=session_version+1 WHERE id=?',
        );
        $s->execute([$email, password_hash($pass, PASSWORD_DEFAULT), $id]);
    } else {
        $s = $db->prepare(
            "INSERT INTO users(name,email,password_hash,role) VALUES('Network Administrator',?,?,'admin')",
        );
        $s->execute([$email, password_hash($pass, PASSWORD_DEFAULT)]);
    }
    $db->commit();
    fwrite(
        STDOUT,
        "Administrator provisioned. Remove the bootstrap password from deployment settings.\n",
    );
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(
        STDERR,
        "Could not provision administrator. Check database settings, imported schema, and email uniqueness.\n",
    );
    exit(1);
}
