<?php
declare(strict_types=1);
// Optional shared-hosting fallback: copy to local.php outside the public document root.
// Supply the database account issued by your host. Never commit local.php.
return [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'hemolink',
    'DB_USER' => 'hemolink',
    'DB_PASS' => '',
    'COOKIE_SECURE' => 'true',
    'ADMIN_EMAIL' => 'admin@hemolink.local',
    'ADMIN_PASSWORD' => '',
    'DB_SSL_CA' => '',
];
