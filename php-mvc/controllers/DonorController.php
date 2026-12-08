<?php
declare(strict_types=1);
final class DonorController extends Controller
{
    public function dashboard(): void
    {
        $this->dashboardResponse('donor');
    }
    public function availability(): void
    {
        $u = Auth::requireRole($this->db, 'donor');
        $v = self::input()['isAvailable'] ?? null;
        if (!is_bool($v)) {
            throw new HttpError('Choose a valid availability.');
        }
        (new Donor($this->db))->availability((int) $u['id'], $v);
        $this->json(['ok' => true]);
    }
    public function donation(): void
    {
        $u = Auth::requireRole($this->db, 'donor');
        $b = self::input();
        (new Donor($this->db))->record(
            (int) $u['id'],
            Validator::dateValue($b['donationDate'] ?? null),
            Validator::text($b['hospital'] ?? null, 'donation centre', 3, 160),
        );
        $this->json(['ok' => true], 201);
    }
    public function offer(): void
    {
        $u = Auth::requireRole($this->db, 'donor');
        (new BloodRequest($this->db))->offer(
            (int) $u['id'],
            Validator::id(self::input()['requestId'] ?? null),
        );
        $this->json(['ok' => true, 'message' => 'Your offer has been sent to the seeker.'], 201);
    }
}
