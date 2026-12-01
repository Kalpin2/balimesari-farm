import { Head, usePage } from '@inertiajs/react';

/*
 * Sinkronisasi tag <head> antara Blade SSR awal dan navigasi SPA Inertia:
 * Setiap tag memakai head-key yang identik dengan atribut inertia="..." di app.blade.php
 * agar tidak pernah terjadi duplikasi <title>, <meta>, <link rel="canonical">, maupun JSON-LD.
 */
export default function SeoHead({ title, preferPropTitle = false }) {
    const page = usePage();
    const seo = page?.props?.seo;
    const resolvedTitle = preferPropTitle
        ? (title || seo?.title || 'Bali Mesari Farm')
        : (seo?.title || title || 'Bali Mesari Farm');

    return (
        <Head title={resolvedTitle}>
            {seo?.description ? (
                <meta head-key="description" name="description" content={seo.description} />
            ) : null}
            {seo?.robots ? (
                <meta head-key="robots" name="robots" content={seo.robots} />
            ) : null}
            {seo?.canonical ? (
                <link head-key="canonical" rel="canonical" href={seo.canonical} />
            ) : null}
            {seo?.ogType ? (
                <meta head-key="og:type" property="og:type" content={seo.ogType} />
            ) : null}
            {seo?.siteName ? (
                <meta head-key="og:site_name" property="og:site_name" content={seo.siteName} />
            ) : null}
            {seo ? (
                <meta head-key="og:locale" property="og:locale" content="id_ID" />
            ) : null}
            {seo?.ogTitle ? (
                <meta head-key="og:title" property="og:title" content={seo.ogTitle} />
            ) : null}
            {seo?.ogDescription ? (
                <meta head-key="og:description" property="og:description" content={seo.ogDescription} />
            ) : null}
            {seo?.ogUrl ? (
                <meta head-key="og:url" property="og:url" content={seo.ogUrl} />
            ) : null}
            {seo?.ogImage ? (
                <meta head-key="og:image" property="og:image" content={seo.ogImage} />
            ) : null}
            {seo?.twitterCard ? (
                <meta head-key="twitter:card" name="twitter:card" content={seo.twitterCard} />
            ) : null}
            {seo?.ogTitle ? (
                <meta head-key="twitter:title" name="twitter:title" content={seo.ogTitle} />
            ) : null}
            {seo?.ogDescription ? (
                <meta head-key="twitter:description" name="twitter:description" content={seo.ogDescription} />
            ) : null}
            {seo?.ogImage ? (
                <meta head-key="twitter:image" name="twitter:image" content={seo.ogImage} />
            ) : null}
            {seo?.jsonLdJson ? (
                <script
                    head-key="json-ld"
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: seo.jsonLdJson }}
                />
            ) : null}
        </Head>
    );
}
