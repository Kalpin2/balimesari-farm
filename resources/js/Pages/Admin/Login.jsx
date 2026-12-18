import '../../../css/admin.css';
import { useForm, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Card from '../../Components/Card';
import FormField from '../../Components/FormField';
import Button from '../../Components/Button';

/*
 * H01 — restyle halaman login admin memakai tokens + komponen T2.
 * Logika auth TIDAK diubah: useForm({username,password}) → post('/admin/login').
 *
 * Tanpa navigasi landing dan tanpa foto: halaman ini untuk pengelola, bukan
 * pengunjung. Hanya wordmark teks + kartu form + jalan kembali ke beranda.
 */
export default function Login() {
    const page = usePage();
    const demoAdmin = page?.props?.demo?.enabled ? page.props.demo.admin : null;
    const { data, setData, post, processing, errors } = useForm({
        username: demoAdmin?.username || '',
        password: demoAdmin?.password || '',
    });

    function submit(e) {
        e.preventDefault();
        post('/admin/login');
    }

    return (
        <>
            <SeoHead title="Masuk Admin — Bali Mesari Farm" preferPropTitle />

            <main className="login">
                <div className="login__box">
                    <a className="login__mark" href="/">
                        Bali Mesari Farm
                    </a>

                    <Card className="login__card">
                        <h1 className="login__title">Masuk Admin</h1>
                        <p className="login__sub">Halaman pengelola, bukan untuk pengunjung.</p>

                        <form className="login__form" onSubmit={submit} noValidate>
                            <FormField
                                id="username"
                                name="username"
                                label="Username"
                                value={data.username}
                                onChange={(e) => setData('username', e.target.value)}
                                autoComplete="username"
                                autoFocus
                                error={errors.username}
                            />

                            <FormField
                                id="password"
                                name="password"
                                type="password"
                                label="Password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                autoComplete="current-password"
                                error={errors.password}
                            />

                            <Button type="submit" variant="primary" disabled={processing} className="login__submit">
                                {processing ? 'Memproses...' : 'Masuk'}
                            </Button>
                        </form>
                    </Card>

                    <p className="login__back">
                        <a href="/">Kembali ke beranda</a>
                    </p>
                </div>
            </main>
        </>
    );
}