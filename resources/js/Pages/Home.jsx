import { useRef } from 'react';
import { Head } from '@inertiajs/react';
import useLandingMotion from '../hooks/useLandingMotion';
import Navigation from '../Components/Navigation';
import Hero from '../Components/Hero';
import Paket from '../Components/Paket';
import Galeri from '../Components/Galeri';
import Alur from '../Components/Alur';
import KunjunganGrup from '../Components/KunjunganGrup';
import JarakLokasi from '../Components/JarakLokasi';
import Jadwal from '../Components/Jadwal';
import Ulasan from '../Components/Ulasan';
import Faq from '../Components/Faq';
import CekStatus from '../Components/CekStatus';
import Footer from '../Components/Footer';

export default function Home() {
    const rootRef = useRef(null);
    useLandingMotion(rootRef);

    return (
        <div ref={rootRef} className="landing-root">
            <Head title="Beranda" />

            <Navigation />

            <main id="main">
                <Hero />
                <Paket />
                <Galeri />
                <Alur />
                <KunjunganGrup />
                <JarakLokasi />
                <Jadwal />
                <Ulasan />
                <Faq />
                <CekStatus />
            </main>

            <Footer />
        </div>
    );
}
