import '../css/app.css';

import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';

const pages = import.meta.glob('./Pages/**/*.jsx');

function resolvePage(name) {
    const loader = pages[`./Pages/${name}.jsx`];

    if (!loader) {
        throw new Error(`Page Inertia tidak ditemukan: ${name}`);
    }

    return loader();
}

createInertiaApp({
    resolve: resolvePage,
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});
