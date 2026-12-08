<?php
declare(strict_types=1);
ini_set('display_errors', '0');
date_default_timezone_set('Asia/Dhaka');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
header(
    "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
);
require __DIR__ . '/config/Database.php';
require __DIR__ . '/core/Controller.php';
require __DIR__ . '/core/Validator.php';
require __DIR__ . '/core/Model.php';
require __DIR__ . '/core/Auth.php';
require __DIR__ . '/core/Router.php';
spl_autoload_register(static function (string $class): void {
    if (!preg_match('/^[A-Za-z]+$/D', $class)) {
        return;
    }
    foreach (['models', 'controllers'] as $dir) {
        $p = __DIR__ . "/{$dir}/{$class}.php";
        if (is_file($p)) {
            require $p;
            return;
        }
    }
});
try {
    Auth::boot();
    $pdo = Database::connect();
    $router = new Router();
    $public = new PublicController($pdo);
    $auth = new AuthController($pdo);
    $donor = new DonorController($pdo);
    $seeker = new SeekerController($pdo);
    $admin = new AdminController($pdo);
    $reads = [
        'session' => [$auth, 'session'],
        'overview' => [$public, 'overview'],
        'donors' => [$public, 'donors'],
        'requests' => [$public, 'requests'],
        'dashboard' => [$public, 'dashboard'],
    ];
    $writes = [
        'login' => [$auth, 'login'],
        'register' => [$auth, 'register'],
        'logout' => [$auth, 'logout'],
        'availability' => [$donor, 'availability'],
        'donation' => [$donor, 'donation'],
        'offer' => [$donor, 'offer'],
        'createRequest' => [$seeker, 'store'],
        'fulfill' => [$seeker, 'fulfill'],
        'memberStatus' => [$admin, 'memberStatus'],
    ];
    $router->get('/', [$public, 'index']);
    $router->get('/api/health', [$public, 'health']);
    // The shared Fetch client uses an allow-listed gateway. Clean resource routes are also available.
    $router->get('/api/network', static function () use ($reads) {
        $a = $_GET['action'] ?? '';
        if (!is_string($a) || !isset($reads[$a])) {
            throw new HttpError('Unknown network resource.', 404);
        }
        $reads[$a]();
    });
    $router->post('/api/network', static function () use ($writes) {
        $a = Controller::input()['action'] ?? '';
        if (!is_string($a) || !isset($writes[$a])) {
            throw new HttpError('Unknown network action.', 404);
        }
        $writes[$a]();
    });
    $router->get('/api/donors', [$public, 'donors']);
    $router->get('/api/blood-requests', [$public, 'requests']);
    $router->get('/auth/session', [$auth, 'session']);
    $router->post('/auth/register', [$auth, 'register']);
    $router->post('/auth/login', [$auth, 'login']);
    $router->post('/auth/logout', [$auth, 'logout']);
    $router->get('/donor/dashboard', [$donor, 'dashboard']);
    $router->post('/donor/availability', [$donor, 'availability']);
    $router->post('/donor/donations', [$donor, 'donation']);
    $router->post('/donor/offers', [$donor, 'offer']);
    $router->get('/seeker/dashboard', [$seeker, 'dashboard']);
    $router->post('/seeker/requests', [$seeker, 'store']);
    $router->post('/seeker/requests/fulfill', [$seeker, 'fulfill']);
    $router->get('/admin/dashboard', [$admin, 'dashboard']);
    $router->post('/admin/members/status', [$admin, 'memberStatus']);
    $router->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', $_SERVER['REQUEST_URI'] ?? '/');
} catch (Throwable $e) {
    $status = $e instanceof HttpError ? $e->getCode() : 500;
    $message =
        $e instanceof HttpError
            ? $e->getMessage()
            : 'The network is temporarily unavailable. Please try again.';
    if ($e instanceof PDOException && ($e->errorInfo[1] ?? 0) === 1062) {
        $status = 409;
        $message = 'This account or donation offer already exists.';
    }
    if ($status >= 500) {
        $reference = bin2hex(random_bytes(4));
        error_log(
            'HemoLink ' . $reference . ' ' . get_class($e) . ' code ' . (string) $e->getCode(),
        );
        $message .= ' Reference: ' . $reference;
    }
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store');
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
}
