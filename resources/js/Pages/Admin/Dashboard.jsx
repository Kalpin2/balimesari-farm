import AdminLayout from '../../Layouts/AdminLayout';

/*
 * H02 — hanya memindahkan halaman ke AdminLayout. Isi dashboard (kartu ringkasan
 * dan daftar pemesanan) dikerjakan di H03; tombol Keluar sudah ada di layout.
 */
export default function Dashboard() {
    return (
        <AdminLayout judul="Dashboard">
            <h1 className="adm__h1">Dashboard</h1>
            <p className="adm__note">
                Kerangka admin sudah terpasang: sidebar, menu mobile, pengalih tema, dan tombol keluar. Kartu
                ringkasan dan daftar pemesanan terbaru menyusul di H03 — halaman ini sekarang sengaja kosong.
            </p>
        </AdminLayout>
    );
}
