import Section from './Section';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';
import { PAKET } from '../mock/paket';

/*
 * Bagian paket wisata (T6). Empat paket, bukan enam seperti template florist.
 * Isi kartu: foto (placeholder), nama paket, deskripsi, durasi, kuota, harga.
 * Harga dari data dummy = 0 → "Harga menyusul" (keputusan final: harga belum ada).
 * Durasi & kuota belum ada di proposal → [ISI], jangan dikarang.
 * Tautan "Detail" menuju #alur karena halaman detail paket belum ada (T12/T23).
 */
function rupiah(nilai) {
    if (!nilai) return null;

    return `Rp${nilai.toLocaleString('id-ID')}`;
}

export default function Paket() {
    return (
        <Section
            id="paket"
            eyebrow="Pilih kunjunganmu"
            title="Empat paket wisata kebun"
            intro="Setiap paket menyusuri bagian kebun yang berbeda. Harga dan durasi menyusul — semua paket saat ini berstatus aktif."
        >
            <ul className="paket">
                {PAKET.filter((p) => p.status_aktif).map((p) => {
                    const harga = rupiah(p.harga);

                    return (
                        <li className="paket__item" key={p.id_paket}>
                            <article className="ui-card paket__card">
                                <Photo ratio="3/4" label={p.foto} className="paket__ph" />
                                <div className="paket__body">
                                    <h3 className="paket__name">{p.nama_paket}</h3>
                                    <p className="paket__desc">{p.deskripsi}</p>
                                    <dl className="paket__meta">
                                        <div>
                                            <dt>Durasi</dt>
                                            <dd>{p.durasi || '[ISI]'}</dd>
                                        </div>
                                        <div>
                                            <dt>Kuota</dt>
                                            <dd>{p.kuota || '[ISI]'}</dd>
                                        </div>
                                    </dl>
                                    <p className="paket__price">{harga || 'Harga menyusul'}</p>
                                    <Button
                                        variant="secondary"
                                        href="#alur"
                                        className="paket__cta"
                                        aria-label={`Lihat alur reservasi paket ${p.nama_paket}`}
                                    >
                                        Detail <Icon name="arrow-right" size={16} />
                                    </Button>
                                </div>
                            </article>
                        </li>
                    );
                })}
            </ul>
        </Section>
    );
}
