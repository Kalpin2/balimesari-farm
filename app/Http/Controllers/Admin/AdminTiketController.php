<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\BookingStateMachine;
use App\Services\EmailNotificationService;
use Carbon\Carbon;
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
    public function index(Request $request): Response
    {
        $allowedStatus = ['semua', 'aktif', 'digunakan', 'batal'];
        $statusInput = trim((string) $request->query('status', 'semua'));
        $statusFilter = in_array($statusInput, $allowedStatus, true) ? $statusInput : 'semua';
        $search = trim((string) $request->query('q', ''));

        // P1-15 (A7-05): Server-side search & full-table KPI/tab counts across all tickets.
        $baseQuery = Tiket::query()
            ->leftJoin('pemesanan', 'pemesanan.id_pemesanan', '=', 'tiket.id_pemesanan')
            ->leftJoin('pengunjung', 'pengunjung.id_pengunjung', '=', 'pemesanan.id_pengunjung');

        if ($search !== '') {
            // SEC-15: Escape SQL LIKE wildcards using dialect-portable escape char '!'.
            $like = '%'.addcslashes(mb_strtolower($search), '!%_').'%';
            $baseQuery->where(function ($query) use ($like): void {
                $query->whereRaw("LOWER(COALESCE(tiket.nomor_tiket, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(tiket.kode_qr, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.kode_booking, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.nama_pengunjung_snapshot, pengunjung.nama, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.email_snapshot, pengunjung.email, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.nama_paket_snapshot, '')) LIKE ? ESCAPE '!'", [$like]);
            });
        }

        $groupedCounts = (clone $baseQuery)
            ->selectRaw('tiket.status, COUNT(*) as total')
            ->groupBy('tiket.status')
            ->pluck('total', 'status');

        $statusCounts = [
            'aktif' => (int) ($groupedCounts['aktif'] ?? 0),
            'digunakan' => (int) ($groupedCounts['digunakan'] ?? 0),
            'batal' => (int) ($groupedCounts['batal'] ?? 0),
        ];
        $statusCounts['semua'] = $statusCounts['aktif'] + $statusCounts['digunakan'] + $statusCounts['batal'];

        $filteredQuery = (clone $baseQuery)->select('tiket.*');
        if ($statusFilter !== 'semua') {
            $filteredQuery->where('tiket.status', $statusFilter);
        }

        $paginator = $filteredQuery
            ->with(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisataWithTrashed'])
            ->orderByDesc('tiket.id_tiket')
            ->paginate(50)
            ->withQueryString();

        $tiketList = $paginator->getCollection()
            ->map(function (Tiket $tiket): array {
                $pemesanan = $tiket->pemesanan;

                return [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'id_pemesanan' => (int) $tiket->id_pemesanan,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    'kode_qr' => $tiket->kode_qr,
                    'status' => $tiket->status,
                    'kode' => $pemesanan ? $pemesanan->kode_booking : '',
                    'pemesan' => $pemesanan ? $pemesanan->snapshotNamaPengunjung() : '',
                    'email' => $pemesanan ? $pemesanan->snapshotEmail() : '',
                    'jumlah' => $pemesanan ? (int) $pemesanan->jumlah_pengunjung : null,
                    'total_biaya' => $pemesanan ? (float) $pemesanan->total_biaya : null,
                    'paket' => $pemesanan ? $pemesanan->snapshotNamaPaket() : '',
                    'tanggal' => $pemesanan ? $pemesanan->snapshotTanggalKunjungan() : '',
                    'jam_mulai' => $pemesanan ? $pemesanan->snapshotJamMulai() : '',
                    'jam_selesai' => $pemesanan ? $pemesanan->snapshotJamSelesai() : '',
                ];
            })
            ->values();

        return Inertia::render('Admin/Tiket', [
            'tiketList' => $tiketList,
            'statusCounts' => $statusCounts,
            'filters' => [
                'status' => $statusFilter,
                'q' => $search,
            ],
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
        $crossSessionNote = null;

        DB::transaction(function () use ($tiket, $targetStatus, $adminId, &$checkedInTiket, &$checkinTime, &$crossSessionNote): void {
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

            // P0-02: Paid/refunding Midtrans tickets cannot be manually cancelled (admin or superadmin).
            if ($targetStatus === BookingStateMachine::TIKET_BATAL && $pembayaran && $pembayaran->isMidtrans() && BookingStateMachine::isPaidOrRefunding($pembayaran->status)) {
                throw ValidationException::withMessages([
                    'status' => 'Tiket transaksi Midtrans yang sudah lunas atau dalam proses refund tidak dapat dibatalkan manual. Gunakan fitur Refund pada halaman Reservasi & Pembayaran.',
                ]);
            }

            if (! BookingStateMachine::canTransitionTiket($locked->status, $targetStatus)) {
                throw ValidationException::withMessages([
                    'status' => "Status tiket tidak dapat diubah dari {$locked->status} ke {$targetStatus}.",
                ]);
            }

            if ($targetStatus === BookingStateMachine::TIKET_DIGUNAKAN) {
                if (! $pemesanan || $pemesanan->status !== BookingStateMachine::PEMESANAN_LUNAS) {
                    throw ValidationException::withMessages([
                        'status' => 'Tiket tidak dapat digunakan karena pemesanan belum lunas atau sudah dibatalkan.',
                    ]);
                }

                if ($pembayaran && ! $pembayaran->isPaid()) {
                    $msg = in_array($pembayaran->status, [BookingStateMachine::PAY_REFUND_REQUESTED, BookingStateMachine::PAY_REFUND_PROCESSING], true)
                        ? 'Tiket tidak dapat digunakan karena sedang dalam proses pengajuan refund.'
                        : 'Tiket tidak dapat digunakan karena status pembayaran tidak lunas ('.$pembayaran->status.').';

                    throw ValidationException::withMessages(['status' => $msg]);
                }

                // P1-17 / Decision #3: Hard reject wrong visit date (WITA); allow same-day cross-session with note.
                $pemesanan->loadMissing(['jadwal']);
                $dateCheck = $this->validateVisitDate($pemesanan);
                if (! $dateCheck['ok']) {
                    throw ValidationException::withMessages(['status' => $dateCheck['message']]);
                }
                $crossSessionNote = $dateCheck['note'];
            }

            $locked->update(['status' => $targetStatus]);

            if ($targetStatus === BookingStateMachine::TIKET_BATAL && $pemesanan && $pemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                BookingStateMachine::assertPemesananTransition($pemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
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

        $flashMsg = "Status tiket {$tiket->nomor_tiket} diperbarui menjadi {$targetStatus}.";
        if ($crossSessionNote !== null) {
            $flashMsg .= " {$crossSessionNote}";
        }

        return redirect()
            ->route('admin.tiket')
            ->with('success', $flashMsg);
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

            if (! $candidate && $upper !== $raw) {
                $candidate = Tiket::query()->where('kode_qr', $upper)->first();
            }

            if (! $candidate) {
                $candidate = Tiket::query()->where('nomor_tiket', $upper)->first();
            }

            if (! $candidate) {
                $pemesananByCode = Pemesanan::findByAnyCode($upper);
                if ($pemesananByCode) {
                    $candidate = Tiket::query()->where('id_pemesanan', $pemesananByCode->id_pemesanan)->first();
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

            $pemesanan?->loadMissing(['pengunjung', 'jadwal.paketWisataWithTrashed']);

            $detail = [
                'id_tiket' => (int) $tiket->id_tiket,
                'nomor_tiket' => $tiket->nomor_tiket,
                'kode' => $pemesanan ? $pemesanan->kode_booking : '',
                'pemesan' => $pemesanan ? $pemesanan->snapshotNamaPengunjung() : '',
                'jumlah' => $pemesanan ? (int) $pemesanan->jumlah_pengunjung : 0,
                'paket' => $pemesanan ? $pemesanan->snapshotNamaPaket() : '',
                'tanggal' => $pemesanan ? $pemesanan->snapshotTanggalKunjungan() : '',
                'jam_mulai' => $pemesanan ? $pemesanan->snapshotJamMulai() : '',
                'jam_selesai' => $pemesanan ? $pemesanan->snapshotJamSelesai() : '',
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

            // S5: Verify parent booking is lunas and payment is paid (block refund_requested/refund_processing/refunded/unpaid).
            if (! $pemesanan || $pemesanan->status !== BookingStateMachine::PEMESANAN_LUNAS) {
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
                $isRefunding = in_array($pembayaran->status, [BookingStateMachine::PAY_REFUND_REQUESTED, BookingStateMachine::PAY_REFUND_PROCESSING], true);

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

            if (! BookingStateMachine::canTransitionTiket($tiket->status, BookingStateMachine::TIKET_DIGUNAKAN)) {
                return [
                    'http' => 422,
                    'payload' => [
                        'status' => 'tidak_valid',
                        'message' => 'Status tiket tidak mengizinkan check-in.',
                        'tiket' => $detail,
                    ],
                ];
            }

            // P1-17 / Decision #3: Hard reject wrong visit date (WITA); allow same-day cross-session with note.
            $dateCheck = $this->validateVisitDate($pemesanan);
            if (! $dateCheck['ok']) {
                return [
                    'http' => 422,
                    'payload' => [
                        'status' => 'salah_tanggal',
                        'message' => $dateCheck['message'],
                        'tiket' => $detail,
                    ],
                ];
            }

            $tiket->update(['status' => BookingStateMachine::TIKET_DIGUNAKAN]);
            $detail['status'] = BookingStateMachine::TIKET_DIGUNAKAN;
            $checkinTime = now();

            if ($pemesanan) {
                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => $adminId,
                    'jenis' => 'checkin_tiket',
                    'isi_pesan' => "Tiket {$tiket->nomor_tiket} ({$pemesanan->kode_booking}) check-in otomatis via scanner."
                        .($dateCheck['note'] ? ' '.$dateCheck['note'] : ''),
                    'waktu_kirim' => $checkinTime,
                ]);
            }

            $checkedInTiket = $tiket;

            $successMessage = 'Check-in berhasil! Pengunjung dapat masuk.';
            if ($dateCheck['note'] !== null) {
                $successMessage .= ' '.$dateCheck['note'];
            }

            return [
                'http' => 200,
                'payload' => [
                    'status' => 'success',
                    'message' => $successMessage,
                    'cross_session' => $dateCheck['is_cross_session'],
                    'note' => $dateCheck['note'],
                    'tiket' => $detail,
                ],
            ];
        });

        if ($checkedInTiket instanceof Tiket) {
            $this->emailNotifications->kirimTiketDigunakan($checkedInTiket, $checkinTime);
        }

        return response()->json($result['payload'], $result['http']);
    }

    /**
     * Decision #3: Hard reject if visit date != today (WITA); allow same-day cross-session with note.
     *
     * @return array{ok: bool, is_cross_session: bool, note: ?string, message: ?string}
     */
    private function validateVisitDate(Pemesanan $pemesanan): array
    {
        $nowWita = now()->timezone('Asia/Makassar');
        $todayIso = $nowWita->toDateString();
        $visitIso = $pemesanan->snapshotTanggalKunjungan();

        if ($visitIso !== '' && $visitIso !== $todayIso) {
            $visitLabel = Carbon::createFromFormat('Y-m-d', substr($visitIso, 0, 10), 'Asia/Makassar')
                ->locale('id')
                ->translatedFormat('d M Y');
            $todayLabel = $nowWita->copy()->locale('id')->translatedFormat('d M Y');

            return [
                'ok' => false,
                'is_cross_session' => false,
                'note' => null,
                'message' => "Check-in ditolak: tanggal kunjungan asli tiket ini adalah {$visitLabel} (hari ini {$todayLabel} WITA).",
            ];
        }

        $jamMulai = substr($pemesanan->snapshotJamMulai(), 0, 5);
        $jamSelesai = substr($pemesanan->snapshotJamSelesai(), 0, 5);
        $nowTime = $nowWita->format('H:i');

        if ($jamMulai !== '' && $jamSelesai !== '' && ($nowTime < $jamMulai || $nowTime > $jamSelesai)) {
            $rangeLabel = str_replace(':', '.', $jamMulai).'–'.str_replace(':', '.', $jamSelesai);

            return [
                'ok' => true,
                'is_cross_session' => true,
                'note' => "Info: check-in lintas sesi di hari yang sama (sesi tiket: {$rangeLabel} WITA).",
                'message' => null,
            ];
        }

        return [
            'ok' => true,
            'is_cross_session' => false,
            'note' => null,
            'message' => null,
        ];
    }
}
