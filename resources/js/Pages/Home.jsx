import { Head } from '@inertiajs/react';
import Faq from '../Components/Faq';
import Paket from '../Components/Paket';
import Jadwal from '../Components/Jadwal';
import Ulasan from '../Components/Ulasan';
import CekStatus from '../Components/CekStatus';
import KunjunganGrup from '../Components/KunjunganGrup';
import Galeri from '../Components/Galeri';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';

export default function Home({ app }) {
    return (
        <>
            <Head title="Beranda" />

            <Navigation />

            <main id="main" style={{ maxWidth: 760, margin: '0 auto', padding: '4rem 1.25rem' }}>
                <p style={{ letterSpacing: '.18em', textTransform: 'uppercase', fontSize: 12, opacity: .6 }}>
                    Sistem Informasi Reservasi
                </p>
                <h1 style={{ fontSize: 40, lineHeight: 1.15, margin: '.5rem 0 1rem' }}>
                    Bali Mesari Farm
                </h1>
                <p style={{ fontSize: 17, lineHeight: 1.7, opacity: .8 }}>
                    Manajemen kunjungan agrowisata. Halaman ini adalah fondasi Laravel 12 + Inertia + React
                    (tahap 1 dari 3).
                </p>
                <dl style={{ marginTop: '2.5rem', fontSize: 14, opacity: .7 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <dt style={{ minWidth: 90 }}>Laravel</dt>
                        <dd style={{ margin: 0 }}>{app.laravel}</dd>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <dt style={{ minWidth: 90 }}>PHP</dt>
                        <dd style={{ margin: 0 }}>{app.php}</dd>
                    </div>
                </dl>
            </main>

            <Paket />
            <Jadwal />
            <KunjunganGrup />
            <Galeri />
            <Ulasan />
            <CekStatus />
            <Faq />
            <Footer />
        </>
    );
}
