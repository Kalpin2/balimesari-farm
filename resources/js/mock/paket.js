/*
 * Data dummy paket wisata (T6 & T24 prototipe UI). Bentuk mengikuti skema tahap 1
 * (tabel paket_wisata: id_paket, nama_paket, deskripsi, harga, status_aktif).
 * Nama paket = nama di seeder proposal. Harga 0 → ditampilkan "Harga menyusul".
 * Deskripsi [CONTOH]: hanya memakai fakta proposal (kebun anggur ±30 varietas,
 * kebun sayur, budi daya lele, peternakan kambing). Durasi & kuota belum ada
 * di proposal → null, tampil sebagai [ISI].
 */
export const PAKET = [
    {
        id_paket: 1,
        slug: 'kebun-anggur',
        breadcrumb: 'KEBUN ANGGUR',
        nama_paket: 'Wisata Anggur',
        deskripsi: 'Menyusuri kebun anggur ±30 varietas yang tumbuh di para-para, melihat perawatan buah, dan memetik sesuai musim.',
        // [CONTOH] Meta, paragraf detail, aktivitas, caption, dan 4 slot sesi H10 (sumber: frame dokumen A; durasi/kuota asli masih null).
        meta: '60 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
        gambarCap: 'FASE MATANG · TANDAN ANGGUR IMPOR',
        deskripsiDetail: [
            'Kebun anggur impor seluas empat belas are dengan sekitar tiga puluh varietas. Pemandu menjelaskan fase tumbuh dan cara panen.',
            'Tiket berlaku untuk satu sesi 60 menit. Datang 10 menit sebelum sesi dimulai untuk verifikasi.',
        ],
        aktivitas: [
            { nomor: '01', teks: 'Tur lorong kebun & pengenalan varietas impor' },
            { nomor: '02', teks: 'Penjelasan fase tumbuh: benih, berbunga, mekar, matang' },
            { nomor: '03', teks: 'Mencicipi anggur hasil panen musim ini' },
            { nomor: '04', teks: 'Sesi foto di lorong anggur' },
        ],
        aktivitasCatatan: null,
        // [CONTOH] Sisa kuota per sesi (mock/jadwal.js belum memuat 4 slot jam ini).
        sesi: [
            { id: '09:00', jam: '09:00', sisa: 3, penuh: false },
            { id: '11:00', jam: '11:00', sisa: 5, penuh: false },
            { id: '13:00', jam: '13:00', sisa: 2, penuh: false },
            { id: '15:00', jam: '15:00', sisa: 0, penuh: true },
        ],
        batasMaks: 15,
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kebun Anggur',
        gambar: '/images/paket/kebun-anggur.jpg',
        alt: 'Lorong para-para kebun anggur hijau yang rimbun di Bali Mesari Farm',
    },
    {
        id_paket: 2,
        slug: 'kebun-sayur',
        breadcrumb: 'KEBUN SAYUR',
        nama_paket: 'Wisata Sayur',
        deskripsi: 'Berjalan di bedeng kebun sayur, mengenal tanaman yang sedang ditanam, dan ikut memanen sayur bersama pemandu.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kebun Sayur',
        gambar: '/images/paket/kebun-sayur.jpg',
        alt: 'Bedeng tanaman sayuran hijau segar di area kebun sayur Bali Mesari Farm',
    },
    {
        id_paket: 3,
        slug: 'kolam-lele',
        breadcrumb: 'KOLAM LELE',
        nama_paket: 'Wisata Lele',
        deskripsi: 'Melihat kolam budi daya lele, cara pemberian pakan, dan bagaimana air kolam dijaga.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kolam Lele',
        gambar: '/images/paket/kolam-lele.jpg',
        alt: 'Kolam budi daya ikan lele dengan pengamatan air dan pakan di Bali Mesari Farm',
    },
    {
        id_paket: 4,
        slug: 'kandang-kambing',
        breadcrumb: 'KANDANG KAMBING',
        nama_paket: 'Wisata Kambing',
        deskripsi: 'Berkunjung ke peternakan kambing, melihat kandang, dan ikut memberi pakan dengan pendampingan petugas.',
        harga: 0,
        durasi: null,
        kuota: null,
        status_aktif: true,
        foto: 'Foto: Kandang Kambing',
        gambar: '/images/paket/kandang-kambing.jpg',
        alt: 'Kandang kayu dan kambing ternak di area peternakan Bali Mesari Farm',
    },
];

export default PAKET;
