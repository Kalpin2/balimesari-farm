/*
 * Data dummy pembayaran (H08 prototipe UI). Bentuk mengikuti tabel `pembayaran`
 * tahap 1 (migrasi 2026_01_01_000006_create_pembayaran_table.php):
 * id_pembayaran, id_pemesanan, metode, jumlah_bayar, waktu_bayar, bukti_bayar,
 * status (menunggu | verified | ditolak).
 *
 * SEMUA nilai di bawah adalah [CONTOH] — bukan data nyata.
 * - id_pemesanan 1–4 menunjuk baris dummy di mock/pemesanan.js dengan status
 *   sejalan: 1–2 menunggu, 3 lunas → verified, 4 batal → ditolak.
 * - jumlah_bayar null → tampil "Harga menyusul" (harga paket masih 0 / belum
 *   ditetapkan pemilik; tidak mengarang angka rupiah).
 * - bukti_bayar null → tampil placeholder kotak "Bukti transfer [CONTOH]"
 *   (tidak ada berkas gambar nyata pada prototipe).
 * - waktu_bayar memakai stempel ISO [CONTOH] agar format WITA teruji.
 */
export const PEMBAYARAN = [
    { id_pembayaran: 1, id_pemesanan: 1, metode: 'Transfer BCA', jumlah_bayar: null, waktu_bayar: '2026-11-12T13:20:00', bukti_bayar: null, status: 'menunggu' },
    { id_pembayaran: 2, id_pemesanan: 2, metode: 'Transfer BRI', jumlah_bayar: null, waktu_bayar: '2026-11-12T11:05:00', bukti_bayar: null, status: 'menunggu' },
    { id_pembayaran: 3, id_pemesanan: 3, metode: 'QRIS', jumlah_bayar: null, waktu_bayar: '2026-11-11T16:40:00', bukti_bayar: null, status: 'verified' },
    { id_pembayaran: 4, id_pemesanan: 4, metode: 'Transfer BNI', jumlah_bayar: null, waktu_bayar: '2026-11-10T14:15:00', bukti_bayar: null, status: 'ditolak' },
];

export default PEMBAYARAN;
