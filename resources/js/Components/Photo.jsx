/*
 * Slot foto. Tanpa src → kotak placeholder berlabel (belum ada foto asli).
 * Dengan src → <img> lazy. Bentuk kotak sama, jadi animasi nanti dipasang di
 * kontainer ini dan tidak perlu diubah saat foto asli dipasang.
 * ratio: "4/5", "16/9", "1/1", dst.
 */
export default function Photo({
    ratio = '4/5',
    label,
    src,
    alt,
    loading = 'lazy',
    decoding = 'async',
    className = '',
    ...rest
}) {
    const style = { aspectRatio: ratio };
    const name = alt || label || 'Foto belum tersedia';

    if (src) {
        const webpSrc = src.startsWith('/images/') && src.endsWith('.jpg')
            ? `${src.slice(0, -4)}.webp`
            : null;
        const imgEl = (
            <img
                src={src}
                alt={name}
                loading={loading}
                decoding={decoding}
                {...rest}
                className={`ui-ph ui-ph--img ${className}`.trim()}
                style={{ ...style, ...(rest.style || {}) }}
            />
        );

        if (webpSrc) {
            return (
                <picture className="ui-picture">
                    <source srcSet={webpSrc} type="image/webp" />
                    {imgEl}
                </picture>
            );
        }

        return imgEl;
    }

    return (
        <div
            {...rest}
            className={`ui-ph ${className}`.trim()}
            style={{ ...style, ...(rest.style || {}) }}
            role="img"
            aria-label={name}
        >
            <span className="ui-ph__label">{label || 'Foto belum tersedia'}</span>
        </div>
    );
}