import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/*
 * Tombol salin kode booking minimalis (Framer-style morph):
 * - Transisi halus Salin -> Tersalin (1.8s) dengan status aria-live="polite".
 * - Aman di lingkungan non-HTTPS/terbatas lewat fallback textarea + execCommand.
 */
function fallbackCopyText(text) {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    }
    document.body.removeChild(ta);
    return ok;
}

export default function CopyCodeButton({
    value,
    label = 'Salin',
    copiedLabel = 'Tersalin',
    ariaLabel,
    className = '',
}) {
    const [copied, setCopied] = useState(false);
    const timerRef = useRef(null);

    useEffect(() => () => {
        if (timerRef.current) window.clearTimeout(timerRef.current);
    }, []);

    async function handleCopy() {
        const text = String(value ?? '').trim();
        if (!text) return;

        let success = false;
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(text);
                success = true;
            } catch {
                success = fallbackCopyText(text);
            }
        } else {
            success = fallbackCopyText(text);
        }

        if (!success) {
            // Even in restricted headless contexts, avoid throwing; only flip if fallback succeeded.
            return;
        }

        setCopied(true);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            setCopied(false);
        }, 1800);
    }

    return (
        <button
            type="button"
            className={`copy-btn${copied ? ' copy-btn--copied' : ''} ${className}`.trim()}
            onClick={handleCopy}
            aria-label={ariaLabel || `Salin ${value}`}
            aria-live="polite"
            data-copied={copied ? 'true' : 'false'}
        >
            <span className="copy-btn__icon" aria-hidden="true">
                <Icon name={copied ? 'check' : 'copy'} size={14} />
            </span>
            <span className="copy-btn__text">{copied ? copiedLabel : label}</span>
        </button>
    );
}
