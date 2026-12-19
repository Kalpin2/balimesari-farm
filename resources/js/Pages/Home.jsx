import { useRef } from 'react';
import SeoHead from '../Components/SeoHead';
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

export default function Home({ paketList, jadwalList, ulasanList, serverTimeWita = null }) {
    const rootRef = useRef(null);
    useLandingMotion(rootRef);

    return (
        <div ref={rootRef} className="landing-root">
            <SeoHead title="Bali Mesari Farm — Agrowisata & Reservasi Kunjungan Denpasar Timur" />

            <Navigation />

            <main id="main">
                <Hero />
                <Paket paketList={paketList} />
                <Galeri />
                <Alur />
                <KunjunganGrup />
                <JarakLokasi />
                <Jadwal jadwalList={jadwalList} paketList={paketList} serverTimeWita={serverTimeWita} />
                <Ulasan ulasanList={ulasanList} />
                <Faq />
                <CekStatus />
            </main>

            <Footer />
        </div>
    );
}
