<?php
declare(strict_types=1);
final class AdminController extends Controller
{
    public function dashboard(): void
    {
        $this->dashboardResponse('admin');
    }
    public function memberStatus(): void
    {
        $admin = Auth::requireRole($this->db, 'admin');
        $b = self::input();
        $id = Validator::id($b['userId'] ?? null);
        $disabled = $b['disabled'] ?? null;
        if ($id === (int) $admin['id']) {
            throw new HttpError('You cannot suspend your own account.');
        }
        if (!is_bool($disabled)) {
            throw new HttpError('Choose a valid account status.');
        }
        (new User($this->db))->setDisabled($id, $disabled);
        $this->json(['ok' => true]);
    }
}
