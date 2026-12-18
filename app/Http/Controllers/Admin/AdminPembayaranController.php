<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\EmailNotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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
    public function index(): Response
    {
        $paginator = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisata', 'pembayaran', 'tiket'])
            ->orderByDesc('id_pemesanan')
            ->paginate(50)
            ->withQueryString();

        $pembayaranList = $paginator->getCollection()
            ->map(function (Pemesanan $pemesanan): array {
                $pengunjung = $pemesanan->pengunjung;
                $jadwal = $pemesanan->jadwal;
                $paket = $jadwal?->paketWisata;
                $bayar = $pemesanan->pembayaran;
                $tiket = $pemesanan->tiket->first();

                $statusBayar = $bayar?->status
                    ?? ($pemesanan->status === 'batal'
                        ? 'cancelled'
                        : ($pemesanan->status === 'lunas' ? 'paid' : 'pending'));

                return [
                    'id_pembayaran' => $bayar ? (int) $bayar->id_pembayaran : null,
                    'id_pemesanan' => (int) $pemesanan->id_pemesanan,
                    'kode' => $pemesanan->kode_booking,
                    'pemesan' => $pengunjung?->nama ?? '',
                    'email' => $pengunjung?->email ?? '',
                    'no_hp' => $pengunjung?->no_hp ?? '',
                    'instansi' => $pengunjung?->instansi,
                    'paket' => $paket?->nama_paket ?? '',
                    'tanggal_kunjungan' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                    'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                    'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
                    'jumlah_pengunjung' => (int) $pemesanan->jumlah_pengunjung,
                    'catatan' => $pemesanan->catatan,
                    'metode' => $bayar?->metode ?? Pembayaran::METODE_MIDTRANS,
                    'is_midtrans' => $bayar ? $bayar->isMidtrans() : true,
                    'payment_type' => $bayar?->payment_type,
                    'midtrans_order_id' => $bayar?->midtrans_order_id,
                    'midtrans_transaction_id' => $bayar?->midtrans_transaction_id,
                    'jumlah_bayar' => (float) ($bayar?->jumlah_bayar ?? $pemesanan->total_biaya),
                    'waktu_bayar' => ($bayar?->paid_at ?? $bayar?->waktu_bayar ?? $pemesanan->tanggal_pemesanan)?->toIso8601String(),
                    'paid_at' => $bayar?->paid_at?->toIso8601String(),
                    'refunded_at' => $bayar?->refunded_at?->toIso8601String(),
                    'refund_reason' => $bayar?->refund_reason,
                    'refund_requested_at' => $bayar?->refund_requested_at?->toIso8601String(),
                    'refund_rejected_reason' => $bayar?->refund_rejected_reason,
                    'status' => $statusBayar,
                    'reservation_status' => $pemesanan->status,
                    'tiket_nomor' => $tiket?->nomor_tiket,
                    'tiket_status' => $tiket?->status,
                    'has_bukti' => (bool) $bayar?->bukti_bayar,
                    'bukti_url' => $bayar?->bukti_bayar
                        ? route('admin.pembayaran.bukti', ['pembayaran' => $bayar->id_pembayaran])
                        : null,
                ];
            })
            ->values();

        return Inertia::render('Admin/Pembayaran', [
            'pembayaranList' => $pembayaranList,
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

            if ($locked->status === 'verified') {
                return;
            }

            if ($locked->status === 'ditolak' || $pemesanan->status === 'batal') {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pembayaran yang sudah ditolak atau dibatalkan tidak dapat diverifikasi.',
                ]);
            }

            $locked->update(['status' => 'verified']);
            $pemesanan->update(['status' => 'lunas']);

            $nomorTiket = sprintf('TKT-%04d', (int) $pemesanan->id_pemesanan);
            $tiket = Tiket::firstOrCreate(
                ['id_pemesanan' => $pemesanan->id_pemesanan],
                [
                    'nomor_tiket' => $nomorTiket,
                    'kode_qr' => hash('sha256', $nomorTiket.'|'.$pemesanan->kode_booking.'|'.Str::uuid()),
                    'status' => 'aktif',
                ]
            );

            LogNotifikasi::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'verifikasi_pembayaran',
                'isi_pesan' => "Pembayaran {$pemesanan->kode_booking} terverifikasi dan e-tiket {$nomorTiket} diterbitkan.",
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

            if ($locked->status === 'ditolak') {
                return;
            }

            if ($locked->status === 'verified' || $pemesanan->status === 'lunas') {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pembayaran yang sudah terverifikasi tidak dapat ditolak.',
                ]);
            }

            $locked->update(['status' => 'ditolak']);

            if ($pemesanan->status !== 'batal') {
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
}
