import { useEffect } from 'react';

/*
 * Keyboard power shortcuts non-intrusif untuk panel admin:
 * - '/' di luar input/textarea/select/contenteditable memfokuskan kotak pencarian.
 * - Opsional quickAction (mis. 's' untuk membuka scanner QR di /admin/tiket).
 * - Tidak pernah aktif bila modifier (Ctrl/Meta/Alt) ditekan atau modal sedang terbuka.
 */
function isEditableTarget(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = String(target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return false;
}

function hasOpenModal() {
    if (typeof document === 'undefined') return false;
    return Boolean(document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]'));
}

export default function useAdminShortcuts({ searchRef, quickKey, onQuickAction } = {}) {
    useEffect(() => {
        if (typeof window === 'undefined') return undefined;

        const onKeyDown = (e) => {
            if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
            if (isEditableTarget(e.target) || hasOpenModal()) return;

            if (e.key === '/' && searchRef?.current) {
                e.preventDefault();
                searchRef.current.focus();
                if (typeof searchRef.current.select === 'function') {
                    searchRef.current.select();
                }
                return;
            }

            if (
                quickKey
                && typeof onQuickAction === 'function'
                && String(e.key || '').toLowerCase() === String(quickKey).toLowerCase()
            ) {
                e.preventDefault();
                onQuickAction();
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [searchRef, quickKey, onQuickAction]);
}
