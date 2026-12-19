<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\BookingStateMachine;
use App\Support\AdminAuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminTrashController extends Controller
{
    public function index(): Response
    {
        $pemesananList = Pemesanan::onlyTrashed()
            ->with([
                'pengunjung',
                'jadwal' => fn ($q) => $q->withTrashed()->with(['paketWisata' => fn ($pq) => $pq->withTrashed()]),
                'pembayaran' => fn ($q) => $q->withTrashed(),
                'tiket' => fn ($q) => $q->withTrashed(),
            ])
            ->orderByDesc('deleted_at')
            ->get()
            ->map(function (Pemesanan $p): array {
                $bayar = $p->pembayaran;
                $jamMulai = $p->snapshotJamMulai();
                $jamSelesai = $p->snapshotJamSelesai();

                return [
                    'id' => (int) $p->id_pemesanan,
                    'kode' => $p->kode_booking,
                    'pemesan' => $p->snapshotNamaPengunjung() ?: '-',
                    'email' => $p->snapshotEmail() ?: '-',
                    'paket' => $p->snapshotNamaPaket() ?: '-',
                    'tanggal' => $p->snapshotTanggalKunjungan(),
                    'jam' => ($jamMulai !== '' && $jamSelesai !== '') ? "{$jamMulai}–{$jamSelesai}" : '',
                    'jumlah' => (int) $p->jumlah_pengunjung,
                    'total_biaya' => (float) $p->total_biaya,
                    'status' => $p->status,
                    'payment_status' => $bayar?->status,
                    'deleted_at' => $p->deleted_at?->toIso8601String(),
                ];
            })
            ->values();

        $jadwalList = Jadwal::onlyTrashed()
            ->with(['paketWisata' => fn ($pq) => $pq->withTrashed()])
            ->orderByDesc('deleted_at')
            ->get()
            ->map(fn (Jadwal $j): array => [
                'id' => (int) $j->id_jadwal,
                'paket' => $j->paketWisata?->nama_paket ?? '-',
                'tanggal' => substr((string) $j->tanggal, 0, 10),
                'jam_mulai' => $j->formattedJamMulai(),
                'jam_selesai' => $j->formattedJamSelesai(),
                'kuota' => (int) $j->kuota,
                'sisa_kuota' => (int) $j->sisa_kuota,
                'deleted_at' => $j->deleted_at?->toIso8601String(),
            ])
            ->values();

        $paketList = PaketWisata::onlyTrashed()
            ->orderByDesc('deleted_at')
            ->get()
            ->map(fn (PaketWisata $pk): array => [
                'id' => (int) $pk->id_paket,
                'nama_paket' => $pk->nama_paket,
                'deskripsi' => $pk->deskripsi ?? '',
                'harga' => (float) $pk->harga,
                'status_aktif' => (bool) $pk->status_aktif,
                'deleted_at' => $pk->deleted_at?->toIso8601String(),
            ])
            ->values();

        $tiketList = Tiket::onlyTrashed()
            ->with([
                'pemesanan' => fn ($q) => $q->withTrashed()->with([
                    'pengunjung',
                    'jadwal' => fn ($jq) => $jq->withTrashed()->with(['paketWisata' => fn ($pq) => $pq->withTrashed()]),
                ]),
            ])
            ->orderByDesc('deleted_at')
            ->get()
            ->map(function (Tiket $t): array {
                $p = $t->pemesanan;

                return [
                    'id' => (int) $t->id_tiket,
                    'nomor_tiket' => $t->nomor_tiket,
                    'kode' => $p?->kode_booking ?? '-',
                    'pemesan' => $p ? ($p->snapshotNamaPengunjung() ?: '-') : '-',
                    'paket' => $p ? ($p->snapshotNamaPaket() ?: '-') : '-',
                    'status' => $t->status,
                    'parent_deleted' => (bool) ($p && $p->trashed()),
                    'deleted_at' => $t->deleted_at?->toIso8601String(),
                ];
            })
            ->values();

        return Inertia::render('Admin/TempatSampah', [
            'trash' => [
                'pemesanan' => $pemesananList,
                'jadwal' => $jadwalList,
                'paket' => $paketList,
                'tiket' => $tiketList,
            ],
        ]);
    }

    public function restore(Request $request, string $type, int $id): RedirectResponse
    {
        $label = match ($type) {
            'paket' => $this->restorePaket($id),
            'jadwal' => $this->restoreJadwal($id),
            'pemesanan' => $this->restorePemesanan($id),
            'tiket' => $this->restoreTiket($id),
            default => abort(404),
        };

        AdminAuditLogger::log($request, 'trash_restore', $type, $id, [
            'label' => $label,
        ]);

        return redirect()
            ->route('admin.trash')
            ->with('success', "{$label} berhasil dipulihkan ke daftar aktif.");
    }

    public function forceDelete(Request $request, string $type, int $id): RedirectResponse
    {
        $label = match ($type) {
            'paket' => $this->forceDeletePaket($id),
            'jadwal' => $this->forceDeleteJadwal($id),
            'pemesanan' => $this->forceDeletePemesanan($id),
            'tiket' => $this->forceDeleteTiket($id),
            default => abort(404),
        };

        AdminAuditLogger::log($request, 'trash_force_delete', $type, $id, [
            'label' => $label,
        ]);

        return redirect()
            ->route('admin.trash')
            ->with('success', "{$label} berhasil dihapus permanen.");
    }

    private function restorePaket(int $id): string
    {
        $paket = PaketWisata::onlyTrashed()->findOrFail($id);
        $paket->restore();

        return "Paket {$paket->nama_paket}";
    }

    private function restoreJadwal(int $id): string
    {
        $label = '';

        DB::transaction(function () use ($id, &$label): void {
            $jadwalMeta = Jadwal::onlyTrashed()->findOrFail($id);
            $paket = PaketWisata::withTrashed()
                ->where('id_paket', $jadwalMeta->id_paket)
                ->lockForUpdate()
                ->first();

            if (! $paket || $paket->trashed()) {
                throw ValidationException::withMessages([
                    'trash' => 'Pulihkan paket wisata induknya terlebih dahulu sebelum memulihkan sesi jadwal ini.',
                ]);
            }

            $jadwal = Jadwal::onlyTrashed()
                ->where('id_jadwal', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $tanggal = substr((string) $jadwal->tanggal, 0, 10);
            $mulai = $jadwal->formattedJamMulai();
            $selesai = $jadwal->formattedJamSelesai();

            $activeSameDate = Jadwal::query()
                ->where('id_paket', $jadwal->id_paket)
                ->where('tanggal', $tanggal)
                ->lockForUpdate()
                ->get();

            foreach ($activeSameDate as $other) {
                $otherMulai = $other->formattedJamMulai();
                $otherSelesai = $other->formattedJamSelesai();

                if ($otherMulai === $mulai) {
                    throw ValidationException::withMessages([
                        'trash' => "Gagal memulihkan jadwal: sesi {$tanggal} ({$mulai}) sudah aktif untuk paket ini.",
                    ]);
                }

                if ($otherMulai < $selesai && $otherSelesai > $mulai) {
                    throw ValidationException::withMessages([
                        'trash' => "Gagal memulihkan jadwal: waktu sesi {$mulai}–{$selesai} bentrok dengan jadwal aktif ({$otherMulai}–{$otherSelesai}).",
                    ]);
                }
            }

            $jadwal->restore();
            $label = "Jadwal {$tanggal} ({$mulai})";
        });

        return $label;
    }

    private function restorePemesanan(int $id): string
    {
        $kode = '';

        DB::transaction(function () use ($id, &$kode): void {
            // Standard lock order: Pemesanan -> Pembayaran -> Tiket -> Jadwal
            $pemesanan = Pemesanan::onlyTrashed()
                ->where('id_pemesanan', $id)
                ->lockForUpdate()
                ->firstOrFail();
            $kode = $pemesanan->kode_booking;

            $pembayaran = Pembayaran::withTrashed()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $tiketRows = Tiket::withTrashed()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->get();

            $jadwal = Jadwal::withTrashed()
                ->where('id_jadwal', $pemesanan->id_jadwal)
                ->lockForUpdate()
                ->first();

            // Decision #6 (Opsi A): NEVER auto-restore parent jadwal or paket_wisata.
            if (! $jadwal || $jadwal->trashed()) {
                throw ValidationException::withMessages([
                    'trash' => 'Pulihkan jadwal induk secara eksplisit terlebih dahulu sebelum memulihkan reservasi ini.',
                ]);
            }

            $paket = PaketWisata::withTrashed()
                ->where('id_paket', $jadwal->id_paket)
                ->lockForUpdate()
                ->first();

            if (! $paket || $paket->trashed()) {
                throw ValidationException::withMessages([
                    'trash' => 'Pulihkan paket wisata induk secara eksplisit terlebih dahulu sebelum memulihkan reservasi ini.',
                ]);
            }

            if ($jadwal->isSudahLewat()) {
                throw ValidationException::withMessages([
                    'trash' => 'Reservasi tidak dapat dipulihkan karena jadwal sesi kunjungan sudah melewati waktu sekarang (WITA).',
                ]);
            }

            if (in_array($pemesanan->status, [BookingStateMachine::PEMESANAN_MENUNGGU, BookingStateMachine::PEMESANAN_LUNAS], true)) {
                $qty = (int) $pemesanan->jumlah_pengunjung;
                if ((int) $jadwal->sisa_kuota < $qty) {
                    throw ValidationException::withMessages([
                        'trash' => "Reservasi tidak dapat dipulihkan karena sisa kuota sesi ({$jadwal->sisa_kuota}) tidak mencukupi ({$qty} orang).",
                    ]);
                }

                $jadwal->decrement('sisa_kuota', $qty);
            }

            $pemesanan->restore();
            if ($pembayaran && $pembayaran->trashed()) {
                $pembayaran->restore();
            }
            foreach ($tiketRows as $tiket) {
                if ($tiket->trashed()) {
                    $tiket->restore();
                }
            }
        });

        return "Reservasi {$kode}";
    }

    private function restoreTiket(int $id): string
    {
        $tiket = Tiket::onlyTrashed()->findOrFail($id);
        $pemesanan = Pemesanan::withTrashed()->find($tiket->id_pemesanan);
        if ($pemesanan && $pemesanan->trashed()) {
            throw ValidationException::withMessages([
                'trash' => 'Pulihkan reservasi induknya terlebih dahulu sebelum memulihkan e-tiket ini.',
            ]);
        }

        $tiket->restore();

        return "E-tiket {$tiket->nomor_tiket}";
    }

    private function forceDeletePaket(int $id): string
    {
        $paket = PaketWisata::onlyTrashed()->findOrFail($id);
        if (Jadwal::withTrashed()->where('id_paket', $paket->id_paket)->exists()) {
            throw ValidationException::withMessages([
                'trash' => "Paket {$paket->nama_paket} tidak dapat dihapus permanen karena masih memiliki riwayat jadwal (termasuk di Tempat Sampah).",
            ]);
        }

        $nama = $paket->nama_paket;
        $paket->forceDelete();

        return "Paket {$nama}";
    }

    private function forceDeleteJadwal(int $id): string
    {
        $jadwal = Jadwal::onlyTrashed()->findOrFail($id);
        if (Pemesanan::withTrashed()->where('id_jadwal', $jadwal->id_jadwal)->exists()) {
            throw ValidationException::withMessages([
                'trash' => 'Jadwal ini tidak dapat dihapus permanen karena masih memiliki riwayat pemesanan (termasuk di Tempat Sampah).',
            ]);
        }

        $label = 'Jadwal '.substr((string) $jadwal->tanggal, 0, 10).' ('.$jadwal->formattedJamMulai().')';
        $jadwal->forceDelete();

        return $label;
    }

    private function forceDeletePemesanan(int $id): string
    {
        $kode = '';
        $proofFilesToDelete = [];

        DB::transaction(function () use ($id, &$kode, &$proofFilesToDelete): void {
            $pemesanan = Pemesanan::onlyTrashed()
                ->where('id_pemesanan', $id)
                ->lockForUpdate()
                ->firstOrFail();
            $kode = $pemesanan->kode_booking;

            $pembayaran = Pembayaran::withTrashed()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $hasUsedTicket = Tiket::withTrashed()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->where('status', BookingStateMachine::TIKET_DIGUNAKAN)
                ->lockForUpdate()
                ->exists();

            // Decision #5 (Opsi A): Block permanent deletion of financial/active bookings & preserve audit/review history.
            if (! BookingStateMachine::canDeleteOrForceDelete($pemesanan, $pembayaran, $hasUsedTicket)) {
                throw ValidationException::withMessages([
                    'trash' => 'Reservasi finansial (lunas, digunakan, riwayat/proses refund, atau transaksi Midtrans aktif) tidak boleh dihapus permanen demi integritas audit & laporan.',
                ]);
            }

            $hasProtectedAudit = LogNotifikasi::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->whereIn('jenis', [
                    'ulasan_pengunjung',
                    'verifikasi_pembayaran',
                    'refund_pembayaran',
                    'webhook_anomali_pembayaran',
                ])
                ->exists();

            if ($hasProtectedAudit) {
                throw ValidationException::withMessages([
                    'trash' => 'Reservasi yang memiliki jejak audit pembayaran, refund, atau ulasan pengunjung tidak boleh dihapus permanen.',
                ]);
            }

            if ($pembayaran && ! empty($pembayaran->bukti_bayar)) {
                $proofFilesToDelete[] = (string) $pembayaran->bukti_bayar;
            }

            LogNotifikasi::query()->where('id_pemesanan', $pemesanan->id_pemesanan)->delete();
            PaymentAttempt::query()->where('id_pemesanan', $pemesanan->id_pemesanan)->delete();
            Tiket::withTrashed()->where('id_pemesanan', $pemesanan->id_pemesanan)->forceDelete();
            Pembayaran::withTrashed()->where('id_pemesanan', $pemesanan->id_pemesanan)->forceDelete();
            $pemesanan->forceDelete();
        });

        // P0-08 / A8-04: Clean up orphan proof files strictly AFTER DB commit.
        foreach ($proofFilesToDelete as $path) {
            if ($path !== '' && ! str_contains($path, '..') && str_starts_with($path, 'bukti-bayar/') && Storage::disk('local')->exists($path)) {
                Storage::disk('local')->delete($path);
            }
        }

        return "Reservasi {$kode}";
    }

    private function forceDeleteTiket(int $id): string
    {
        $nomor = '';

        DB::transaction(function () use ($id, &$nomor): void {
            // SEC-10: Check parent booking/payment financial guards before permanent ticket deletion.
            $meta = Tiket::onlyTrashed()->findOrFail($id);
            $pemesanan = Pemesanan::withTrashed()
                ->where('id_pemesanan', $meta->id_pemesanan)
                ->lockForUpdate()
                ->first();

            $pembayaran = $pemesanan
                ? Pembayaran::withTrashed()
                    ->where('id_pemesanan', $pemesanan->id_pemesanan)
                    ->lockForUpdate()
                    ->first()
                : null;

            $tiket = Tiket::onlyTrashed()
                ->where('id_tiket', $id)
                ->lockForUpdate()
                ->firstOrFail();

            if (
                $tiket->status === BookingStateMachine::TIKET_DIGUNAKAN
                || ($pemesanan && ! BookingStateMachine::canDeleteOrForceDelete($pemesanan, $pembayaran, false))
            ) {
                throw ValidationException::withMessages([
                    'trash' => 'E-tiket milik reservasi finansial atau yang sudah digunakan tidak boleh dihapus permanen demi integritas audit.',
                ]);
            }

            $nomor = $tiket->nomor_tiket;
            $tiket->forceDelete();
        });

        return "E-tiket {$nomor}";
    }
}
