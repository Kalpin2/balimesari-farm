import { Head, router } from '@inertiajs/react';

export default function Dashboard() {
    return (
        <>
            <Head title="Dashboard" />

            <main style={{ maxWidth: 760, margin: '0 auto', padding: '4rem 1.25rem' }}>
                <h1 style={{ fontSize: 28, margin: '0 0 .5rem' }}>Dashboard</h1>
                <p style={{ opacity: .7, marginBottom: '2rem' }}>
                    Halaman kosong. Fondasi admin sudah terpasang (tahap 1).
                </p>

                <button type="button" onClick={() => router.post('/admin/logout')} style={{ padding: '.55rem 1rem', cursor: 'pointer' }}>
                    Keluar
                </button>
            </main>
        </>
    );
}
