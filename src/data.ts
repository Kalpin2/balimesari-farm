// Model mengikuti skema basis data pada proposal (8 tabel).
// ponytail: localStorage dipakai sebagai pengganti MySQL untuk prototipe presentasi.
// Ganti ke API PHP saat backend siap — bentuk fungsinya sudah menyerupai repository.

export type StatusPemesanan = 'menunggu' | 'lunas' | 'batal'
export type StatusPembayaran = 'menunggu' | 'verified' | 'ditolak'
export type StatusTiket = 'aktif' | 'digunakan' | 'batal'

export type Admin = {
  id_admin: number
  nama: string
  username: string
  password: string
  role: 'admin' | 'superadmin'
}

export type Pengunjung = {
  id_pengunjung: number
  nama: string
  no_hp: string
  email: string
  instansi: string
}

export type PaketWisata = {
  id_paket: number
  nama_paket: string
  deskripsi: string
  harga: number
  aktif: boolean
  font: string
  aktivitas: string[]
  fasilitas: string[]
}

export type Jadwal = {
  id_jadwal: number
  id_paket: number
  tanggal: string
  jam_mulai: string
  jam_selesai: string
  kuota: number
}

export type Pemesanan = {
  id_pemesanan: number
  kode: string
  id_pengunjung: number
  id_jadwal: number
  tanggal_pemesanan: string
  jumlah_pengunjung: number
  total_biaya: number
  status: StatusPemesanan
}

export type Pembayaran = {
  id_pembayaran: number
  id_pemesanan: number
  metode: string
  jumlah_bayar: number
  waktu_bayar: string | null
  bukti_bayar: string | null
  status: StatusPembayaran
}

export type Tiket = {
  id_tiket: number
  id_pemesanan: number
  nomor_tiket: string
  kode_qr: string
  status: StatusTiket
}

export type Ulasan = {
  id_ulasan: number
  id_pemesanan: number
  nama: string
  rating: number
  isi: string
  waktu: string
}

export type LogNotifikasi = {
  id_log: number
  id_pemesanan: number | null
  id_admin: number | null
  jenis: string
  isi_pesan: string
  waktu: string
}

export type DB = {
  admin: Admin[]
  pengunjung: Pengunjung[]
  paket_wisata: PaketWisata[]
  jadwal: Jadwal[]
  pemesanan: Pemesanan[]
  pembayaran: Pembayaran[]
  tiket: Tiket[]
  ulasan: Ulasan[]
  log_notifikasi: LogNotifikasi[]
  seq: Record<string, number>
}

const KEY = 'bmf_db_v2'

export const SESI = [
  { mulai: '09:00', selesai: '10:00' },
  { mulai: '11:00', selesai: '12:00' },
  { mulai: '13:00', selesai: '14:00' },
  { mulai: '15:00', selesai: '16:00' },
]

export const KUOTA_DEFAULT = 15

const PAKET_AWAL: Omit<PaketWisata, 'id_paket'>[] = [
  {
    nama_paket: 'Kebun Anggur',
    deskripsi:
      'Tur kebun anggur impor seluas 13 are dengan sekitar 30 varietas dan 150 pohon, dipandu pengelola.',
    harga: 25000,
    aktif: true,
    font: 'font-playfair',
    aktivitas: [
      'Tur kebun bersama pemandu',
      'Pengenalan varietas anggur impor',
      'Edukasi budidaya dan perawatan pohon',
      'Petik anggur sesuai musim (ditimbang terpisah)',
    ],
    fasilitas: ['Pemandu lokal', 'Area foto', 'Air minum', 'Parkir'],
  },
  {
    nama_paket: 'Kebun Sayur',
    deskripsi:
      'Belajar menanam dan memanen sayur harian langsung dari bedeng kebun Bali Mesari Farm.',
    harga: 15000,
    aktif: true,
    font: 'font-montserrat',
    aktivitas: ['Tur bedeng sayur', 'Praktik panen sayur', 'Penjelasan pola tanam'],
    fasilitas: ['Pemandu lokal', 'Peralatan panen', 'Air minum', 'Parkir'],
  },
  {
    nama_paket: 'Budi Daya Lele',
    deskripsi:
      'Mengenal kolam lele dan proses pembesaran ikan, cocok untuk pengunjung anak-anak.',
    harga: 15000,
    aktif: true,
    font: 'font-oswald',
    aktivitas: ['Tur kolam lele', 'Pemberian pakan bersama', 'Edukasi kualitas air'],
    fasilitas: ['Pemandu lokal', 'Pakan ikan', 'Air minum', 'Parkir'],
  },
  {
    nama_paket: 'Peternakan Kambing',
    deskripsi:
      'Berinteraksi langsung dengan kambing ternak, memberi pakan, dan mengenal kandang.',
    harga: 20000,
    aktif: true,
    font: 'font-roboto-slab',
    aktivitas: [
      'Tur kandang kambing',
      'Memberi pakan dan berinteraksi',
      'Edukasi pemeliharaan ternak',
    ],
    fasilitas: ['Pemandu lokal', 'Pakan ternak', 'Air minum', 'Parkir'],
  },
]

function tanggal(offset: number) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}

function seed(): DB {
  const paket: PaketWisata[] = PAKET_AWAL.map((p, i) => ({ ...p, id_paket: i + 1 }))
  const jadwal: Jadwal[] = []
  let jid = 1
  for (let off = 0; off < 14; off++) {
    for (const p of paket) {
      for (const s of SESI) {
        jadwal.push({
          id_jadwal: jid++,
          id_paket: p.id_paket,
          tanggal: tanggal(off),
          jam_mulai: s.mulai,
          jam_selesai: s.selesai,
          kuota: KUOTA_DEFAULT,
        })
      }
    }
  }
  return {
    admin: [
      {
        id_admin: 1,
        nama: 'I Wayan Gede Prema Wirasatya',
        username: 'admin',
        password: 'mesari2026',
        role: 'superadmin',
      },
    ],
    pengunjung: [],
    paket_wisata: paket,
    jadwal,
    pemesanan: [],
    pembayaran: [],
    tiket: [],
    ulasan: [],
    log_notifikasi: [],
    seq: { pemesanan: 0, pengunjung: 0, pembayaran: 0, tiket: 0, ulasan: 0, admin: 1, paket: 4, jadwal: jid - 1, log: 0 },
  }
}

export function loadDB(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch {
    /* rusak → reset */
  }
  const db = seed()
  saveDB(db)
  return db
}

export function saveDB(db: DB) {
  localStorage.setItem(KEY, JSON.stringify(db))
}

export function resetDB() {
  localStorage.removeItem(KEY)
}

export function nextId(db: DB, tabel: keyof DB['seq']) {
  db.seq[tabel] = (db.seq[tabel] ?? 0) + 1
  return db.seq[tabel]
}

/* ---------- turunan ---------- */

export function paketDari(db: DB, id: number) {
  return db.paket_wisata.find((p) => p.id_paket === id)
}

export function jadwalDari(db: DB, id: number) {
  return db.jadwal.find((j) => j.id_jadwal === id)
}

export function pengunjungDari(db: DB, id: number) {
  return db.pengunjung.find((p) => p.id_pengunjung === id)
}

export function pembayaranDari(db: DB, id_pemesanan: number) {
  return db.pembayaran.find((p) => p.id_pemesanan === id_pemesanan)
}

export function tiketDari(db: DB, id_pemesanan: number) {
  return db.tiket.find((t) => t.id_pemesanan === id_pemesanan)
}

export function ulasanDari(db: DB, id_pemesanan: number) {
  return db.ulasan.find((u) => u.id_pemesanan === id_pemesanan)
}

/** sisa_kuota = kuota - jumlah pengunjung pada pemesanan yang tidak batal */
export function sisaKuota(db: DB, id_jadwal: number) {
  const j = jadwalDari(db, id_jadwal)
  if (!j) return 0
  const terpakai = db.pemesanan
    .filter((p) => p.id_jadwal === id_jadwal && p.status !== 'batal')
    .reduce((n, p) => n + p.jumlah_pengunjung, 0)
  return Math.max(0, j.kuota - terpakai)
}

export function pemesananLengkap(db: DB, id_pemesanan: number) {
  const p = db.pemesanan.find((x) => x.id_pemesanan === id_pemesanan)
  if (!p) return null
  const j = jadwalDari(db, p.id_jadwal)!
  return {
    pemesanan: p,
    pengunjung: pengunjungDari(db, p.id_pengunjung)!,
    jadwal: j,
    paket: paketDari(db, j.id_paket)!,
    pembayaran: pembayaranDari(db, id_pemesanan),
    tiket: tiketDari(db, id_pemesanan),
    ulasan: ulasanDari(db, id_pemesanan),
  }
}

export function catat(db: DB, id_pemesanan: number | null, jenis: string, pesan: string) {
  db.log_notifikasi.unshift({
    id_log: nextId(db, 'log'),
    id_pemesanan,
    id_admin: null,
    jenis,
    isi_pesan: pesan,
    waktu: new Date().toISOString(),
  })
  db.log_notifikasi = db.log_notifikasi.slice(0, 50)
}

/* ---------- format ---------- */

export function rupiah(n: number) {
  return 'Rp' + n.toLocaleString('id-ID')
}

export function tanggalIndo(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function tanggalSingkat(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function waktuIndo(iso: string) {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
