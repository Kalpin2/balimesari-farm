import { useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import useCekStatusScene from '../hooks/useCekStatusScene';
import Icon from './Icon';
import Button from './Button';
import Photo from './Photo';

/*
 * Bagian "Cek status reservasi" (Landing — 1 Langkah Langsung via POST /cek):
 * - Memasukkan kode booking + email pemesan langsung di beranda,
 *   lalu kirim POST /cek via Inertia (zero email di URL query string — SEC-01).
 * - Fungsi `periksaKode` tetap diekspor untuk kompatibilitas pengujian.
 */
const POLA = /^(BMF\d{8,9}|BMF-\d+|TKT-\d+)$/i;

export function periksaKode(nilai) {
    const kode = String(nilai || '').trim().toUpperCase();

    if (!kode) {
        return { ok: false, kode, pesan: 'Kode reservasi belum diisi.' };
    }

    if (!POLA.test(kode)) {
        return {
            ok: false,
            kode,
            pesan: 'Format kode: BMF diikuti angka tanpa strip, contoh BMF48291736.',
        };
    }

    return {
        ok: true,
        kode,
        pesan: `Memeriksa status reservasi untuk kode ${kode}...`,
    };
}

export default function CekStatus() {
    const sectionRef = useRef(null);
    useCekStatusScene(sectionRef);
    const page = usePage();
    const demo = page?.props?.demo;
    const [kode, setKode] = useState(demo?.enabled ? (demo.cekKode || 'BMF-001') : '');
    const [email, setEmail] = useState(demo?.enabled ? (demo.cekEmail || 'budi.demo@balimesarifarm.test') : '');
    const [galatKode, setGalatKode] = useState(null);
    const [galatEmail, setGalatEmail] = useState(null);
    const [memuat, setMemuat] = useState(false);

    function kirim(e) {
        e.preventDefault();
        const cek = periksaKode(kode);
        const emailBersih = String(email || '').trim();
        let emailErr = null;

        if (!emailBersih) {
            emailErr = 'Email pemesan belum diisi.';
        } else if (!emailBersih.includes('@') || !emailBersih.includes('.')) {
            emailErr = 'Format email belum benar.';
        }

        setGalatKode(cek.ok ? null : cek.pesan);
        setGalatEmail(emailErr);

        if (!cek.ok || emailErr || memuat) return;

        router.post(
            '/cek',
            { kode: cek.kode, email: emailBersih },
            {
                onStart: () => setMemuat(true),
                onFinish: () => setMemuat(false),
            }
        );
    }

    return (
        <section ref={sectionRef} id="cek-status" data-8b-section="contact" className="cek-sec" aria-labelledby="cek-title">
            <figure className="cek__bg ct__room">
                <Photo
                    ratio="3/2"
                    src="/images/cek/latar-kebun.jpg"
                    label="Foto: Suasana Kebun"
                    alt="Panorama suasana hijau kebun Bali Mesari Farm bernuansa tenang sebagai latar belakang form cek status"
                    loading="lazy"
                    decoding="async"
                    className="cek__bg-ph"
                />
            </figure>

            <div className="cek__card ct__card">
                <header className="cek__top ct__top">
                    <p className="ui-section__eyebrow">Cek reservasi</p>
                    <h2 id="cek-title">Cek status <em>reservasi</em></h2>
                    <p className="ui-section__intro">
                        Masukkan kode reservasi dan email pemesan untuk melihat status pembayaran serta e-tiket secara langsung.
                    </p>
                </header>

                <div className="cek">
                    <form className="cek__form ct__form" onSubmit={kirim} noValidate>
                        <div className={galatKode ? 'ui-field ui-field--error' : 'ui-field'}>
                            <label className="ui-field__label" htmlFor="cek-kode">
                                Kode reservasi
                            </label>
                            <input
                                id="cek-kode"
                                name="kode"
                                className="cek__input cek__input--mono"
                                type="text"
                                value={kode}
                                onChange={(e) => {
                                    setKode(e.target.value);
                                    if (galatKode) setGalatKode(null);
                                }}
                                placeholder="BMF48291736"
                                autoComplete="off"
                                spellCheck="false"
                                autoCapitalize="characters"
                                aria-invalid={Boolean(galatKode) || undefined}
                                aria-describedby={galatKode ? 'cek-kode-error' : 'cek-kode-hint'}
                            />
                            {galatKode ? (
                                <p className="ui-field__error" id="cek-kode-error" role="alert">
                                    <Icon name="alert" size={16} />
                                    {galatKode}
                                </p>
                            ) : (
                                <p className="ui-field__hint" id="cek-kode-hint">
                                    Contoh: BMF48291736 (format kode lama tetap didukung).
                                </p>
                            )}
                        </div>

                        <div className={galatEmail ? 'ui-field ui-field--error' : 'ui-field'}>
                            <label className="ui-field__label" htmlFor="cek-email">
                                Email pemesan
                            </label>
                            <input
                                id="cek-email"
                                name="email"
                                className="cek__input"
                                type="email"
                                inputMode="email"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    if (galatEmail) setGalatEmail(null);
                                }}
                                placeholder="nama@email.com"
                                autoComplete="email"
                                aria-invalid={Boolean(galatEmail) || undefined}
                                aria-describedby={galatEmail ? 'cek-email-error' : undefined}
                            />
                            {galatEmail ? (
                                <p className="ui-field__error" id="cek-email-error" role="alert">
                                    <Icon name="alert" size={16} />
                                    {galatEmail}
                                </p>
                            ) : null}
                        </div>

                        <Button type="submit" variant="primary" className="cek__submit" disabled={memuat}>
                            {memuat ? 'Memeriksa...' : 'Cek status & e-tiket'}
                        </Button>
                    </form>

                    <div className="cek__info">
                        <h3 className="cek__sub">Ringkasan status</h3>
                        <dl className="cek__dl">
                            <div>
                                <dt>Menunggu</dt>
                                <dd>Menunggu penyelesaian pembayaran.</dd>
                            </div>
                            <div>
                                <dt>Lunas</dt>
                                <dd>Pembayaran diterima, e-tiket aktif.</dd>
                            </div>
                            <div>
                                <dt>Batal</dt>
                                <dd>Pesanan dibatalkan, kuota kembali.</dd>
                            </div>
                        </dl>
                    </div>
                </div>
            </div>
        </section>
    );
}
