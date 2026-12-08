<?php
declare(strict_types=1);
class HttpError extends RuntimeException
{
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message, $status);
    }
}
abstract class Controller
{
    protected PDO $db;
    public function __construct(PDO $db)
    {
        $this->db = $db;
    }
    protected function json(array $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=UTF-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }
    protected function view(string $name, array $context): void
    {
        extract($context, EXTR_SKIP);
        require dirname(__DIR__) . '/views/' . $name . '.php';
    }
    public static function input(): array
    {
        static $data = null;
        if ($data !== null) {
            return $data;
        }
        if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
            throw new HttpError('JSON content is required.', 415);
        }
        $body = file_get_contents('php://input', false, null, 0, 18001);
        if ($body === false || strlen($body) > 18000) {
            throw new HttpError('Submission is too large.', 413);
        }
        try {
            $result = json_decode($body, true, 16, JSON_THROW_ON_ERROR);
        } catch (JsonException $e) {
            throw new HttpError('Invalid JSON form.');
        }
        if (!is_array($result)) {
            throw new HttpError('Invalid form data.');
        }
        return $data = $result;
    }
    protected function dashboardResponse(string $role): void
    {
        $u = Auth::requireRole($this->db, $role);
        $donors = new Donor($this->db);
        $requests = new BloodRequest($this->db);
        $profile = $role === 'donor' ? $donors->profile((int) $u['id']) : null;
        $rows =
            $role === 'seeker'
                ? $requests->listing((int) $u['id'])
                : $requests->listing(null, $role === 'admin');
        if ($profile) {
            $rows = array_values(
                array_filter($rows, fn($r) => $r['bloodGroup'] === $profile['bloodGroup']),
            );
        }
        $this->json([
            'user' => $u,
            'profile' => $profile,
            'history' => $profile ? $donors->history((int) $profile['id']) : [],
            'requests' => $rows,
            'offers' => $requests->replies($u),
            'members' => $role === 'admin' ? (new User($this->db))->members() : [],
        ]);
    }
}
