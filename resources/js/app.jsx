import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';

const pages = import.meta.glob('./Pages/**/*.jsx', { eager: true });

function resolvePage(name) {
    const page = pages[`./Pages/${name}.jsx`];

    if (!page) {
        throw new Error(`Page Inertia tidak ditemukan: ${name}`);
    }

    return page;
}

createInertiaApp({
    resolve: resolvePage,
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});
