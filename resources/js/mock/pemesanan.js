/*
 * Data dummy pemesanan (H03 prototipe UI). Bentuk mengikuti tabel `pemesanan`
 * tahap 1: id_pemesanan, id_pengunjung, id_jadwal, tanggal_pemesanan,
 * jumlah_pengunjung, total_biaya, status (menunggu | lunas | batal).
 *
 * SEMUA nilai di bawah adalah [CONTOH] — bukan data nyata. Nama pengunjung
 * jelas fiktif ("Pengunjung Contoh N"); id_pengunjung menunjuk baris dummy
 * yang akan diisi di H05. total_biaya null → tampil "Harga menyusul" (harga
 * belum ditetapkan pemilik). id_jadwal menunjuk baris di mock/jadwal.js.
 */
export const PEMESANAN = [
    { id_pemesanan: 1, id_pengunjung: 1, id_jadwal: 1, tanggal_pemesanan: '2026-11-09T08:15:00', jumlah_pengunjung: 4, total_biaya: null, status: 'menunggu' },
    { id_pemesanan: 2, id_pengunjung: 2, id_jadwal: 2, tanggal_pemesanan: '2026-11-09T09:40:00', jumlah_pengunjung: 2, total_biaya: null, status: 'menunggu' },
    { id_pemesanan: 3, id_pengunjung: 3, id_jadwal: 3, tanggal_pemesanan: '2026-11-09T11:05:00', jumlah_pengunjung: 10, total_biaya: null, status: 'lunas' },
    { id_pemesanan: 4, id_pengunjung: 4, id_jadwal: 5, tanggal_pemesanan: '2026-11-05T14:20:00', jumlah_pengunjung: 6, total_biaya: null, status: 'batal' },
];

export const PENGUNJUNG = [
    { id_pengunjung: 1, nama: 'Pengunjung Contoh 1', no_hp: '081000000001', email: 'contoh1@example.com', instansi: 'Instansi Contoh 1' },
    { id_pengunjung: 2, nama: 'Pengunjung Contoh 2', no_hp: '081000000002', email: 'contoh2@example.com', instansi: null },
    { id_pengunjung: 3, nama: 'Pengunjung Contoh 3', no_hp: '081000000003', email: 'contoh3@example.com', instansi: null },
    { id_pengunjung: 4, nama: 'Pengunjung Contoh 4', no_hp: '081000000004', email: 'contoh4@example.com', instansi: 'Instansi Contoh 4' },
];

export default PEMESANAN;
