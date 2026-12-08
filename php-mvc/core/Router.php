<?php
declare(strict_types=1);
final class Router
{
    private array $routes = [];
    public function get(string $path, callable $handler): void
    {
        $this->routes['GET'][$path] = $handler;
    }
    public function post(string $path, callable $handler): void
    {
        $this->routes['POST'][$path] = $handler;
    }
    public function dispatch(string $method, string $uri): void
    {
        $path = rtrim((string) parse_url($uri, PHP_URL_PATH), '/') ?: '/';
        $handler = $this->routes[$method][$path] ?? null;
        if ($handler === null) {
            foreach ($this->routes as $verb => $routes) {
                if (isset($routes[$path])) {
                    header('Allow: ' . $verb);
                    throw new HttpError('Method not allowed.', 405);
                }
            }
            throw new HttpError('Resource not found.', 404);
        }
        if ($method === 'POST') {
            Auth::checkCsrf();
        }
        $handler();
    }
}
