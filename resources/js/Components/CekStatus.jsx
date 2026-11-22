import { useState } from 'react';
import Section from './Section';
import Icon from './Icon';
import Button from './Button';

/*
 * Bagian "Cek status reservasi" (T9). Diadaptasi dari section `contact`
 * template (kartu form + daftar keterangan), isinya diganti form kode.
 *
 * JUJUR SOAL KEMAMPUAN: form ini belum bisa mencari apa pun. Pencarian butuh
 * backend + data reservasi (tahap 3). Jadi setelah kode diperiksa formatnya,
 * jawabannya menyatakan terus terang bahwa pencarian belum ada — bukan
 * menampilkan status karangan seperti "menunggu pembayaran".
 *
 * Format kode: `BMF-001` (docs/FLOW.md). Fungsi `periksaKode` dipisah supaya
 * bisa diuji tanpa browser.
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
        pesan: `Kode ${kode} formatnya benar, tetapi pencarian ke server belum ada di tahap ini. Data reservasi baru tersimpan setelah backend dibuat, jadi status kode ini belum bisa ditampilkan.`,
    };
}

export default function CekStatus() {
    const [kode, setKode] = useState('');
    const [hasil, setHasil] = useState(null);

    function kirim(e) {
        e.preventDefault();
        setHasil(periksaKode(kode));
    }

    const salah = hasil && !hasil.ok;

    return (
        <Section
            id="cek-status"
            eyebrow="Cek reservasi"
            title="Cek status reservasi"
            intro="Masukkan kode reservasi yang kamu terima setelah memesan. Kode ini yang dipakai untuk melihat status pembayaran dan e-tiket."
        >
            <div className="cek">
                <div className="ui-card cek__card">
                    <form className="cek__form" onSubmit={kirim} noValidate>
                        <div className={salah ? 'ui-field ui-field--error' : 'ui-field'}>
                            <label className="ui-field__label" htmlFor="cek-kode">
                                Kode reservasi
                            </label>
                            <input
                                id="cek-kode"
                                name="kode"
                                className="ui-field__control"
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
                                <p className="ui-field__error" id="cek-kode-error">
                                    <Icon name="alert" size={16} />
                                    {hasil.pesan}
                                </p>
                            ) : (
                                <p className="ui-field__hint" id="cek-kode-hint">
                                    Format: BMF diikuti 3 angka, contoh BMF-001.
                                </p>
                            )}
                        </div>

                        <Button type="submit" variant="primary">
                            Cek status
                        </Button>

                        {hasil && hasil.ok ? (
                            <p className="cek__status" role="status">
                                <Icon name="info" size={16} />
                                {hasil.pesan}
                            </p>
                        ) : null}
                    </form>
                </div>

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
                        Tiga status di atas mengikuti kolom `status` tabel `pemesanan`
                        (<code>menunggu</code>, <code>lunas</code>, <code>batal</code>) — bukan karangan tampilan.
                    </p>
                    <p className="cek__note">
                        Belum punya kode? Pesan dulu lewat alur reservasi <span className="cek__tag">[ISI]</span> —
                        halaman pemesanan baru dibuat di tahap 3, jadi sekarang belum ada kode yang bisa dicek.
                    </p>
                    <Button variant="secondary" href="/cek">
                        Buka halaman status
                    </Button>
                </div>
            </div>
        </Section>
    );
}