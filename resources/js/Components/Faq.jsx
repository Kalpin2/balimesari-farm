import Section from './Section';
import Icon from './Icon';

/*
 * FAQ statis (T4): <details>/<summary> bawaan HTML, tanpa script.
 * Jawaban HANYA dari fakta proposal (alur 5 langkah, bukti bayar diverifikasi
 * admin, nomor tiket + kode QR, kuota per jadwal). Sisanya [ISI] — jangan dikarang.
 */
const ITEMS = [
    {
        q: 'Bagaimana cara reservasi kunjungan?',
        a: 'Pilih paket wisata, pilih jadwal kunjungan, isi data pengunjung, lakukan pembayaran, lalu terima e-tiket. Lima langkah itu berurutan.',
        open: true,
    },
    {
        q: 'Bagaimana cara membayar?',
        a: 'Setelah data reservasi dikirim, unggah bukti pembayaran. Admin memverifikasi bukti tersebut; selama belum diverifikasi, status pembayaran masih "menunggu". Metode pembayaran yang diterima: [ISI].',
    },
    {
        q: 'Apa itu e-tiket dan kapan saya terima?',
        a: 'E-tiket berisi nomor tiket dan kode QR. Tiket terbit setelah pembayaran diverifikasi, dan ditunjukkan saat kunjungan. Status tiket: aktif, sudah digunakan, atau batal.',
    },
    {
        q: 'Bagaimana kuota kunjungan dihitung?',
        a: 'Setiap jadwal kunjungan punya kuota. Sisa kuota berkurang sesuai jumlah pengunjung yang kamu daftarkan, jadi satu jadwal bisa penuh. Batas kuota per sesi: [ISI].',
    },
    {
        q: 'Bisakah reservasi dibatalkan?',
        a: 'Status reservasi bisa menjadi "batal". Kebijakan pembatalan dan pengembalian dana: [ISI].',
    },
    {
        q: 'Apakah bisa datang tanpa reservasi?',
        a: '[ISI] — belum ada ketentuan kunjungan tanpa reservasi di proposal.',
    },
];

export default function Faq() {
    return (
        <Section
            id="faq"
            eyebrow="Pertanyaan umum"
            title="Hal yang sering ditanyakan"
            intro="Jawaban singkat untuk hal yang paling sering ditanyakan pengunjung sebelum berkunjung."
        >
            <div className="faq">
                {ITEMS.map((item) => (
                    <details name="faq" className="faq__item" key={item.q} open={item.open || undefined}>
                        <summary className="faq__q">
                            <span>{item.q}</span>
                            <Icon name="chevron-down" size={20} />
                        </summary>
                        <p className="faq__a">{item.a}</p>
                    </details>
                ))}
            </div>
        </Section>
    );
}