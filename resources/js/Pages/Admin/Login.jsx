import '../../../css/admin.css';
import { useForm } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Card from '../../Components/Card';
import FormField from '../../Components/FormField';
import Button from '../../Components/Button';
import Logo from '../../Components/Logo';

const LOGO_SRC = '/images/logo/bmf.png';

/*
 * H01 — restyle halaman login admin memakai tokens + komponen T2.
 * Logika auth TIDAK diubah: useForm({username,password}) → post('/admin/login').
 *
 * Tanpa navigasi landing dan tanpa foto: halaman ini untuk pengelola, bukan
 * pengunjung. Hanya wordmark teks + kartu form + jalan kembali ke beranda.
 */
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
            <SeoHead title="Masuk Admin — Bali Mesari Farm" preferPropTitle />

            <main className="login">
                <div className="login__box">
                    <a className="login__brand" href="/">
                        <Logo src={LOGO_SRC} height={44} />
                        <span className="login__brand-txt">Bali Mesari Farm</span>
                    </a>

                    <Card className="login__card">
                        <h1 className="login__title">Masuk Admin</h1>
                        <p className="login__sub">Masuk untuk mengelola operasional Bali Mesari Farm.</p>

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