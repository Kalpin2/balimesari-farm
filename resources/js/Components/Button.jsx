import { Link } from '@inertiajs/react';

/*
 * Tombol seragam. Varian:
 * - primary  : isian --primary, teks --background (5,33 terang / 5,28 gelap)
 * - secondary: garis --primary, teks --text (selalu ≥ 4,5)
 * Hover sengaja TIDAK mengubah warna isian supaya kontras tetap lolos;
 * penanda hover = garis bawah label + warna garis. (penyederhanaan)
 */
/*
 * href: "#..." (anchor), URL berskema (http:, https:, mailto:, tel:, //host) dan
 * apa pun yang bukan path internal → <a> biasa. Path internal ("/...") → Link
 * Inertia. Tanpa href → <button>.
 */
const INTERNAL = /^\/(?!\/)/;
const isInternal = (href) => INTERNAL.test(href);

export default function Button({
    variant = 'primary',
    href,
    type = 'button',
    disabled = false,
    onClick,
    children,
    className = '',
    ...rest
}) {
    const cls = `ui-btn ui-btn--${variant} ${className}`.trim();

    if (href && !disabled) {
        // "/..." (path internal) → Link Inertia; "#..." & URL eksternal → <a>.
        if (isInternal(href)) {
            return (
                <Link href={href} onClick={onClick} {...rest} className={cls}>
                    {children}
                </Link>
            );
        }

        return (
            <a href={href} onClick={onClick} {...rest} className={cls}>
                {children}
            </a>
        );
    }

    return (
        <button
            type={type}
            disabled={disabled}
            onClick={onClick}
            aria-disabled={disabled || undefined}
            {...rest}
            className={cls}
        >
            {children}
        </button>
    );
}
