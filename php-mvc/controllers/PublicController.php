<?php
declare(strict_types=1);
final class PublicController extends Controller
{
    private function data(): array
    {
        $model = new Donor($this->db);
        $result = $model->find();
        $districts = $model->districts();
        $requests = (new BloodRequest($this->db))->listing();
        return $result + [
            'districts' => $districts,
            'requests' => $requests,
            'stats' => [
                'donors' => $result['total'],
                'requests' => count($requests),
                'districts' => count($districts),
                'donations' => $model->donationCount(),
            ],
        ];
    }
    public function index(): void
    {
        $this->view('home', ['data' => $this->data()]);
    }
    public function overview(): void
    {
        $this->json($this->data());
    }
    public function donors(): void
    {
        $this->json((new Donor($this->db))->find($_GET));
    }
    public function requests(): void
    {
        $this->json(['requests' => (new BloodRequest($this->db))->listing()]);
    }
    public function dashboard(): void
    {
        $u = Auth::requireRole($this->db);
        $this->dashboardResponse($u['role']);
    }
    public function health(): void
    {
        $this->db->prepare('SELECT 1')->execute();
        $this->json(['ok' => true]);
    }
}
