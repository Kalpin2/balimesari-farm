/*
 * Data dummy jadwal kunjungan (T7 prototipe UI). Bentuk mengikuti tabel
 * `jadwal` tahap 1: id_jadwal, id_paket, tanggal, jam_mulai, jam_selesai,
 * kuota, sisa_kuota.
 *
 * PENTING: tanggal, jam, dan angka kuota di bawah adalah [CONTOH] untuk
 * menampilkan bentuk daftar — bukan jadwal nyata Bali Mesari Farm. Kuota per
 * sesi masih [ISI] di proposal (lihat PROGRESS.md "Fakta yang harus diisi").
 */
export const JADWAL = [
    { id_jadwal: 1, id_paket: 1, tanggal: '2026-12-05', jam_mulai: '08:00', jam_selesai: '10:00', kuota: 20, sisa_kuota: 12 },
    { id_jadwal: 2, id_paket: 1, tanggal: '2026-12-05', jam_mulai: '13:00', jam_selesai: '15:00', kuota: 20, sisa_kuota: 0 },
    { id_jadwal: 3, id_paket: 2, tanggal: '2026-12-06', jam_mulai: '08:00', jam_selesai: '10:00', kuota: 15, sisa_kuota: 9 },
    { id_jadwal: 4, id_paket: 3, tanggal: '2026-12-06', jam_mulai: '13:00', jam_selesai: '15:00', kuota: 15, sisa_kuota: 15 },
    { id_jadwal: 5, id_paket: 4, tanggal: '2026-12-12', jam_mulai: '08:00', jam_selesai: '10:00', kuota: 10, sisa_kuota: 3 },
    { id_jadwal: 6, id_paket: 4, tanggal: '2026-12-12', jam_mulai: '13:00', jam_selesai: '15:00', kuota: 10, sisa_kuota: 7 },
    // [CONTOH] jadwal "hari ini" untuk kartu dashboard H03 (tanggal tetap, lihat Dashboard.jsx).
    { id_jadwal: 7, id_paket: 1, tanggal: '2026-11-09', jam_mulai: '08:00', jam_selesai: '10:00', kuota: 45, sisa_kuota: 21 },
];

export default JADWAL;