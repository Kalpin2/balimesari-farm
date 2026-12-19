import { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';
import FormField from '../Components/FormField';
import Button from '../Components/Button';
import Icon from '../Components/Icon';
import PAKET from '../mock/paket';
import JADWAL from '../mock/jadwal';

/*
 * H15 + B02 — Wizard reservasi (halaman publik /reservasi).
 * Saat dijalankan lewat Laravel/Inertia, memakai props real (paketList, jadwalList,
 * prefill, submissionToken) & mengirim POST /reservasi.
 * Bila dirender langsung tanpa props pada uji SSR, fallback ke resources/js/mock/.
 */

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_CAL = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const LANGKAH = [
    { n: 1, label: 'Paket' },
    { n: 2, label: 'Jadwal' },
    { n: 3, label: 'Data' },
    { n: 4, label: 'Bayar' },
    { n: 5, label: 'E-tiket' },
];

const INTRO_LANGKAH = {
    1: 'Pilih paket yang ingin dikunjungi, lalu lanjut ke pemilihan jadwal.',
    2: 'Pilih tanggal kunjungan, lalu pilih sesi dan jumlah pengunjung.',
    3: 'Isi data pengunjung, lalu lanjut ke pembayaran Midtrans.',
    4: 'Selesaikan pembayaran instan melalui Midtrans Snap.',
    5: 'E-tiket terbit otomatis setelah pembayaran berhasil.',
};

function formatRupiah(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

function parseTanggal(tgl) {
    if (!tgl) return null;
    const bagian = String(tgl).slice(0, 10);
    const d = new Date(bagian + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
}

function formatJam(jam) {
    if (!jam) return '[ISI]';
    return String(jam).slice(0, 5).replace(':', '.');
}

function shiftMonthYm(ym, delta) {
    const [y, m] = String(ym).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function labelBulanYm(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    return `${BULAN[(m || 1) - 1] || ''} ${y || ''}`.trim();
}

export function labelSesi(jam) {
    if (!jam) return '[ISI]';
    const h = Number(String(jam).split(':')[0]);
    if (Number.isNaN(h)) return '[ISI]';
    if (h < 12) return 'Pagi';
    if (h <= 16) return 'Siang';
    return 'Sore';
}

export function tanggalPendek(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

export function tanggalPanjang(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function jamRapat(mulai, selesai) {
    if (!mulai || !selesai) return '[ISI]';
    return `${formatJam(mulai)}–${formatJam(selesai)}`;
}

export function jadwalPaket(idPaket, daftarJadwal = JADWAL, serverTimeWita = null) {
    const target = Number(idPaket);
    if (!target || !Array.isArray(daftarJadwal)) return [];
    const todayWita = serverTimeWita?.today || '';
    const nowTimeWita = serverTimeWita?.time || '';

    return daftarJadwal
        .filter((j) => {
            if (Number(j.id_paket) !== target) return false;
            if (!todayWita || !nowTimeWita) return true;
            const tgl = String(j.tanggal || '').slice(0, 10);
            if (tgl < todayWita) return false;
            if (tgl === todayWita) {
                const jam = String(j.jam_mulai || '');
                const jamFull = jam.length === 5 ? `${jam}:00` : jam;
                return jamFull > nowTimeWita;
            }
            return true;
        })
        .sort((a, b) => (
            String(a.tanggal).localeCompare(String(b.tanggal)) ||
            String(a.jam_mulai).localeCompare(String(b.jam_mulai))
        ));
}

export function teksSesi(j) {
    if (!j) return '[ISI]';
    return `${tanggalPanjang(j.tanggal)} · ${labelSesi(j.jam_mulai)} ${jamRapat(j.jam_mulai, j.jam_selesai)} · sisa ${j.sisa_kuota} dari ${j.kuota}`;
}

export function validasiJumlah(nilai, sisaKuota) {
    const teks = String(nilai ?? '').trim();
    const angka = Number(teks);
    const maks = Number(sisaKuota);

    if (!teks || !Number.isInteger(angka)) {
        return { ok: false, pesan: 'Jumlah pengunjung harus angka.' };
    }
    if (angka < 1 || angka > maks) {
        return { ok: false, pesan: `Jumlah pengunjung harus antara 1 dan ${maks}.` };
    }
    return { ok: true, pesan: null };
}

export function validasiData({ nama, hp, email, setuju }) {
    const galat = {};
    const namaBersih = String(nama || '').trim();
    const hpBersih = String(hp || '').replace(/[\s\-.()]+/g, '');
    const emailBersih = String(email || '').replace(/\s+/g, '');

    if (namaBersih.length < 2) {
        galat.nama = 'Nama lengkap minimal 2 karakter.';
    }
    if (!/^(?:\+[1-9]\d{9,14}|0[1-9]\d{8,13}|[1-9]\d{9,14})$/.test(hpBersih)) {
        galat.hp = 'Nomor HP 10–15 digit, contoh 081200000000.';
    }
    const posisiAt = emailBersih.indexOf('@');
    if (
        !emailBersih ||
        posisiAt < 1 ||
        emailBersih.indexOf('.', posisiAt + 2) === -1 ||
        emailBersih.endsWith('.')
    ) {
        galat.email = 'Format email belum benar.';
    }
    if (setuju !== true) {
        galat.setuju = 'Centang persetujuan sebelum melanjutkan.';
    }

    return { ok: Object.keys(galat).length === 0, galat };
}

export function ringkasPesanan({ paket, jadwal, jumlah, isLive = false }) {
    const n = Number(jumlah);
    const jumlahTampil = Number.isInteger(n) && n > 0 ? n : 0;
    const hargaSatuan = Number(paket?.harga || 0);
    const adaHarga = Boolean(paket) && !Number.isNaN(hargaSatuan) && hargaSatuan > 0;

    if (adaHarga) {
        const totalAngka = hargaSatuan * jumlahTampil;
        const totalLabel = jumlahTampil > 0 ? formatRupiah(totalAngka) : formatRupiah(hargaSatuan);

        return {
            namaPaket: paket.nama_paket,
            jadwalTeks: jadwal
                ? `${tanggalPanjang(jadwal.tanggal)} · sesi ${labelSesi(jadwal.jam_mulai).toLowerCase()}`
                : 'Jadwal belum dipilih',
            baris: [
                {
                    label: `${jumlahTampil} orang × ${formatRupiah(hargaSatuan)}`,
                    nilai: jumlahTampil > 0 ? totalLabel : '—',
                },
                ...(isLive
                    ? [
                        { label: 'Tiket masuk kebun', nilai: 'Termasuk paket' },
                        { label: 'Biaya layanan', nilai: 'Rp0' },
                    ]
                    : []),
            ],
            total: jumlahTampil > 0 ? totalLabel : '—',
        };
    }

    return {
        namaPaket: paket ? paket.nama_paket : 'Paket belum dipilih',
        jadwalTeks: jadwal
            ? `${tanggalPanjang(jadwal.tanggal)} · sesi ${labelSesi(jadwal.jam_mulai).toLowerCase()}`
            : 'Jadwal belum dipilih',
        baris: isLive
            ? [
                { label: `${jumlahTampil} orang × harga paket`, nilai: 'Pilih paket dahulu' },
                { label: 'Tiket masuk kebun', nilai: 'Termasuk paket' },
                { label: 'Biaya layanan', nilai: 'Rp0' },
            ]
            : [
                { label: `${jumlahTampil} orang × harga paket`, nilai: 'Harga menyusul' },
                { label: 'Tiket masuk kebun', nilai: '[ISI]' },
                { label: 'Biaya layanan', nilai: '[ISI]' },
            ],
        total: isLive ? 'Pilih paket dahulu' : 'Harga menyusul',
    };
}

export function Ringkasan({ paket, jadwal, jumlah, dataSiap, isLive = false, bmf = null }) {
    const ringkas = ringkasPesanan({ paket, jadwal, jumlah, isLive });
    const kebijakanTeks = bmf?.kebijakan_batal
        || (isLive
            ? 'Kebijakan pembatalan dan penjadwalan ulang mengikuti ketentuan pengelola.'
            : '[ISI] Kebijakan pembatalan dan penjadwalan ulang belum ditetapkan pengelola.');
    const waTeks = bmf?.whatsapp ? ` Hubungi pengelola lewat WhatsApp ${bmf.whatsapp}.` : (isLive ? '' : ' Hubungi pengelola lewat WhatsApp [ISI nomor].');

    return (
        <aside className="rsv__ringkas" aria-labelledby="rsv-ringkas-judul">
            <h2 id="rsv-ringkas-judul" className="rsv__label">Ringkasan pesanan</h2>
            <p className="rsv__ringkas-paket">{ringkas.namaPaket}</p>
            <p className="rsv__ringkas-jadwal">{ringkas.jadwalTeks}</p>

            <hr className="rsv__divider" />

            <dl className="rsv__rincian">
                {ringkas.baris.map((b) => (
                    <div className="rsv__rincian-row" key={b.label}>
                        <dt>{b.label}</dt>
                        <dd>{b.nilai}</dd>
                    </div>
                ))}
                <div className="rsv__rincian-row rsv__rincian-total">
                    <dt>Total bayar</dt>
                    <dd>{ringkas.total}</dd>
                </div>
            </dl>

            <div className="rsv__tahan">
                <h3 className="rsv__kotak-judul">
                    {isLive ? 'Kuota dikunci saat lanjut ke pembayaran' : 'Belum ada kursi yang ditahan'}
                </h3>
                <p className="rsv__kotak-teks">
                    {isLive
                        ? 'Pastikan jumlah pengunjung dan jadwal sudah sesuai. Setelah dikirim, kode pemesanan terbit dan sisa kuota sesi langsung diperbarui.'
                        : 'Prototipe ini tidak menyimpan data, jadi tidak ada batas waktu pembayaran. Nomor pesanan terbit setelah backend aktif.'}
                </p>
            </div>

            <div className="rsv__kebijakan">
                <h3 className="rsv__kotak-judul">Kebijakan singkat</h3>
                <p className="rsv__kotak-teks">
                    {kebijakanTeks}{waTeks}
                </p>
            </div>

            {dataSiap ? (
                <p className="rsv__siap">
                    {isLive
                        ? 'Data pengunjung lengkap dan siap dikirim ke server.'
                        : 'Data siap dikirim — pengiriman ke server belum aktif di prototipe.'}
                </p>
            ) : null}
        </aside>
    );
}

export function LangkahBayar({ ringkas, onKembali }) {
    return (
        <div className="rsv__card bmf-step-in">
            <h2 id="rsv-form-judul" className="rsv__label">Pembayaran</h2>
            <p className="rsv__pesan">
                Pembayaran QRIS lewat Midtrans belum terhubung. Di prototipe ini tidak ada transaksi, tidak ada nomor virtual account, dan tidak ada kode QR yang bisa dipindai.
            </p>

            <dl className="rsv__rincian">
                {ringkas.baris.map((b) => (
                    <div className="rsv__rincian-row" key={b.label}>
                        <dt>{b.label}</dt>
                        <dd>{b.nilai}</dd>
                    </div>
                ))}
                <div className="rsv__rincian-row rsv__rincian-total">
                    <dt>Total bayar</dt>
                    <dd>{ringkas.total}</dd>
                </div>
            </dl>

            <div className="rsv__aksi">
                <Button variant="primary" href="/cek">
                    Cek status reservasi
                </Button>
                <Button variant="secondary" onClick={onKembali}>
                    Kembali ke data pengunjung
                </Button>
            </div>
        </div>
    );
}

export function LangkahEtiket({ onAwal }) {
    return (
        <div className="rsv__card bmf-step-in">
            <h2 id="rsv-form-judul" className="rsv__label">E-tiket</h2>
            <p className="rsv__pesan">
                E-tiket terbit setelah admin memverifikasi pembayaran. Nomor tiket dan kode QR akan muncul di halaman status.
            </p>

            <div className="rsv__aksi">
                <Button variant="primary" href="/cek">
                    Buka halaman status
                </Button>
                <Button variant="secondary" onClick={onAwal}>
                    Kembali ke awal
                </Button>
            </div>
        </div>
    );
}

export default function Reservasi({
    langkahAwal = 1,
    paketList,
    jadwalList,
    prefill,
    serverTimeWita = null,
    submissionToken = '',
}) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const bmf = page?.props?.bmf || null;
    const demo = page?.props?.demo;
    const isLive = Array.isArray(paketList) && Array.isArray(jadwalList);
    const sumberPaket = isLive ? paketList : PAKET;
    const sumberJadwal = isLive ? jadwalList : JADWAL;

    const initialLangkah = isLive
        ? (prefill?.id_jadwal ? 3 : (prefill?.id_paket ? 2 : langkahAwal))
        : langkahAwal;

    const demoPaketId = demo?.enabled ? (sumberPaket[0]?.id_paket ?? null) : null;
    const initPaket = isLive ? (prefill?.id_paket ?? demoPaketId) : null;
    const demoJadwalId = demo?.enabled && initPaket
        ? (jadwalPaket(initPaket, sumberJadwal, isLive ? serverTimeWita : null).find((j) => Number(j.sisa_kuota) > 0)?.id_jadwal ?? null)
        : null;
    const initJadwal = isLive ? (prefill?.id_jadwal ?? demoJadwalId) : null;

    // Urutan state: langkah aktif + paket + jadwal + jumlah + data pengunjung + setuju.
    const [langkah, setLangkah] = useState(initialLangkah);
    const stepsWrapRef = useRef(null);

    useEffect(() => {
        const wrap = stepsWrapRef.current;
        if (!wrap) return;
        const activeEl = wrap.querySelector('[aria-current="step"]');
        if (!activeEl || typeof activeEl.scrollIntoView !== 'function') return;
        const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        activeEl.scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
        });
    }, [langkah]);
    const [idPaket, setIdPaket] = useState(initPaket);
    const [idJadwal, setIdJadwal] = useState(initJadwal);
    const [tanggalPilihan, setTanggalPilihan] = useState(() => {
        if (initJadwal) {
            const j = sumberJadwal.find((x) => Number(x.id_jadwal) === Number(initJadwal));
            if (j) return String(j.tanggal).slice(0, 10);
        }
        return '';
    });
    const [bulanKalender, setBulanKalender] = useState('');
    const [jumlah, setJumlah] = useState(
        isLive && prefill?.jumlah
            ? String(prefill.jumlah)
            : (demo?.enabled ? (demo.reservasi?.jumlah || '2') : '1')
    );
    const [nama, setNama] = useState(demo?.enabled ? (demo.reservasi?.nama || 'I Made Demo') : '');
    const [hp, setHp] = useState(demo?.enabled ? (demo.reservasi?.hp || '081234567890') : '');
    const [email, setEmail] = useState(demo?.enabled ? (demo.reservasi?.email || 'made.demo@balimesarifarm.test') : '');
    const [catatan, setCatatan] = useState(demo?.enabled ? (demo.reservasi?.catatan || '') : '');
    const [setuju, setSetuju] = useState(Boolean(demo?.enabled));
    const [sentuh, setSentuh] = useState({});
    const [catatanJumlah, setCatatanJumlah] = useState('');
    const [pesanKuotaLokal, setPesanKuotaLokal] = useState('');
    const [pesanHargaLokal, setPesanHargaLokal] = useState('');
    const [sedangKirim, setSedangKirim] = useState(false);

    const paketAktif = sumberPaket.find((p) => Number(p.id_paket) === Number(idPaket)) || null;
    const daftarJadwal = idPaket ? jadwalPaket(idPaket, sumberJadwal, isLive ? serverTimeWita : null) : [];

    // Kelompokkan jadwal berdasarkan tanggal (urut naik) untuk Kalender Bulanan.
    const daftarTanggal = [];
    const petaTanggal = new Map();
    for (const j of daftarJadwal) {
        const key = String(j.tanggal).slice(0, 10);
        if (!petaTanggal.has(key)) {
            const item = {
                tanggal: key,
                sesi: [],
                adaKuota: false,
                totalKuota: 0,
                totalSisa: 0,
            };
            petaTanggal.set(key, item);
            daftarTanggal.push(item);
        }
        const entry = petaTanggal.get(key);
        entry.sesi.push(j);
        entry.totalKuota += Number(j.kuota || 0);
        entry.totalSisa += Number(j.sisa_kuota || 0);
        if (Number(j.sisa_kuota) > 0) {
            entry.adaKuota = true;
        }
    }

    const tanggalDefault = (daftarTanggal.find((t) => t.adaKuota) || daftarTanggal[0])?.tanggal || '';
    const tanggalAktif = tanggalPilihan && petaTanggal.has(tanggalPilihan)
        ? tanggalPilihan
        : tanggalDefault;
    const sesiTanggalAktif = tanggalAktif ? (petaTanggal.get(tanggalAktif)?.sesi || []) : [];

    const nowDate = new Date();
    const fallbackTodayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
    const todayIso = (isLive && serverTimeWita?.today) ? serverTimeWita.today : fallbackTodayIso;
    const bulanDefault = (tanggalAktif || todayIso).slice(0, 7);
    const bulanAktif = bulanKalender || bulanDefault;
    const [calYear, calMonth] = bulanAktif.split('-').map(Number);
    const calDaysCount = new Date(calYear, calMonth, 0).getDate();
    const calLeadingBlanks = (new Date(calYear, calMonth - 1, 1).getDay() + 6) % 7;

    const jadwalAktif = daftarJadwal.find((j) => Number(j.id_jadwal) === Number(idJadwal)) || null;
    const hasilJumlah = jadwalAktif
        ? validasiJumlah(jumlah, jadwalAktif.sisa_kuota)
        : { ok: false, pesan: null };
    const hasilData = validasiData({ nama, hp, email, setuju });
    const ringkas = ringkasPesanan({ paket: paketAktif, jadwal: jadwalAktif, jumlah, isLive });
    const todayYm = todayIso.slice(0, 7);
    const bisaBulanSebelumnya = bulanAktif > todayYm;

    function pilihPaket(idBaru) {
        const idNum = Number(idBaru) || null;
        setIdPaket(idNum);
        const jadwalBaru = idNum ? jadwalPaket(idNum, sumberJadwal, isLive ? serverTimeWita : null) : [];
        const firstAvail = jadwalBaru.find((j) => Number(j.sisa_kuota) > 0) || null;
        const tglBaru = firstAvail
            ? String(firstAvail.tanggal).slice(0, 10)
            : (jadwalBaru[0] ? String(jadwalBaru[0].tanggal).slice(0, 10) : '');
        setTanggalPilihan(tglBaru);
        setBulanKalender(tglBaru ? tglBaru.slice(0, 7) : '');
        setIdJadwal(firstAvail ? firstAvail.id_jadwal : null);
        setJumlah(demo?.enabled ? (demo.reservasi?.jumlah || '2') : '1');
    }

    function sesuaikanJumlahKeSesi(sesiBaru) {
        if (!sesiBaru) {
            setCatatanJumlah('');
            return;
        }
        const sisa = Number(sesiBaru.sisa_kuota || 0);
        const curr = Number(jumlah);
        if (sisa > 0 && Number.isInteger(curr) && curr > sisa) {
            setJumlah(String(sisa));
            setCatatanJumlah(`Jumlah disesuaikan ke sisa kuota ${sisa} orang.`);
        } else if (!Number.isInteger(curr) || curr < 1) {
            setJumlah('1');
            setCatatanJumlah('');
        } else {
            setCatatanJumlah('');
        }
    }

    function pilihTanggal(tgl) {
        setTanggalPilihan(tgl);
        setBulanKalender(tgl.slice(0, 7));
        const sesiHari = petaTanggal.get(tgl)?.sesi || [];
        const firstAvail = sesiHari.find((j) => Number(j.sisa_kuota) > 0) || null;
        setIdJadwal(firstAvail ? firstAvail.id_jadwal : null);
        sesuaikanJumlahKeSesi(firstAvail);
    }

    function pilihJadwal(idBaru) {
        const idNum = Number(idBaru) || null;
        setIdJadwal(idNum);
        const sesiBaru = daftarJadwal.find((j) => Number(j.id_jadwal) === idNum) || null;
        sesuaikanJumlahKeSesi(sesiBaru);
    }

    function ubahJumlahStepper(delta) {
        if (!jadwalAktif) return;
        const maks = Math.max(1, Number(jadwalAktif.sisa_kuota || 1));
        const curr = Number(jumlah);
        const dasar = Number.isInteger(curr) && curr >= 1 ? curr : 1;
        const berikut = Math.min(maks, Math.max(1, dasar + delta));
        setJumlah(String(berikut));
        setCatatanJumlah('');
    }

    function tandaiSentuh(kunci) {
        setSentuh((prev) => (prev[kunci] ? prev : { ...prev, [kunci]: true }));
    }

    function kirimReservasi() {
        if (!jadwalAktif || !hasilJumlah.ok) {
            tandaiSentuh('jumlah');
            setLangkah(2);
            return;
        }

        if (!hasilData.ok) {
            setSentuh({ nama: true, hp: true, email: true, setuju: true });
            const urutan = [
                ['nama', 'rsv-nama'],
                ['hp', 'rsv-hp'],
                ['email', 'rsv-email'],
                ['setuju', 'rsv-setuju'],
            ];
            for (const [kunci, elId] of urutan) {
                if (hasilData.galat[kunci] && typeof document !== 'undefined') {
                    const el = document.getElementById(elId);
                    if (el) {
                        el.focus({ preventScroll: true });
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                    break;
                }
            }
            return;
        }

        if (!isLive) {
            setLangkah(4);
            return;
        }

        if (sedangKirim) return;
        setPesanKuotaLokal('');
        setPesanHargaLokal('');

        const expectedTotal = paketAktif && Number(jumlah) > 0
            ? Math.round(Number(paketAktif.harga) * Number(jumlah) * 100) / 100
            : undefined;

        router.post(
            '/reservasi',
            {
                id_jadwal: jadwalAktif.id_jadwal,
                jumlah_pengunjung: Number(jumlah),
                nama,
                no_hp: hp,
                email,
                catatan,
                setuju,
                idempotency_key: submissionToken,
                expected_total: expectedTotal,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSedangKirim(true),
                onError: (errs) => {
                    if (errs?.id_jadwal || errs?.jumlah_pengunjung) {
                        setPesanKuotaLokal(errs.id_jadwal || errs.jumlah_pengunjung);
                    }
                    if (errs?.harga) {
                        setPesanHargaLokal(errs.harga);
                    }
                    if (errs?.id_jadwal || errs?.jumlah_pengunjung || errs?.harga) {
                        router.reload({
                            only: ['paketList', 'jadwalList', 'serverTimeWita'],
                            preserveState: true,
                            preserveScroll: true,
                        });
                    }
                },
                onFinish: () => setSedangKirim(false),
            },
        );
    }

    const teksSesiRincian = jadwalAktif
        ? `${labelSesi(jadwalAktif.jam_mulai)} · ${formatJam(jadwalAktif.jam_mulai)}`
        : 'Jadwal belum dipilih';

    const pesanServerKuota = serverErrors.id_jadwal || serverErrors.jumlah_pengunjung || pesanKuotaLokal;
    const pesanServerHarga = serverErrors.harga || pesanHargaLokal;

    return (
        <>
            <SeoHead title="Reservasi Kunjungan — Bali Mesari Farm" />
            <Navigation />
            <main id="main" className="rsv">
                <div className="rsv__inner">
                    <header className="rsv__head">
                        <div className="rsv__head-kiri">
                            <p className="rsv__eyebrow">Reservasi · Langkah {langkah} dari 5</p>
                            <h1 className="rsv__judul">Pesan <em>kunjungan</em> Anda</h1>
                        </div>
                        <p className="rsv__intro">{INTRO_LANGKAH[langkah] || INTRO_LANGKAH[1]}</p>
                    </header>

                    <div
                        className="rsv__progress"
                        role="progressbar"
                        aria-valuemin={1}
                        aria-valuemax={5}
                        aria-valuenow={langkah}
                        aria-label={`Progres reservasi langkah ${langkah} dari 5`}
                    >
                        <span
                            className="rsv__progress-fill"
                            style={{ transform: `scaleX(${Math.min(1, Math.max(0.2, langkah / 5))})` }}
                        />
                    </div>

                    <div
                        ref={stepsWrapRef}
                        className="rsv__steps-wrap"
                        role="region"
                        aria-label="Langkah reservasi"
                        tabIndex={0}
                    >
                        <ol className="rsv__steps">
                            {LANGKAH.map((s) => {
                                const aktif = s.n === langkah;
                                const lewat = s.n < langkah;
                                const nomor = String(s.n).padStart(2, '0');

                                return (
                                    <li
                                        key={s.n}
                                        className="rsv__step"
                                        aria-current={aktif ? 'step' : undefined}
                                    >
                                        {aktif ? (
                                            <span className="rsv__step-box rsv__step-box--aktif">
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </span>
                                        ) : lewat ? (
                                            <button
                                                type="button"
                                                className="rsv__step-box rsv__step-box--lewat"
                                                onClick={() => setLangkah(s.n)}
                                            >
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="rsv__step-box rsv__step-box--belum"
                                                disabled
                                                aria-disabled="true"
                                            >
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </button>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    </div>

                    <div className="rsv__grid">
                        <section className="rsv__form" aria-labelledby="rsv-form-judul">
                            {langkah === 1 ? (
                                <div className="rsv__card bmf-step-in" key="step-1">
                                    <h2 id="rsv-form-judul" className="rsv__label">Pilih paket</h2>
                                    <fieldset className="rsv__pilih">
                                        <legend className="sr-only">Pilih paket wisata</legend>
                                        {sumberPaket.length === 0 ? (
                                            <div className="ui-empty" role="status">
                                                <span className="ui-empty__icon" aria-hidden="true">
                                                    <Icon name="calendar" size={18} />
                                                </span>
                                                <p className="ui-empty__text">
                                                    Belum ada paket wisata yang aktif saat ini. Silakan hubungi pengelola atau coba kembali nanti.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="rsv__paket-grid">
                                                {sumberPaket.map((p) => {
                                                    const terpilih = Number(idPaket) === Number(p.id_paket);
                                                    return (
                                                        <label
                                                            key={p.id_paket}
                                                            className={`rsv__paket-kartu${terpilih ? ' rsv__paket-kartu--on' : ''}`}
                                                        >
                                                            <input
                                                                type="radio"
                                                                name="rsv-paket"
                                                                value={p.id_paket}
                                                                checked={terpilih}
                                                                onChange={() => pilihPaket(p.id_paket)}
                                                                className="sr-only"
                                                            />
                                                            <span className="rsv__paket-head">
                                                                <span className="rsv__paket-nama">{p.nama_paket}</span>
                                                                {terpilih ? (
                                                                    <span className="rsv__sel-check" aria-hidden="true">
                                                                        <Icon name="check" size={13} />
                                                                    </span>
                                                                ) : (
                                                                    <span className="rsv__sel-ring" aria-hidden="true" />
                                                                )}
                                                            </span>
                                                            <span className="rsv__paket-desc">{p.deskripsi}</span>
                                                            <span className="rsv__paket-harga">{formatRupiah(p.harga)}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </fieldset>

                                    <div className="rsv__aksi">
                                        <Button
                                            variant="primary"
                                            disabled={!paketAktif}
                                            onClick={() => setLangkah(2)}
                                        >
                                            Lanjut ke jadwal
                                        </Button>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 2 ? (
                                <div className="rsv__card bmf-step-in" key="step-2">
                                    <h2 id="rsv-form-judul" className="rsv__label">Pilih jadwal</h2>

                                    <FormField
                                        id="rsv-paket-select"
                                        name="paket"
                                        as="select"
                                        label="Paket wisata"
                                        value={idPaket ?? ''}
                                        onChange={(e) => pilihPaket(e.target.value)}
                                    >
                                        <option value="">Pilih paket wisata</option>
                                        {sumberPaket.map((p) => (
                                            <option key={p.id_paket} value={p.id_paket}>
                                                {p.nama_paket}
                                            </option>
                                        ))}
                                    </FormField>

                                    {daftarJadwal.length === 0 ? (
                                        <p className="rsv__pesan">
                                            {idPaket
                                                ? 'Belum ada sesi jadwal mendatang untuk paket ini.'
                                                : 'Pilih paket wisata untuk melihat daftar sesi.'}
                                        </p>
                                    ) : (
                                        <>
                                            <fieldset className="rsv__sesi-fieldset">
                                                <legend className="rsv__sub">1. Pilih tanggal kunjungan</legend>
                                                <div className="rsv__cal" role="group" aria-label="Kalender tanggal kunjungan">
                                                    <div className="rsv__cal-bar">
                                                        <button
                                                            type="button"
                                                            className="rsv__cal-nav"
                                                            aria-label="Bulan sebelumnya"
                                                            disabled={!bisaBulanSebelumnya}
                                                            onClick={() => {
                                                                if (bisaBulanSebelumnya) {
                                                                    setBulanKalender(shiftMonthYm(bulanAktif, -1));
                                                                }
                                                            }}
                                                        >
                                                            ‹
                                                        </button>
                                                        <span className="rsv__cal-month">{labelBulanYm(bulanAktif)}</span>
                                                        <button
                                                            type="button"
                                                            className="rsv__cal-nav"
                                                            aria-label="Bulan berikutnya"
                                                            onClick={() => setBulanKalender(shiftMonthYm(bulanAktif, 1))}
                                                        >
                                                            ›
                                                        </button>
                                                    </div>

                                                    <div className="rsv__cal-weekdays" aria-hidden="true">
                                                        {HARI_CAL.map((h) => (
                                                            <span key={h} className="rsv__cal-wd">{h}</span>
                                                        ))}
                                                    </div>

                                                    <div key={bulanAktif} className="rsv__cal-grid bmf-cross-lift">
                                                        {Array.from({ length: calLeadingBlanks }, (_, idx) => (
                                                            <span key={`blank-${idx}`} className="rsv__cal-blank" aria-hidden="true" />
                                                        ))}

                                                        {Array.from({ length: calDaysCount }, (_, idx) => {
                                                            const dayNum = idx + 1;
                                                            const iso = `${bulanAktif}-${String(dayNum).padStart(2, '0')}`;
                                                            const info = petaTanggal.get(iso);
                                                            const isPast = iso < todayIso;
                                                            const hasSession = Boolean(info);
                                                            const isAvail = Boolean(info?.adaKuota) && !isPast;
                                                            const isFull = hasSession && !info.adaKuota;
                                                            const ratioUsed = info && info.totalKuota > 0
                                                                ? (info.totalKuota - info.totalSisa) / info.totalKuota
                                                                : 0;
                                                            const isAlmost = isAvail && ratioUsed >= 0.7;
                                                            const isSelected = iso === tanggalAktif;

                                                            return (
                                                                <button
                                                                    key={iso}
                                                                    type="button"
                                                                    disabled={!isAvail}
                                                                    aria-pressed={isSelected}
                                                                    aria-label={`${dayNum} ${labelBulanYm(bulanAktif)}${isAvail ? `, sisa ${info.totalSisa} kursi` : isFull ? ', penuh' : ', tidak tersedia'}`}
                                                                    className={`rsv__cal-day${isSelected ? ' rsv__cal-day--on' : ''}${isAvail ? ' rsv__cal-day--avail' : ''}${isAlmost ? ' rsv__cal-day--almost' : ''}${isFull ? ' rsv__cal-day--full' : ''}${isPast ? ' rsv__cal-day--past' : ''}`}
                                                                    onClick={() => pilihTanggal(iso)}
                                                                >
                                                                    <span className="rsv__cal-num">{dayNum}</span>
                                                                    <span
                                                                        className={`rsv__cal-dot${isAvail ? (isAlmost ? ' rsv__cal-dot--warn' : '') : isFull ? ' rsv__cal-dot--full' : ' rsv__cal-dot--off'}`}
                                                                        aria-hidden="true"
                                                                    />
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="rsv__cal-legend" aria-hidden="true">
                                                        <span><i className="rsv__cal-dot" /> Tersedia</span>
                                                        <span><i className="rsv__cal-dot rsv__cal-dot--warn" /> Hampir penuh</span>
                                                        <span><i className="rsv__cal-dot rsv__cal-dot--full" /> Penuh</span>
                                                    </div>
                                                </div>
                                            </fieldset>

                                            <fieldset className="rsv__sesi-fieldset">
                                                <legend className="rsv__sub">
                                                    2. Pilih sesi · {tanggalPanjang(tanggalAktif)}
                                                </legend>
                                                <div key={tanggalAktif || 'all'} className="rsv__sesi-grid bmf-cross-lift">
                                                    {sesiTanggalAktif.map((j) => {
                                                        const penuh = Number(j.sisa_kuota) === 0;
                                                        const terpilih = Number(idJadwal) === Number(j.id_jadwal);
                                                        return (
                                                            <label
                                                                key={j.id_jadwal}
                                                                className={`rsv__sesi-card${terpilih ? ' rsv__sesi-card--on' : ''}${penuh ? ' rsv__sesi-card--penuh' : ''}`}
                                                            >
                                                                <input
                                                                    type="radio"
                                                                    name="rsv-jadwal"
                                                                    value={j.id_jadwal}
                                                                    checked={terpilih}
                                                                    disabled={penuh}
                                                                    onChange={() => pilihJadwal(j.id_jadwal)}
                                                                    className="sr-only"
                                                                />
                                                                <span className="rsv__sesi-card-top">
                                                                    <span className="rsv__sesi-card-nama">
                                                                        {labelSesi(j.jam_mulai)}
                                                                    </span>
                                                                    <span className="rsv__sesi-card-right">
                                                                        {penuh ? (
                                                                            <span className="rsv__sesi-penuh">Penuh</span>
                                                                        ) : (
                                                                            <span className="rsv__sesi-sisa">
                                                                                Sisa {j.sisa_kuota}/{j.kuota}
                                                                            </span>
                                                                        )}
                                                                        {terpilih ? (
                                                                            <span className="rsv__sel-check rsv__sel-check--sm" aria-hidden="true">
                                                                                <Icon name="check" size={11} />
                                                                            </span>
                                                                        ) : null}
                                                                    </span>
                                                                </span>
                                                                <span className="rsv__sesi-card-jam">
                                                                    {jamRapat(j.jam_mulai, j.jam_selesai)} WITA
                                                                </span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </fieldset>
                                        </>
                                    )}

                                    <div className={`ui-field${(jadwalAktif && sentuh.jumlah && !hasilJumlah.ok) || serverErrors.jumlah_pengunjung ? ' ui-field--error' : ''}`}>
                                        <label className="ui-field__label" htmlFor="rsv-jumlah">
                                            Jumlah pengunjung
                                        </label>
                                        <div className="rsv__stepper">
                                            <button
                                                type="button"
                                                className="rsv__step-btn"
                                                aria-label="Kurangi jumlah pengunjung"
                                                disabled={!jadwalAktif || (Number(jumlah) || 1) <= 1}
                                                onClick={() => ubahJumlahStepper(-1)}
                                            >
                                                −
                                            </button>
                                            <input
                                                id="rsv-jumlah"
                                                name="jumlah"
                                                type="number"
                                                inputMode="numeric"
                                                min={1}
                                                max={jadwalAktif ? jadwalAktif.sisa_kuota : 1}
                                                className="ui-field__control rsv__step-input"
                                                value={jumlah}
                                                disabled={!jadwalAktif}
                                                aria-invalid={(jadwalAktif && sentuh.jumlah && !hasilJumlah.ok) || Boolean(serverErrors.jumlah_pengunjung) || undefined}
                                                aria-describedby={
                                                    (jadwalAktif && sentuh.jumlah && !hasilJumlah.ok) || serverErrors.jumlah_pengunjung
                                                        ? 'rsv-jumlah-error'
                                                        : 'rsv-jumlah-hint'
                                                }
                                                onChange={(e) => {
                                                    setJumlah(e.target.value);
                                                    setCatatanJumlah('');
                                                }}
                                                onBlur={() => tandaiSentuh('jumlah')}
                                            />
                                            <button
                                                type="button"
                                                className="rsv__step-btn"
                                                aria-label="Tambah jumlah pengunjung"
                                                disabled={!jadwalAktif || (Number(jumlah) || 0) >= Number(jadwalAktif?.sisa_kuota || 1)}
                                                onClick={() => ubahJumlahStepper(1)}
                                            >
                                                +
                                            </button>
                                        </div>
                                        {catatanJumlah ? (
                                            <p className="ui-field__hint" role="status">
                                                {catatanJumlah}
                                            </p>
                                        ) : (
                                            <p className="ui-field__hint" id="rsv-jumlah-hint">
                                                {jadwalAktif
                                                    ? `Maksimal ${jadwalAktif.sisa_kuota} orang untuk sesi ini.`
                                                    : 'Pilih sesi terlebih dahulu.'}
                                            </p>
                                        )}
                                        {(jadwalAktif && sentuh.jumlah && !hasilJumlah.ok) || serverErrors.jumlah_pengunjung ? (
                                            <p className="ui-field__error" id="rsv-jumlah-error" role="alert">
                                                <Icon name="alert" size={16} />
                                                {(jadwalAktif && sentuh.jumlah && !hasilJumlah.ok ? hasilJumlah.pesan : undefined) ||
                                                    serverErrors.jumlah_pengunjung}
                                            </p>
                                        ) : null}
                                    </div>

                                    <div className="rsv__aksi">
                                        <div className="rsv__aksi-total" aria-live="polite">
                                            <span>Total ({Number(jumlah) > 0 ? Number(jumlah) : 0} org)</span>
                                            <strong>{ringkas.total}</strong>
                                        </div>
                                        <div className="rsv__aksi-btns">
                                            <Button variant="secondary" onClick={() => setLangkah(1)}>
                                                Kembali
                                            </Button>
                                            <Button
                                                variant="primary"
                                                disabled={!jadwalAktif}
                                                onClick={() => {
                                                    if (!hasilJumlah.ok) {
                                                        tandaiSentuh('jumlah');
                                                        document.getElementById('rsv-jumlah')?.focus();
                                                        return;
                                                    }
                                                    setLangkah(3);
                                                }}
                                            >
                                                Lanjut ke data pengunjung
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 3 ? (
                                <div className="rsv__card bmf-step-in" key="step-3">
                                    <h2 id="rsv-form-judul" className="rsv__label">Data pengunjung</h2>

                                    {pesanServerKuota ? (
                                        <div className="ui-flash ui-flash--error rsv__kuota-err" role="alert">
                                            <Icon name="alert" size={16} />
                                            <span>{pesanServerKuota}</span>
                                            <Button variant="secondary" size="sm" onClick={() => setLangkah(2)}>
                                                Pilih jadwal lain
                                            </Button>
                                        </div>
                                    ) : null}

                                    {pesanServerHarga ? (
                                        <div className="ui-flash ui-flash--error rsv__kuota-err" role="alert">
                                            <Icon name="alert" size={16} />
                                            <span>{pesanServerHarga}</span>
                                        </div>
                                    ) : null}

                                    <div className="rsv__fields">
                                        <FormField
                                            id="rsv-nama"
                                            name="nama"
                                            label="Nama lengkap"
                                            required
                                            autoComplete="name"
                                            placeholder="Nama Anda"
                                            value={nama}
                                            onChange={(e) => setNama(e.target.value)}
                                            onBlur={() => tandaiSentuh('nama')}
                                            error={(sentuh.nama ? hasilData.galat.nama : undefined) || serverErrors.nama}
                                        />

                                        <FormField
                                            id="rsv-hp"
                                            name="hp"
                                            type="tel"
                                            inputMode="tel"
                                            autoComplete="tel"
                                            label="Nomor HP / WhatsApp"
                                            required
                                            placeholder="0812 0000 0000"
                                            hint="Angka 10–15 digit, boleh diawali +62."
                                            value={hp}
                                            onChange={(e) => setHp(e.target.value)}
                                            onBlur={() => tandaiSentuh('hp')}
                                            error={(sentuh.hp ? hasilData.galat.hp : undefined) || serverErrors.no_hp}
                                        />

                                        <FormField
                                            id="rsv-email"
                                            name="email"
                                            type="email"
                                            inputMode="email"
                                            autoComplete="email"
                                            spellCheck={false}
                                            label="Email (untuk e-tiket)"
                                            required
                                            placeholder="nama@email.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            onBlur={() => tandaiSentuh('email')}
                                            error={(sentuh.email ? hasilData.galat.email : undefined) || serverErrors.email}
                                        />
                                    </div>

                                    <hr className="rsv__divider" />

                                    <div className="rsv__sub-head">
                                        <h3 className="rsv__sub">Rincian kunjungan</h3>
                                        <div className="rsv__ubah-bar">
                                            <button
                                                type="button"
                                                className="rsv__ubah"
                                                onClick={() => setLangkah(1)}
                                            >
                                                Ubah paket
                                            </button>
                                            <button
                                                type="button"
                                                className="rsv__ubah"
                                                onClick={() => setLangkah(2)}
                                            >
                                                Ubah jadwal
                                            </button>
                                        </div>
                                    </div>

                                    <dl className="rsv__ro-dl">
                                        <div>
                                            <dt>Paket wisata</dt>
                                            <dd>{paketAktif ? paketAktif.nama_paket : 'Paket belum dipilih'}</dd>
                                        </div>
                                        <div>
                                            <dt>Tanggal</dt>
                                            <dd>{jadwalAktif ? tanggalPendek(jadwalAktif.tanggal) : 'Belum dipilih'}</dd>
                                        </div>
                                        <div>
                                            <dt>Sesi</dt>
                                            <dd>{teksSesiRincian}</dd>
                                        </div>
                                        <div>
                                            <dt>Jumlah</dt>
                                            <dd>{`${Number(jumlah) || 0} orang`}</dd>
                                        </div>
                                    </dl>

                                    <div className="rsv__catatan-field">
                                        <FormField
                                            as="textarea"
                                            id="rsv-catatan"
                                            name="catatan"
                                            label="Catatan untuk pemandu (opsional)"
                                            placeholder="Contoh: dua anak usia 6 dan 9 tahun, butuh kursi roda untuk nenek."
                                            value={catatan}
                                            onChange={(e) => setCatatan(e.target.value)}
                                            error={serverErrors.catatan}
                                        />
                                    </div>

                                    <div className="rsv__setuju">
                                        <label className="rsv__cek-label" htmlFor="rsv-setuju">
                                            <input
                                                id="rsv-setuju"
                                                type="checkbox"
                                                checked={setuju}
                                                required
                                                onChange={(e) => {
                                                    setSetuju(e.target.checked);
                                                    tandaiSentuh('setuju');
                                                }}
                                            />
                                            <span>
                                                Saya setuju dengan{' '}
                                                {isLive ? (
                                                    <>
                                                        <a href="/syarat-ketentuan" target="_blank" rel="noreferrer" className="rsv__legal-link">
                                                            syarat kunjungan &amp; pembatalan
                                                        </a>{' '}
                                                        serta{' '}
                                                        <a href="/kebijakan-privasi" target="_blank" rel="noreferrer" className="rsv__legal-link">
                                                            kebijakan privasi
                                                        </a>
                                                    </>
                                                ) : (
                                                    'syarat kunjungan & kebijakan pembatalan'
                                                )}
                                                , termasuk penggunaan email/WhatsApp untuk status reservasi dan e-tiket.
                                            </span>
                                        </label>
                                        {(sentuh.setuju && hasilData.galat.setuju) || serverErrors.setuju ? (
                                            <p className="ui-field__error" role="alert">
                                                {(sentuh.setuju && hasilData.galat.setuju) || serverErrors.setuju}
                                            </p>
                                        ) : null}
                                    </div>

                                    <div className="rsv__aksi">
                                        <div className="rsv__aksi-total" aria-live="polite">
                                            <span>Total ({Number(jumlah) > 0 ? Number(jumlah) : 0} org)</span>
                                            <strong>{ringkas.total}</strong>
                                        </div>
                                        <div className="rsv__aksi-btns">
                                            <Button variant="secondary" onClick={() => setLangkah(2)}>
                                                Kembali
                                            </Button>
                                            <Button
                                                variant="primary"
                                                disabled={sedangKirim}
                                                onClick={kirimReservasi}
                                            >
                                                {sedangKirim ? 'Menyimpan...' : 'Lanjut ke pembayaran'}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 4 ? (
                                <LangkahBayar
                                    ringkas={ringkas}
                                    onKembali={() => setLangkah(3)}
                                />
                            ) : null}

                            {langkah === 5 ? (
                                <LangkahEtiket onAwal={() => setLangkah(1)} />
                            ) : null}
                        </section>

                        <Ringkasan
                            paket={paketAktif}
                            jadwal={jadwalAktif}
                            jumlah={jumlah}
                            dataSiap={langkah >= 3 && hasilData.ok}
                            isLive={isLive}
                            bmf={bmf}
                        />
                    </div>

                    {!isLive ? (
                        <p className="rsv__catatan">
                            [CONTOH] Halaman ini memakai data dummy di resources/js/mock/ — belum terhubung ke basis data dan tidak mengirim pesanan.
                        </p>
                    ) : null}
                </div>
            </main>
            <Footer />
        </>
    );
}
