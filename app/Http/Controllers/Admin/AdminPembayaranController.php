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
use App\Support\AdminAuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminPembayaranController extends Controller
{
    public function __construct(private readonly EmailNotificationService $emailNotifications) {}
    public function index(Request $request): Response
    {
        $allowedTabs = ['menunggu', 'refund_requested', 'verified', 'ditolak', 'refunded'];
        $tabInput = trim((string) $request->query('tab', 'menunggu'));
        $tab = in_array($tabInput, $allowedTabs, true) ? $tabInput : 'menunggu';
        $search = trim((string) $request->query('q', ''));

        // P1-15 (A7-05): Server-side search & full-table tab/KPI counts (not limited to active 50 rows).
        $baseQuery = Pemesanan::query()
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->leftJoin('pengunjung', 'pengunjung.id_pengunjung', '=', 'pemesanan.id_pengunjung');

        if ($search !== '') {
            // SEC-15: Escape SQL LIKE wildcards using dialect-portable escape char '!'.
            $like = '%'.addcslashes(mb_strtolower($search), '!%_').'%';
            $baseQuery->where(function ($query) use ($like): void {
                $query->whereRaw("LOWER(COALESCE(pemesanan.kode_booking, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.nama_pengunjung_snapshot, pengunjung.nama, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.email_snapshot, pengunjung.email, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.no_hp_snapshot, pengunjung.no_hp, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.instansi_snapshot, pengunjung.instansi, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pemesanan.nama_paket_snapshot, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pembayaran.midtrans_order_id, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(COALESCE(pembayaran.midtrans_transaction_id, '')) LIKE ? ESCAPE '!'", [$like])
                    ->orWhereExists(function ($sub) use ($like): void {
                        $sub->selectRaw('1')
                            ->from('tiket')
                            ->whereColumn('tiket.id_pemesanan', 'pemesanan.id_pemesanan')
                            ->whereNull('tiket.deleted_at')
                            ->whereRaw("LOWER(COALESCE(tiket.nomor_tiket, '')) LIKE ? ESCAPE '!'", [$like]);
                    });
            });
        }

        $countRow = (clone $baseQuery)
            ->selectRaw("
                SUM(CASE WHEN pembayaran.status IN ('menunggu', 'pending') OR (pembayaran.id_pembayaran IS NULL AND pemesanan.status = 'menunggu') THEN 1 ELSE 0 END) as menunggu,
                SUM(CASE WHEN pembayaran.status IN ('refund_requested', 'refund_processing') THEN 1 ELSE 0 END) as refund_requested,
                SUM(CASE WHEN pembayaran.status IN ('verified', 'paid', 'partially_refunded') OR (pembayaran.id_pembayaran IS NULL AND pemesanan.status = 'lunas') THEN 1 ELSE 0 END) as verified,
                SUM(CASE WHEN pembayaran.status = 'refunded' THEN 1 ELSE 0 END) as refunded,
                SUM(CASE WHEN pembayaran.status IN ('ditolak', 'cancelled', 'expired') OR (pembayaran.id_pembayaran IS NULL AND pemesanan.status = 'batal') THEN 1 ELSE 0 END) as ditolak
            ")
            ->first();

        $tabCounts = [
            'menunggu' => (int) ($countRow->menunggu ?? 0),
            'refund_requested' => (int) ($countRow->refund_requested ?? 0),
            'verified' => (int) ($countRow->verified ?? 0),
            'ditolak' => (int) ($countRow->ditolak ?? 0),
            'refunded' => (int) ($countRow->refunded ?? 0),
        ];

        $tabQuery = (clone $baseQuery)->select('pemesanan.*');
        match ($tab) {
            'menunggu' => $tabQuery->where(function ($q): void {
                $q->whereIn('pembayaran.status', ['menunggu', 'pending'])
                    ->orWhere(fn ($sq) => $sq->whereNull('pembayaran.id_pembayaran')->where('pemesanan.status', 'menunggu'));
            }),
            'refund_requested' => $tabQuery->whereIn('pembayaran.status', ['refund_requested', 'refund_processing']),
            'verified' => $tabQuery->where(function ($q): void {
                $q->whereIn('pembayaran.status', ['verified', 'paid', 'partially_refunded'])
                    ->orWhere(fn ($sq) => $sq->whereNull('pembayaran.id_pembayaran')->where('pemesanan.status', 'lunas'));
            }),
            'refunded' => $tabQuery->where('pembayaran.status', 'refunded'),
            'ditolak' => $tabQuery->where(function ($q): void {
                $q->whereIn('pembayaran.status', ['ditolak', 'cancelled', 'expired'])
                    ->orWhere(fn ($sq) => $sq->whereNull('pembayaran.id_pembayaran')->where('pemesanan.status', 'batal'));
            }),
        };

        $paginator = $tabQuery
            ->with(['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran', 'tiket'])
            ->orderByDesc('pemesanan.id_pemesanan')
            ->paginate(50)
            ->withQueryString();

        $pemesananIds = $paginator->getCollection()->pluck('id_pemesanan')->filter()->values();
        $anomalyMap = $pemesananIds->isNotEmpty()
            ? LogNotifikasi::query()
                ->whereIn('id_pemesanan', $pemesananIds)
                ->where('jenis', 'webhook_anomali_pembayaran')
                ->distinct()
                ->pluck('id_pemesanan')
                ->map(fn ($id): int => (int) $id)
                ->flip()
                ->all()
            : [];

        $pembayaranList = $paginator->getCollection()
            ->map(function (Pemesanan $pemesanan) use ($anomalyMap): array {
                $bayar = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
                    ? $pemesanan->pembayaran
                    : null;
                $tiket = $pemesanan->tiket->first(fn ($t) => ! $t->trashed());
                $hasUsedTicket = $pemesanan->tiket->contains(fn ($t): bool => $t->status === BookingStateMachine::TIKET_DIGUNAKAN);

                $statusBayar = $bayar?->status
                    ?? ($pemesanan->status === 'batal'
                        ? 'cancelled'
                        : ($pemesanan->status === 'lunas' ? 'paid' : 'pending'));

                return [
                    'id_pembayaran' => $bayar ? (int) $bayar->id_pembayaran : null,
                    'id_pemesanan' => (int) $pemesanan->id_pemesanan,
                    'kode' => $pemesanan->kode_booking,
                    'pemesan' => $pemesanan->snapshotNamaPengunjung(),
                    'email' => $pemesanan->snapshotEmail(),
                    'no_hp' => $pemesanan->snapshotNoHp(),
                    'instansi' => $pemesanan->snapshotInstansi(),
                    'paket' => $pemesanan->snapshotNamaPaket(),
                    'tanggal_kunjungan' => $pemesanan->snapshotTanggalKunjungan(),
                    'jam_mulai' => $pemesanan->snapshotJamMulai(),
                    'jam_selesai' => $pemesanan->snapshotJamSelesai(),
                    'jumlah_pengunjung' => (int) $pemesanan->jumlah_pengunjung,
                    'catatan' => $pemesanan->catatan,
                    'metode' => $bayar?->metode ?? Pembayaran::METODE_MIDTRANS,
                    'is_midtrans' => $bayar ? $bayar->isMidtrans() : true,
                    'payment_type' => $bayar?->payment_type,
                    'midtrans_order_id' => $bayar?->midtrans_order_id,
                    'midtrans_transaction_id' => $bayar?->midtrans_transaction_id,
                    'jumlah_bayar' => (float) ($bayar?->jumlah_bayar ?? $pemesanan->total_biaya),
                    'waktu_bayar' => ($bayar?->paid_at ?? $bayar?->waktu_bayar ?? $pemesanan->tanggal_pemesanan)?->toIso8601String(),
                    'expired_at' => $bayar?->expired_at?->toIso8601String(),
                    'paid_at' => $bayar?->paid_at?->toIso8601String(),
                    'refunded_at' => $bayar?->refunded_at?->toIso8601String(),
                    'refund_amount' => $bayar?->refund_amount !== null ? (float) $bayar->refund_amount : null,
                    'refund_reason' => $bayar?->refund_reason,
                    'refund_requested_at' => $bayar?->refund_requested_at?->toIso8601String(),
                    'refund_rejected_reason' => $bayar?->refund_rejected_reason,
                    'status' => $statusBayar,
                    'reservation_status' => $pemesanan->status,
                    'tiket_nomor' => $tiket?->nomor_tiket,
                    'tiket_status' => $tiket?->status,
                    'can_trash' => BookingStateMachine::canDeleteOrForceDelete($pemesanan, $bayar, $hasUsedTicket),
                    'has_refund_anomaly' => isset($anomalyMap[(int) $pemesanan->id_pemesanan]),
                    'has_bukti' => (bool) $bayar?->bukti_bayar,
                    'bukti_url' => $bayar?->bukti_bayar
                        ? route('admin.pembayaran.bukti', ['pembayaran' => $bayar->id_pembayaran])
                        : null,
                ];
            })
            ->values();

        return Inertia::render('Admin/Pembayaran', [
            'pembayaranList' => $pembayaranList,
            'tabCounts' => $tabCounts,
            'filters' => [
                'tab' => $tab,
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

    public function bukti(Pembayaran $pembayaran): StreamedResponse
    {
        $path = (string) ($pembayaran->bukti_bayar ?? '');
        if ($path === '' || str_contains($path, '..') || ! str_starts_with($path, 'bukti-bayar/')) {
            abort(404);
        }

        if (! Storage::disk('local')->exists($path)) {
            abort(404);
        }

        return Storage::disk('local')->response($path, null, [
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ]);
    }

    public function verify(Request $request, Pembayaran $pembayaran): RedirectResponse
    {
        $adminId = $request->user('admin')?->id_admin;
        $verifiedEvent = null;

        DB::transaction(function () use ($pembayaran, $adminId, &$verifiedEvent): void {
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pembayaran->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $locked = Pembayaran::query()
                ->where('id_pembayaran', $pembayaran->id_pembayaran)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->isMidtrans()) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Transaksi Midtrans diverifikasi otomatis oleh sistem Midtrans dan tidak dapat diverifikasi manual.',
                ]);
            }

            if ($locked->status === BookingStateMachine::PAY_VERIFIED) {
                return;
            }

            if (
                ! BookingStateMachine::canTransitionPembayaran($locked->status, BookingStateMachine::PAY_VERIFIED)
                || ! BookingStateMachine::canTransitionPemesanan($pemesanan->status, BookingStateMachine::PEMESANAN_LUNAS)
            ) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pembayaran yang sudah ditolak atau dibatalkan tidak dapat diverifikasi.',
                ]);
            }

            $locked->update(['status' => BookingStateMachine::PAY_VERIFIED]);
            $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_LUNAS]);

            $unifiedCode = $pemesanan->kode_booking;
            $tiket = Tiket::firstOrCreate(
                ['id_pemesanan' => $pemesanan->id_pemesanan],
                [
                    'nomor_tiket' => $unifiedCode,
                    'kode_qr' => $unifiedCode,
                    'status' => 'aktif',
                ]
            );

            LogNotifikasi::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'verifikasi_pembayaran',
                'isi_pesan' => "Pembayaran {$unifiedCode} terverifikasi dan e-tiket {$unifiedCode} diterbitkan.",
                'waktu_kirim' => now(),
            ]);

            $verifiedEvent = ['pemesanan' => $pemesanan, 'tiket' => $tiket];
        });

        if ($verifiedEvent !== null) {
            $this->emailNotifications->sendPembayaranLunasEtiket($verifiedEvent['pemesanan'], $verifiedEvent['tiket']);
        }

        return redirect()
            ->route('admin.pembayaran')
            ->with('success', 'Pembayaran berhasil diverifikasi dan e-tiket telah diterbitkan.');
    }

    public function reject(Request $request, Pembayaran $pembayaran): RedirectResponse
    {
        $validated = $request->validate([
            'alasan' => ['nullable', 'string', 'max:300'],
        ]);

        $adminId = $request->user('admin')?->id_admin;
        $alasan = trim((string) ($validated['alasan'] ?? 'Bukti pembayaran tidak valid.'));

        DB::transaction(function () use ($pembayaran, $adminId, $alasan): void {
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pembayaran->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $locked = Pembayaran::query()
                ->where('id_pembayaran', $pembayaran->id_pembayaran)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->isMidtrans()) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Transaksi Midtrans dikelola otomatis oleh Midtrans. Gunakan fitur Refund untuk transaksi yang sudah lunas.',
                ]);
            }

            if ($locked->status === BookingStateMachine::PAY_DITOLAK) {
                return;
            }

            if (
                ! BookingStateMachine::canTransitionPembayaran($locked->status, BookingStateMachine::PAY_DITOLAK)
                || $pemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
            ) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pembayaran yang sudah terverifikasi tidak dapat ditolak.',
                ]);
            }

            $locked->update(['status' => BookingStateMachine::PAY_DITOLAK]);

            if ($pemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                $jadwal = Jadwal::query()
                    ->where('id_jadwal', $pemesanan->id_jadwal)
                    ->lockForUpdate()
                    ->first();

                $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);

                if ($jadwal) {
                    $restored = min(
                        (int) $jadwal->kuota,
                        (int) $jadwal->sisa_kuota + (int) $pemesanan->jumlah_pengunjung
                    );
                    $jadwal->update(['sisa_kuota' => $restored]);
                }
            }

            LogNotifikasi::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'penolakan_pembayaran',
                'isi_pesan' => "Pembayaran {$pemesanan->kode_booking} ditolak: {$alasan}",
                'waktu_kirim' => now(),
            ]);
        });

        return redirect()
            ->route('admin.pembayaran')
            ->with('success', 'Pembayaran ditolak dan kuota sesi berhasil dikembalikan.');
    }

    public function destroy(Request $request, Pemesanan $pemesanan): RedirectResponse
    {
        $kode = $pemesanan->kode_booking;
        $adminId = $request->user('admin')?->id_admin;

        DB::transaction(function () use ($pemesanan, $adminId, $kode): void {
            // Standard lock order: Pemesanan -> Pembayaran -> Tiket -> Jadwal
            $locked = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $pembayaran = Pembayaran::query()
                ->where('id_pemesanan', $locked->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $hasUsedTicket = Tiket::query()
                ->where('id_pemesanan', $locked->id_pemesanan)
                ->where('status', BookingStateMachine::TIKET_DIGUNAKAN)
                ->lockForUpdate()
                ->exists();

            // P0-08 / Decision #5 (Opsi A): Block soft-delete for financial/active bookings.
            if (! BookingStateMachine::canDeleteOrForceDelete($locked, $pembayaran, $hasUsedTicket)) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Reservasi dengan status lunas, sudah digunakan, riwayat/proses refund, atau transaksi Midtrans aktif tidak dapat dipindahkan ke Tempat Sampah.',
                ]);
            }

            if ($locked->status === BookingStateMachine::PEMESANAN_MENUNGGU) {
                $jadwal = Jadwal::query()
                    ->where('id_jadwal', $locked->id_jadwal)
                    ->lockForUpdate()
                    ->first();

                if ($jadwal) {
                    $restored = min(
                        (int) $jadwal->kuota,
                        (int) $jadwal->sisa_kuota + (int) $locked->jumlah_pengunjung
                    );
                    $jadwal->update(['sisa_kuota' => $restored]);
                }
            }

            Pembayaran::query()->where('id_pemesanan', $locked->id_pemesanan)->delete();
            Tiket::query()->where('id_pemesanan', $locked->id_pemesanan)->delete();

            LogNotifikasi::create([
                'id_pemesanan' => $locked->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'hapus_sementara_reservasi',
                'isi_pesan' => "Reservasi {$kode} dipindahkan ke Tempat Sampah oleh superadmin.",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
            ]);

            $locked->delete();
        });

        AdminAuditLogger::log($request, 'pemesanan_soft_delete', 'pemesanan', $pemesanan->id_pemesanan, [
            'kode_booking' => $kode,
        ]);

        return redirect()
            ->route('admin.pembayaran')
            ->with('success', "Reservasi {$kode} dipindahkan ke Tempat Sampah.");
    }

    public function resendEtiket(Request $request, string $id): JsonResponse
    {
        $pemesanan = ctype_digit($id)
            ? Pemesanan::with(['pembayaran', 'tiket'])->find((int) $id)
            : Pemesanan::findByAnyCode($id, false, ['pembayaran', 'tiket']);

        if (! $pemesanan) {
            return response()->json(['message' => 'Reservasi tidak ditemukan.'], 404);
        }

        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;
        $tiket = $pemesanan->tiket->first(fn (Tiket $t): bool => ! $t->trashed() && $t->status !== BookingStateMachine::TIKET_BATAL);

        if (
            $pemesanan->status !== BookingStateMachine::PEMESANAN_LUNAS
            || ($pembayaran && ! $pembayaran->isPaid())
            || ! $tiket
        ) {
            return response()->json([
                'message' => 'E-tiket hanya dapat dikirim ulang untuk reservasi lunas yang memiliki tiket aktif.',
            ], 422);
        }

        $cooldownKey = "bmf:resend-etiket:{$pemesanan->id_pemesanan}";
        if (! Cache::add($cooldownKey, now()->timezone('Asia/Makassar')->toIso8601String(), 60)) {
            return response()->json([
                'message' => 'Tunggu 60 detik sebelum mengirim ulang e-tiket untuk reservasi ini.',
            ], 429);
        }

        $this->emailNotifications->sendPembayaranLunasEtiket($pemesanan, $tiket);

        LogNotifikasi::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'id_admin' => $request->user('admin')?->id_admin,
            'jenis' => 'kirim_ulang_etiket',
            'isi_pesan' => "Admin mengirim ulang email e-tiket untuk {$pemesanan->kode_booking}.",
            'waktu_kirim' => now()->timezone('Asia/Makassar'),
        ]);

        AdminAuditLogger::log($request, 'resend_etiket', 'pemesanan', $pemesanan->id_pemesanan, [
            'kode_booking' => $pemesanan->kode_booking,
        ]);

        return response()->json([
            'message' => "E-tiket {$pemesanan->kode_booking} berhasil dijadwalkan untuk dikirim ulang ke email pemesan.",
        ]);
    }
}
