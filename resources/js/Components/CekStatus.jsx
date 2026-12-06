import { useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import useCekStatusScene from '../hooks/useCekStatusScene';
import Icon from './Icon';
import Button from './Button';
import Photo from './Photo';

/*
 * Bagian "Cek status reservasi" (T9 & T24):
 * - Foto kebun bernuansa tenang sebagai background full-bleed penuh (.cek__bg / .ct__room)
 *   dengan kartu form solid tajam 0px tanpa shadow mengambang tepat di tengah (.cek__card / .ct__card).
 * - Input border-bottom: 1px solid var(--border) -> :focus 1px solid var(--primary) tanpa glow/shadow.
 * - Tombol submit hover crisp fill-swap (180ms).
 * - Format kode: `BMF-001`. Fungsi `periksaKode` dipisah supaya bisa diuji tanpa browser.
 */
const POLA = /^BMF-\d{3}$/;

export function periksaKode(nilai) {
    const kode = String(nilai || '').trim().toUpperCase();

    if (!kode) {
        return { ok: false, kode, pesan: 'Kode reservasi belum diisi.' };
    }

    if (!POLA.test(kode)) {
        return {
            ok: false,
            kode,
            pesan: 'Format kode: BMF diikuti 3 angka, contoh BMF-001.',
        };
    }

    return {
        ok: true,
        kode,
        pesan: `Mengarahkan ke halaman pemeriksaan status untuk kode ${kode}...`,
    };
}

export default function CekStatus() {
    const sectionRef = useRef(null);
    useCekStatusScene(sectionRef);
    const page = usePage();
    const demo = page?.props?.demo;
    const [kode, setKode] = useState(demo?.enabled ? (demo.cekKode || 'BMF-001') : '');
    const [hasil, setHasil] = useState(null);

    function kirim(e) {
        e.preventDefault();
        const cek = periksaKode(kode);
        setHasil(cek);
        if (cek.ok) {
            router.visit(`/cek?kode=${encodeURIComponent(cek.kode)}`);
        }
    }

    const salah = hasil && !hasil.ok;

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
                    <h2 id="cek-title">Cek status reservasi</h2>
                    <p className="ui-section__intro">
                        Masukkan kode reservasi yang kamu terima setelah memesan. Kode ini dipakai untuk melihat status
                        pembayaran dan e-tiket.
                    </p>
                </header>

                <div className="cek">
                    <form className="cek__form ct__form" onSubmit={kirim} noValidate>
                        <div className={salah ? 'ui-field ui-field--error' : 'ui-field'}>
                            <label className="ui-field__label" htmlFor="cek-kode">
                                Kode reservasi
                            </label>
                            <input
                                id="cek-kode"
                                name="kode"
                                className="cek__input"
                                type="text"
                                value={kode}
                                onChange={(e) => setKode(e.target.value)}
                                placeholder="BMF-001"
                                autoComplete="off"
                                spellCheck="false"
                                autoCapitalize="characters"
                                aria-invalid={salah || undefined}
                                aria-describedby={salah ? 'cek-kode-error' : 'cek-kode-hint'}
                            />
                            {salah ? (
                                <p className="ui-field__error" id="cek-kode-error" role="alert">
                                    <Icon name="alert" size={16} />
                                    {hasil.pesan}
                                </p>
                            ) : (
                                <p className="ui-field__hint" id="cek-kode-hint">
                                    Format: BMF diikuti 3 angka, contoh BMF-001.
                                </p>
                            )}
                        </div>

                        <Button type="submit" variant="secondary" className="cek__submit">
                            Cek status
                        </Button>

                        {hasil && hasil.ok ? (
                            <p className="cek__status ct__done" role="status">
                                <Icon name="info" size={16} />
                                {hasil.pesan}
                            </p>
                        ) : null}
                    </form>

                    <div className="cek__info">
                        <h3 className="cek__sub">Arti status reservasi</h3>
                        <dl className="cek__dl">
                            <div>
                                <dt>Menunggu</dt>
                                <dd>Pesanan tercatat, pembayaran belum masuk.</dd>
                            </div>
                            <div>
                                <dt>Lunas</dt>
                                <dd>Pembayaran diterima, e-tiket terbit.</dd>
                            </div>
                            <div>
                                <dt>Batal</dt>
                                <dd>Pesanan dibatalkan, kuota dikembalikan.</dd>
                            </div>
                        </dl>
                        <p className="cek__note">
                            Tiga status di atas mengikuti kolom status tabel pemesanan (<code>menunggu</code>,{' '}
                            <code>lunas</code>, <code>batal</code>).
                        </p>
                        <p className="cek__note">
                            Verifikasi status pembayaran dan e-tiket lengkap memakai kode booking dan email pemesan di halaman cek status.
                        </p>
                        <div className="cek__info-act">
                            <Button variant="secondary" href="/cek">
                                Buka halaman status
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
