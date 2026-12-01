import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import Icon from './Icon';

/*
 * FAQ statis (T4 — sinkron geometri 1:1):
 * - 2 kolom di desktop: kiri judul sticky, kanan daftar baris dipisah border 1px.
 * - Single-open accordion dengan transisi CSS grid-template-rows: 0fr -> 1fr (300ms ease).
 * - Ikon garis 2px: "+" saat tertutup berubah menjadi "−" saat terbuka.
 * - Jawaban HANYA dari fakta proposal; fakta yang belum ditetapkan tetap bertanda [ISI].
 */
const ITEMS = [
    {
        q: 'Bagaimana cara reservasi kunjungan?',
        a: 'Pilih paket wisata, pilih jadwal kunjungan, isi data pengunjung, lakukan pembayaran, lalu terima e-tiket. Lima langkah itu berurutan.',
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
    const [openIndex, setOpenIndex] = useState(0);
    const page = usePage();
    const bmf = page?.props?.bmf;
    const isLive = bmf !== undefined;

    const items = isLive
        ? [
            ITEMS[0],
            {
                q: ITEMS[1].q,
                a: 'Setelah data reservasi dikirim, pilih metode pembayaran (Transfer Bank, QRIS, atau Bayar di Lokasi) dan unggah bukti transaksi. Admin memeriksa lalu memverifikasi pembayaran Anda.',
            },
            ITEMS[2],
            {
                q: ITEMS[3].q,
                a: `Setiap jadwal kunjungan memiliki kuota sesi. Sisa kuota berkurang otomatis sesuai jumlah pengunjung yang didaftarkan. ${bmf?.batas_kuota || 'Batas kuota per sesi tertera langsung pada daftar jadwal.'}`,
            },
            {
                q: ITEMS[4].q,
                a: `Status reservasi dapat dibatalkan oleh pengelola (kuota sesi otomatis dikembalikan). ${bmf?.kebijakan_batal || 'Untuk pengajuan pembatalan atau jadwal ulang, hubungi pengelola Bali Mesari Farm.'}`,
            },
            {
                q: ITEMS[5].q,
                a: bmf?.ketentuan_tanpa_reservasi || 'Disarankan melakukan reservasi terlebih dahulu melalui web agar ketersediaan kuota sesi terjamin.',
            },
        ]
        : ITEMS;

    function toggle(index) {
        setOpenIndex((prev) => (prev === index ? null : index));
    }

    return (
        <section id="faq" data-8b-section="faq" className="ui-section faq-sec" aria-labelledby="faq-title">
            <div className="ui-section__inner faq__layout">
                <header className="faq__head fq__head">
                    <p className="ui-section__eyebrow">Pertanyaan umum</p>
                    <h2 id="faq-title">Hal yang sering ditanyakan</h2>
                    <p className="ui-section__intro">
                        Jawaban singkat untuk hal yang paling sering ditanyakan pengunjung sebelum berkunjung.
                    </p>
                </header>

                <div className="faq__list fq__list">
                    {items.map((item, i) => {
                        const isOpen = openIndex === i;
                        const btnId = `faq-btn-${i}`;
                        const panelId = `faq-panel-${i}`;

                        return (
                            <div
                                className={isOpen ? 'faq__item fq__item faq__item--open' : 'faq__item fq__item'}
                                key={item.q}
                            >
                                <h3 className="faq__heading">
                                    <button
                                        id={btnId}
                                        type="button"
                                        className="faq__q"
                                        aria-expanded={isOpen}
                                        aria-controls={panelId}
                                        onClick={() => toggle(i)}
                                    >
                                        <span>{item.q}</span>
                                        <span className="faq__icon" aria-hidden="true">
                                            <Icon name={isOpen ? 'minus' : 'plus'} size={20} />
                                        </span>
                                    </button>
                                </h3>

                                <div
                                    id={panelId}
                                    role="region"
                                    aria-labelledby={btnId}
                                    className="faq__panel"
                                    aria-hidden={!isOpen}
                                >
                                    <div className="faq__panel-inner">
                                        <p className="faq__a">{item.a}</p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
