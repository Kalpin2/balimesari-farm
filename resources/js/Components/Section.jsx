/*
 * Pembungkus bagian halaman. id dipakai sebagai jangkar navigasi sekaligus
 * nilai data-8b-section (nama yang dipakai script animasi template).
 */
export default function Section({ id, eyebrow, title, intro, children, className = '', ref, ...rest }) {
    const hasHead = eyebrow || title || intro;

    return (
        <section ref={ref} id={id} data-8b-section={id} {...rest} className={`ui-section ${className}`.trim()}>
            <div className="ui-section__inner">
                {hasHead ? (
                    <header className="ui-section__head">
                        {eyebrow ? <p className="ui-section__eyebrow">{eyebrow}</p> : null}
                        {title ? <h2 data-8b-motion="lift">{title}</h2> : null}
                        {intro ? <p className="ui-section__intro">{intro}</p> : null}
                    </header>
                ) : null}

                {children}
            </div>
        </section>
    );
}