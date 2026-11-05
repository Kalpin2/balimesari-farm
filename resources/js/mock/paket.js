/*
 * Data dummy paket wisata (T6 prototipe UI). Bentuk mengikuti skema tahap 1
 * (tabel paket_wisata: id_paket, nama_paket, deskripsi, harga, status_aktif).
 * Nama paket = nama di seeder proposal. Harga 0 → ditampilkan "Harga menyusul".
 * Deskripsi [CONTOH]: hanya memakai fakta proposal (kebun anggur ±30 varietas,
 * kebun sayur, budi daya lele, peternakan kambing). Durasi & kuota belum ada
 * di proposal → null, tampil sebagai [ISI].
 */
export const PAKET = [
    {
        id_paket: 1,
        nama_paket: 'Wisata Anggur',
        deskripsi: 'Menyusuri kebun anggur ±30 varietas yang tumbuh di para-para, melihat perawatan buah, dan memetik sesuai musim.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kebun Anggur',
    },
    {
        id_paket: 2,
        nama_paket: 'Wisata Sayur',
        deskripsi: 'Berjalan di bedeng kebun sayur, mengenal tanaman yang sedang ditanam, dan ikut memanen sayur bersama pemandu.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kebun Sayur',
    },
    {
        id_paket: 3,
        nama_paket: 'Wisata Lele',
        deskripsi: 'Melihat kolam budi daya lele, cara pemberian pakan, dan bagaimana air kolam dijaga.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kolam Lele',
    },
    {
        id_paket: 4,
        nama_paket: 'Wisata Kambing',
        deskripsi: 'Berkunjung ke peternakan kambing, melihat kandang, dan ikut memberi pakan dengan pendampingan petugas.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kandang Kambing',
    },
];

export default PAKET;
