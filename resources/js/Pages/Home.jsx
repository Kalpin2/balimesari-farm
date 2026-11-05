import { Head } from '@inertiajs/react';
import Hero from '../Components/Hero';
import Alur from '../Components/Alur';
import Faq from '../Components/Faq';
import Paket from '../Components/Paket';
import Jadwal from '../Components/Jadwal';
import Ulasan from '../Components/Ulasan';
import CekStatus from '../Components/CekStatus';
import KunjunganGrup from '../Components/KunjunganGrup';
import Galeri from '../Components/Galeri';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';

export default function Home() {
    return (
        <>
            <Head title="Beranda" />

            <Navigation />

            <main id="main">
                <Hero />
                <Alur />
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
