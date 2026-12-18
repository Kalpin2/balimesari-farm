<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\EmailNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminTiketController extends Controller
{
    public function __construct(private readonly EmailNotificationService $emailNotifications) {}
    public function index(): Response
    {
        $paginator = Tiket::query()
            ->with(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisata'])
            ->orderByDesc('id_tiket')
            ->paginate(50)
            ->withQueryString();

        $tiketList = $paginator->getCollection()
            ->map(function (Tiket $tiket): array {
                $pemesanan = $tiket->pemesanan;
                $pengunjung = $pemesanan?->pengunjung;
                $jadwal = $pemesanan?->jadwal;
                $paket = $jadwal?->paketWisata;

                return [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'id_pemesanan' => (int) $tiket->id_pemesanan,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    'kode_qr' => $tiket->kode_qr,
                    'status' => $tiket->status,
                    'kode' => $pemesanan ? $pemesanan->kode_booking : '',
                    'pemesan' => $pengunjung?->nama ?? '',
                    'email' => $pengunjung?->email ?? '',
                    'jumlah' => $pemesanan ? (int) $pemesanan->jumlah_pengunjung : null,
                    'total_biaya' => $pemesanan ? (float) $pemesanan->total_biaya : null,
                    'paket' => $paket?->nama_paket ?? '',
                    'tanggal' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                    'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                    'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
                ];
            })
            ->values();

        return Inertia::render('Admin/Tiket', [
            'tiketList' => $tiketList,
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'prev_page_url' => $paginator->previousPageUrl(),
                'next_page_url' => $paginator->nextPageUrl(),
            ],
        ]);
    }

    public function updateStatus(Request $request, Tiket $tiket): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:aktif,digunakan,batal'],
        ], [
            'status.in' => 'Status tiket tidak valid.',
        ]);

        $targetStatus = $validated['status'];
        $adminId = $request->user('admin')?->id_admin;
        $checkedInTiket = null;
        $checkinTime = null;

        DB::transaction(function () use ($tiket, $targetStatus, $adminId, &$checkedInTiket, &$checkinTime): void {
            // Standard lock order (S8): Pemesanan -> Pembayaran -> Tiket -> Jadwal
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $tiket->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $pembayaran = $pemesanan
                ? Pembayaran::query()->where('id_pemesanan', $pemesanan->id_pemesanan)->lockForUpdate()->first()
                : null;

            $locked = Tiket::query()
                ->where('id_tiket', $tiket->id_tiket)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === $targetStatus) {
                return;
            }

            // S5: Terminal ticket states (batal/digunakan) cannot be re-activated or flipped.
            if ($locked->status === 'batal') {
                throw ValidationException::withMessages([
                    'status' => 'Tiket yang sudah dibatalkan tidak dapat diaktifkan kembali atau ditandai digunakan.',
                ]);
            }

            if ($locked->status === 'digunakan') {
                throw ValidationException::withMessages([
                    'status' => 'Tiket yang sudah digunakan untuk cek-in tidak dapat diubah statusnya.',
                ]);
            }

            if ($targetStatus === 'digunakan') {
                if (! $pemesanan || $pemesanan->status !== 'lunas') {
                    throw ValidationException::withMessages([
                        'status' => 'Tiket tidak dapat digunakan karena pemesanan belum lunas atau sudah dibatalkan.',
                    ]);
                }

                if ($pembayaran && ! $pembayaran->isPaid()) {
                    $msg = in_array($pembayaran->status, ['refund_requested', 'refund_processing'], true)
                        ? 'Tiket tidak dapat digunakan karena sedang dalam proses pengajuan refund.'
                        : 'Tiket tidak dapat digunakan karena status pembayaran tidak lunas ('.$pembayaran->status.').';

                    throw ValidationException::withMessages(['status' => $msg]);
                }
            }

            $locked->update(['status' => $targetStatus]);

            if ($targetStatus === 'batal' && $pemesanan && $pemesanan->status !== 'batal') {
                $jadwal = Jadwal::query()
                    ->where('id_jadwal', $pemesanan->id_jadwal)
                    ->lockForUpdate()
                    ->first();

                $pemesanan->update(['status' => 'batal']);

                if ($jadwal) {
                    $restored = min(
                        (int) $jadwal->kuota,
                        (int) $jadwal->sisa_kuota + (int) $pemesanan->jumlah_pengunjung
                    );
                    $jadwal->update(['sisa_kuota' => $restored]);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => $adminId,
                    'jenis' => 'pembatalan_tiket',
                    'isi_pesan' => "Tiket {$locked->nomor_tiket} ({$pemesanan->kode_booking}) dibatalkan admin dan kuota sesi dikembalikan.",
                    'waktu_kirim' => now(),
                ]);
            } elseif ($targetStatus === 'digunakan') {
                $checkinTime = now();

                if ($pemesanan) {
                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => $adminId,
                        'jenis' => 'checkin_tiket',
                        'isi_pesan' => "Tiket {$locked->nomor_tiket} ({$pemesanan->kode_booking}) telah check-in di pintu masuk.",
                        'waktu_kirim' => $checkinTime,
                    ]);
                }

                $checkedInTiket = $locked;
            }
        });

        if ($checkedInTiket instanceof Tiket) {
            $this->emailNotifications->kirimTiketDigunakan($checkedInTiket, $checkinTime);
        }

        return redirect()
            ->route('admin.tiket')
            ->with('success', "Status tiket {$tiket->nomor_tiket} diperbarui menjadi {$targetStatus}.");
    }

    /**
     * Auto check-in via QR hash token, ticket number (TKT-XXXX), or booking code (BMF-XXX).
     */
    public function scan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_payload' => ['required', 'string', 'max:255'],
        ], [
            'qr_payload.required' => 'Kode QR atau nomor tiket wajib diisi.',
        ]);

        $raw = trim($validated['qr_payload']);
        $upper = strtoupper($raw);
        $adminId = $request->user('admin')?->id_admin;
        $checkedInTiket = null;
        $checkinTime = null;

        $result = DB::transaction(function () use ($raw, $upper, $adminId, &$checkedInTiket, &$checkinTime): array {
            $candidate = Tiket::query()->where('kode_qr', $raw)->first();

            if (! $candidate) {
                $candidate = Tiket::query()->where('nomor_tiket', $upper)->first();
            }

            if (! $candidate) {
                $idPemesanan = Pemesanan::parseKodeBooking($upper);
                if ($idPemesanan !== null) {
                    $candidate = Tiket::query()->where('id_pemesanan', $idPemesanan)->first();
                }
            }

            if (! $candidate) {
                return [
                    'http' => 404,
                    'payload' => [
                        'status' => 'not_found',
                        'message' => 'E-tiket tidak ditemukan.',
                    ],
                ];
            }

            // Standard lock order (S8): Pemesanan -> Pembayaran -> Tiket
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $candidate->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $pembayaran = $pemesanan
                ? Pembayaran::query()->where('id_pemesanan', $pemesanan->id_pemesanan)->lockForUpdate()->first()
                : null;

            $tiket = Tiket::query()
                ->where('id_tiket', $candidate->id_tiket)
                ->lockForUpdate()
                ->first();

            if (! $tiket) {
                return [
                    'http' => 404,
                    'payload' => [
                        'status' => 'not_found',
                        'message' => 'E-tiket tidak ditemukan.',
                    ],
                ];
            }

            $pemesanan?->loadMissing(['pengunjung', 'jadwal.paketWisata']);
            $pengunjung = $pemesanan?->pengunjung;
            $jadwal = $pemesanan?->jadwal;
            $paket = $jadwal?->paketWisata;

            $detail = [
                'id_tiket' => (int) $tiket->id_tiket,
                'nomor_tiket' => $tiket->nomor_tiket,
                'kode' => $pemesanan ? $pemesanan->kode_booking : '',
                'pemesan' => $pengunjung?->nama ?? '',
                'jumlah' => $pemesanan ? (int) $pemesanan->jumlah_pengunjung : 0,
                'paket' => $paket?->nama_paket ?? '',
                'tanggal' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
                'status' => $tiket->status,
            ];

            if ($tiket->status === 'batal') {
                return [
                    'http' => 422,
                    'payload' => [
                        'status' => 'batal',
                        'message' => 'Tiket ini sudah dibatalkan / di-refund.',
                        'tiket' => $detail,
                    ],
                ];
            }

            if ($tiket->status === 'digunakan') {
                return [
                    'http' => 409,
                    'payload' => [
                        'status' => 'digunakan',
                        'message' => 'Tiket sudah pernah digunakan sebelumnya.',
                        'tiket' => $detail,
                    ],
                ];
            }

            // S5: Verify parent booking is lunas and payment is paid (block refund_requested/refunded/unpaid).
            if (! $pemesanan || $pemesanan->status !== 'lunas') {
                return [
                    'http' => 422,
                    'payload' => [
                        'status' => 'tidak_valid',
                        'message' => 'Tiket tidak dapat digunakan karena pemesanan belum lunas atau sudah dibatalkan.',
                        'tiket' => $detail,
                    ],
                ];
            }

            if ($pembayaran && ! $pembayaran->isPaid()) {
                $isRefunding = in_array($pembayaran->status, ['refund_requested', 'refund_processing'], true);

                return [
                    'http' => 422,
                    'payload' => [
                        'status' => $isRefunding ? 'refund_requested' : 'tidak_valid',
                        'message' => $isRefunding
                            ? 'Tiket ditahan karena sedang dalam proses pengajuan refund.'
                            : 'Tiket tidak dapat digunakan karena status pembayaran tidak lunas.',
                        'tiket' => $detail,
                    ],
                ];
            }

            $tiket->update(['status' => 'digunakan']);
            $detail['status'] = 'digunakan';
            $checkinTime = now();

            if ($pemesanan) {
                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => $adminId,
                    'jenis' => 'checkin_tiket',
                    'isi_pesan' => "Tiket {$tiket->nomor_tiket} ({$pemesanan->kode_booking}) check-in otomatis via scanner.",
                    'waktu_kirim' => $checkinTime,
                ]);
            }

            $checkedInTiket = $tiket;

            return [
                'http' => 200,
                'payload' => [
                    'status' => 'success',
                    'message' => 'Check-in berhasil! Pengunjung dapat masuk.',
                    'tiket' => $detail,
                ],
            ];
        });

        if ($checkedInTiket instanceof Tiket) {
            $this->emailNotifications->kirimTiketDigunakan($checkedInTiket, $checkinTime);
        }

        return response()->json($result['payload'], $result['http']);
    }
}
