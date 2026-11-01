import { Link } from '@inertiajs/react';

/*
 * Tombol seragam. Varian:
 * - primary  : isian --primary, teks --background (5,33 terang / 5,28 gelap)
 * - secondary: garis --primary, teks --text (selalu ≥ 4,5)
 * Hover sengaja TIDAK mengubah warna isian supaya kontras tetap lolos;
 * penanda hover = garis bawah label + warna garis. (penyederhanaan)
 */
export default function Button({
    variant = 'primary',
    href,
    type = 'button',
    disabled = false,
    onClick,
    children,
    className = '',
}) {
    const cls = `ui-btn ui-btn--${variant} ${className}`.trim();

    if (href && !disabled) {
        return (
            <Link href={href} className={cls} onClick={onClick}>
                {children}
            </Link>
        );
    }

    return (
        <button type={type} className={cls} disabled={disabled} onClick={onClick} aria-disabled={disabled || undefined}>
            {children}
        </button>
    );
}
