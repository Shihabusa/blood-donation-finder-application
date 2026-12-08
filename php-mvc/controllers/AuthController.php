<?php
declare(strict_types=1);
final class AuthController extends Controller
{
    public function session(): void
    {
        $this->json(['user' => Auth::user($this->db), 'csrf' => Auth::csrf()]);
    }
    public function login(): void
    {
        Auth::throttle();
        $b = self::input();
        $email = Validator::text($b['email'] ?? null, 'email address', 3, 180);
        $password = $b['password'] ?? null;
        if (!is_string($password) || strlen($password) > 200 || $password === '') {
            throw new HttpError('Enter your password.');
        }
        $id = (new User($this->db))->authenticate($email, $password);
        Auth::login($id);
        $this->json(['user' => Auth::user($this->db)]);
    }
    public function register(): void
    {
        Auth::throttle();
        $id = (new User($this->db))->register(self::input());
        Auth::login($id);
        $this->json(['user' => Auth::user($this->db)], 201);
    }
    public function logout(): void
    {
        Auth::logout();
        $this->json(['ok' => true]);
    }
}
