import { Link } from '@inertiajs/react';

/*
 * Tombol seragam (sinkron RULES.md zero-tolerance). Varian:
 * - primary  : fill --primary, teks --background (terang / gelap),
 *              hover fill --primary-dark tanpa underline, tanpa shadow/bounce.
 * - secondary: transparan, border 1px solid var(--text), teks --text,
 *              hover crisp fill-swap (180ms) tanpa shadow/bounce.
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
