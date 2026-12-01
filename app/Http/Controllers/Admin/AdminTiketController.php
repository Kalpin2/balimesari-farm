<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pemesanan;
use App\Models\Tiket;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminTiketController extends Controller
{
    public function index(): Response
    {
        $tiketList = Tiket::query()
            ->with(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisata'])
            ->orderByDesc('id_tiket')
            ->get()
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

        DB::transaction(function () use ($tiket, $targetStatus, $adminId): void {
            $locked = Tiket::query()
                ->where('id_tiket', $tiket->id_tiket)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status === $targetStatus) {
                return;
            }

            if ($locked->status === 'batal' && $targetStatus === 'digunakan') {
                throw ValidationException::withMessages([
                    'status' => 'Tiket yang sudah dibatalkan tidak dapat ditandai digunakan.',
                ]);
            }

            if ($locked->status === 'digunakan' && $targetStatus === 'batal') {
                throw ValidationException::withMessages([
                    'status' => 'Tiket yang sudah digunakan untuk cek-in tidak dapat dibatalkan.',
                ]);
            }

            $locked->update(['status' => $targetStatus]);

            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $locked->id_pemesanan)
                ->lockForUpdate()
                ->first();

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
            } elseif ($targetStatus === 'digunakan' && $pemesanan) {
                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => $adminId,
                    'jenis' => 'checkin_tiket',
                    'isi_pesan' => "Tiket {$locked->nomor_tiket} ({$pemesanan->kode_booking}) telah check-in di pintu masuk.",
                    'waktu_kirim' => now(),
                ]);
            }
        });

        return redirect()
            ->route('admin.tiket')
            ->with('success', "Status tiket {$tiket->nomor_tiket} diperbarui menjadi {$targetStatus}.");
    }
}
