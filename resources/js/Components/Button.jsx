import { Link } from '@inertiajs/react';

/*
 * Tombol terstandar (Fitts's Law & hierarki visual). Varian:
 * - primary  : CTA utama, fill --primary, teks kontras tinggi.
 * - secondary: permukaan elevasi + border halus, aksi pendukung.
 * - ghost    : transparan dengan hover tonal halus untuk batal/navigasi ringan.
 * - danger   : penanda visual tegas untuk aksi destruktif (Hapus, Tolak, Batalkan).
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
    size = 'default',
    href,
    type = 'button',
    disabled = false,
    onClick,
    children,
    className = '',
    ...rest
}) {
    const sizeCls = size === 'sm' ? ' ui-btn--sm' : '';
    const cls = `ui-btn ui-btn--${variant}${sizeCls} ${className}`.trim();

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
