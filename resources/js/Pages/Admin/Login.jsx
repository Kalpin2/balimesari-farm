import { Head, useForm } from '@inertiajs/react';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        username: '',
        password: '',
    });

    function submit(e) {
        e.preventDefault();
        post('/admin/login');
    }

    return (
        <>
            <Head title="Masuk Admin" />

            <main style={{ maxWidth: 380, margin: '0 auto', padding: '6rem 1.25rem' }}>
                <h1 style={{ fontSize: 26, margin: '0 0 .35rem' }}>Masuk Admin</h1>
                <p style={{ margin: '0 0 2rem', fontSize: 14, opacity: .65 }}>
                    Bali Mesari Farm
                </p>

                <form onSubmit={submit} noValidate>
                    <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }} htmlFor="username">
                        Username
                    </label>
                    <input
                        id="username"
                        type="text"
                        value={data.username}
                        onChange={(e) => setData('username', e.target.value)}
                        autoComplete="username"
                        autoFocus
                        style={{ width: '100%', padding: '.6rem .7rem', boxSizing: 'border-box', marginBottom: 4 }}
                    />
                    {errors.username && (
                        <p style={{ color: '#b42318', fontSize: 12, margin: '0 0 12px' }}>{errors.username}</p>
                    )}

                    <label style={{ display: 'block', fontSize: 13, margin: '10px 0 6px' }} htmlFor="password">
                        Password
                    </label>
                    <input
                        id="password"
                        type="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        autoComplete="current-password"
                        style={{ width: '100%', padding: '.6rem .7rem', boxSizing: 'border-box', marginBottom: 18 }}
                    />
                    {errors.password && (
                        <p style={{ color: '#b42318', fontSize: 12, margin: '0 0 12px' }}>{errors.password}</p>
                    )}

                    <button
                        type="submit"
                        disabled={processing}
                        style={{ width: '100%', padding: '.7rem', fontSize: 15, cursor: 'pointer' }}
                    >
                        {processing ? 'Memproses...' : 'Masuk'}
                    </button>
                </form>
            </main>
        </>
    );
}
