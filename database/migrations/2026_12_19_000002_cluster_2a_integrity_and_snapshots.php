<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Ensure no duplicate tiket.id_pemesanan exist before adding UNIQUE constraint.
        $dupTiket = DB::table('tiket')
            ->select('id_pemesanan', DB::raw('COUNT(*) as cnt'))
            ->groupBy('id_pemesanan')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('id_pemesanan')
            ->all();

        if ($dupTiket !== []) {
            throw new RuntimeException(
                'Migrasi dihentikan: ditemukan duplikat tiket untuk id_pemesanan: '.implode(', ', $dupTiket).'. Rapikan secara manual sebelum memasang unique constraint.'
            );
        }

        // 2. Ensure no duplicate paket_wisata.nama_paket exist before adding UNIQUE constraint.
        $dupPaket = DB::table('paket_wisata')
            ->select('nama_paket', DB::raw('COUNT(*) as cnt'))
            ->groupBy('nama_paket')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('nama_paket')
            ->all();

        if ($dupPaket !== []) {
            throw new RuntimeException(
                'Migrasi dihentikan: ditemukan duplikat nama_paket di paket_wisata: '.implode(', ', $dupPaket).'. Rapikan secara manual sebelum memasang unique constraint.'
            );
        }

        // 3. Add historical snapshot columns to pemesanan.
        Schema::table('pemesanan', function (Blueprint $table): void {
            if (! Schema::hasColumn('pemesanan', 'nama_paket_snapshot')) {
                $table->string('nama_paket_snapshot', 150)->nullable()->after('total_biaya');
            }
            if (! Schema::hasColumn('pemesanan', 'harga_satuan_snapshot')) {
                $table->decimal('harga_satuan_snapshot', 12, 2)->nullable()->after('nama_paket_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'tanggal_kunjungan_snapshot')) {
                $table->date('tanggal_kunjungan_snapshot')->nullable()->after('harga_satuan_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'jam_mulai_snapshot')) {
                $table->time('jam_mulai_snapshot')->nullable()->after('tanggal_kunjungan_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'jam_selesai_snapshot')) {
                $table->time('jam_selesai_snapshot')->nullable()->after('jam_mulai_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'nama_pengunjung_snapshot')) {
                $table->string('nama_pengunjung_snapshot', 255)->nullable()->after('jam_selesai_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'email_snapshot')) {
                $table->string('email_snapshot', 255)->nullable()->after('nama_pengunjung_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'no_hp_snapshot')) {
                $table->string('no_hp_snapshot', 25)->nullable()->after('email_snapshot');
            }
            if (! Schema::hasColumn('pemesanan', 'instansi_snapshot')) {
                $table->string('instansi_snapshot', 255)->nullable()->after('no_hp_snapshot');
            }
        });

        // 4. Add expired_at and refund_amount to pembayaran.
        Schema::table('pembayaran', function (Blueprint $table): void {
            if (! Schema::hasColumn('pembayaran', 'expired_at')) {
                $table->dateTime('expired_at')->nullable()->after('waktu_bayar');
            }
            if (! Schema::hasColumn('pembayaran', 'refund_amount')) {
                $table->decimal('refund_amount', 12, 2)->nullable()->after('refunded_at');
            }
        });

        // 5. Add unique index on tiket.id_pemesanan.
        if (! $this->hasIndex('tiket', 'uq_tiket_id_pemesanan')) {
            Schema::table('tiket', function (Blueprint $table): void {
                $table->unique('id_pemesanan', 'uq_tiket_id_pemesanan');
            });
        }

        // 6. Add unique index on paket_wisata.nama_paket.
        if (! $this->hasIndex('paket_wisata', 'uq_paket_wisata_nama_paket')) {
            Schema::table('paket_wisata', function (Blueprint $table): void {
                $table->unique('nama_paket', 'uq_paket_wisata_nama_paket');
            });
        }

        // 7. Backfill snapshots and null kode_booking safely (dialect-agnostic chunking).
        $this->backfillPemesanan();
        $this->backfillPembayaranExpiredAt();
    }

    public function down(): void
    {
        if ($this->hasIndex('paket_wisata', 'uq_paket_wisata_nama_paket')) {
            Schema::table('paket_wisata', function (Blueprint $table): void {
                $table->dropUnique('uq_paket_wisata_nama_paket');
            });
        }

        if ($this->hasIndex('tiket', 'uq_tiket_id_pemesanan')) {
            Schema::table('tiket', function (Blueprint $table): void {
                $table->dropUnique('uq_tiket_id_pemesanan');
            });
        }

        Schema::table('pembayaran', function (Blueprint $table): void {
            $dropCols = array_values(array_filter(
                ['expired_at', 'refund_amount'],
                fn (string $col): bool => Schema::hasColumn('pembayaran', $col)
            ));
            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });

        Schema::table('pemesanan', function (Blueprint $table): void {
            $candidates = [
                'nama_paket_snapshot',
                'harga_satuan_snapshot',
                'tanggal_kunjungan_snapshot',
                'jam_mulai_snapshot',
                'jam_selesai_snapshot',
                'nama_pengunjung_snapshot',
                'email_snapshot',
                'no_hp_snapshot',
                'instansi_snapshot',
            ];
            $dropCols = array_values(array_filter(
                $candidates,
                fn (string $col): bool => Schema::hasColumn('pemesanan', $col)
            ));
            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });
    }

    private function backfillPemesanan(): void
    {
        DB::table('pemesanan')
            ->orderBy('id_pemesanan')
            ->chunkById(100, function ($rows): void {
                foreach ($rows as $row) {
                    $updates = [];

                    if (empty($row->kode_booking)) {
                        $updates['kode_booking'] = $this->generateUniqueBookingCode();
                    }

                    $jadwal = DB::table('jadwal')->where('id_jadwal', $row->id_jadwal)->first();
                    $paket = $jadwal
                        ? DB::table('paket_wisata')->where('id_paket', $jadwal->id_paket)->first()
                        : null;
                    $pengunjung = DB::table('pengunjung')->where('id_pengunjung', $row->id_pengunjung)->first();

                    if ($row->nama_paket_snapshot === null && $paket) {
                        $updates['nama_paket_snapshot'] = $paket->nama_paket;
                    }
                    if ($row->harga_satuan_snapshot === null) {
                        if ($paket) {
                            $updates['harga_satuan_snapshot'] = $paket->harga;
                        } elseif ((int) $row->jumlah_pengunjung > 0) {
                            $updates['harga_satuan_snapshot'] = round(((float) $row->total_biaya) / (int) $row->jumlah_pengunjung, 2);
                        }
                    }
                    if ($row->tanggal_kunjungan_snapshot === null && $jadwal) {
                        $updates['tanggal_kunjungan_snapshot'] = substr((string) $jadwal->tanggal, 0, 10);
                    }
                    if ($row->jam_mulai_snapshot === null && $jadwal) {
                        $updates['jam_mulai_snapshot'] = $jadwal->jam_mulai;
                    }
                    if ($row->jam_selesai_snapshot === null && $jadwal) {
                        $updates['jam_selesai_snapshot'] = $jadwal->jam_selesai;
                    }
                    if ($row->nama_pengunjung_snapshot === null && $pengunjung) {
                        $updates['nama_pengunjung_snapshot'] = $pengunjung->nama;
                        $updates['email_snapshot'] = $pengunjung->email;
                        $updates['no_hp_snapshot'] = $pengunjung->no_hp;
                        $updates['instansi_snapshot'] = $pengunjung->instansi;
                    }

                    if ($updates !== []) {
                        DB::table('pemesanan')
                            ->where('id_pemesanan', $row->id_pemesanan)
                            ->update($updates);
                    }
                }
            }, 'id_pemesanan');
    }

    private function backfillPembayaranExpiredAt(): void
    {
        DB::table('pembayaran')
            ->whereNull('expired_at')
            ->whereIn('status', ['menunggu', 'pending'])
            ->orderBy('id_pembayaran')
            ->chunkById(100, function ($rows): void {
                foreach ($rows as $row) {
                    $pemesanan = DB::table('pemesanan')
                        ->where('id_pemesanan', $row->id_pemesanan)
                        ->first();
                    if (! $pemesanan || empty($pemesanan->tanggal_pemesanan)) {
                        continue;
                    }

                    $base = \Carbon\Carbon::parse($pemesanan->tanggal_pemesanan, 'Asia/Makassar');
                    $isManual = in_array(strtolower((string) $row->metode), ['transfer', 'qris'], true)
                        && empty($row->midtrans_order_id);
                    $expiredAt = $isManual ? $base->copy()->addHours(24) : $base->copy()->addMinutes(60);

                    DB::table('pembayaran')
                        ->where('id_pembayaran', $row->id_pembayaran)
                        ->update(['expired_at' => $expiredAt->toDateTimeString()]);
                }
            }, 'id_pembayaran');
    }

    private function generateUniqueBookingCode(): string
    {
        foreach ([8, 9] as $digits) {
            $min = 10 ** ($digits - 1);
            $max = (10 ** $digits) - 1;
            for ($attempt = 0; $attempt < 50; $attempt++) {
                $candidate = 'BMF'.random_int($min, $max);
                $existsBooking = DB::table('pemesanan')->where('kode_booking', $candidate)->exists();
                $existsTiket = DB::table('tiket')->where('nomor_tiket', $candidate)->exists();
                if (! $existsBooking && ! $existsTiket) {
                    return $candidate;
                }
            }
        }

        throw new RuntimeException('Gagal membuat kode_booking unik saat backfill migrasi 2A.');
    }

    private function hasIndex(string $table, string $indexName): bool
    {
        $driver = DB::getDriverName();
        if ($driver === 'sqlite') {
            $indexes = DB::select("PRAGMA index_list('{$table}')");
            foreach ($indexes as $idx) {
                if (($idx->name ?? '') === $indexName) {
                    return true;
                }
            }

            return false;
        }

        $indexes = DB::select("SHOW INDEX FROM `{$table}` WHERE Key_name = ?", [$indexName]);

        return $indexes !== [];
    }
};
