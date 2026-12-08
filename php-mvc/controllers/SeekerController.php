<?php
declare(strict_types=1);
final class SeekerController extends Controller
{
    public function dashboard(): void
    {
        $this->dashboardResponse('seeker');
    }
    public function store(): void
    {
        $u = Auth::requireRole($this->db, 'seeker');
        $id = (new BloodRequest($this->db))->create((int) $u['id'], self::input());
        $this->json(['ok' => true, 'id' => $id], 201);
    }
    public function fulfill(): void
    {
        $u = Auth::requireRole($this->db);
        if (!in_array($u['role'], ['admin', 'seeker'], true)) {
            throw new HttpError('Only a seeker or administrator can fulfill a request.', 403);
        }
        (new BloodRequest($this->db))->fulfill(
            $u,
            Validator::id(self::input()['requestId'] ?? null),
        );
        $this->json(['ok' => true]);
    }
}
