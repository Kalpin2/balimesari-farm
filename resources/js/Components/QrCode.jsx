import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/*
 * QR Code SVG generator berbasis paket lokal `qrcode-generator` (ISO/IEC 18004).
 * Error correction level 'M' (15%) agar mudah dipindai di layar ponsel maupun hasil cetak.
 * Quiet zone internal 2 modul digabung padding wrapper putih 14px memberi quiet zone luas
 * sekaligus menjaga SVG mengisi >= 88% lebar wrapper secara presisi.
 */
export function generateQrMatrix(text) {
    const qr = qrcode(0, 'M');
    qr.addData(String(text || ''), 'Byte');
    qr.make();

    const size = qr.getModuleCount();
    const modules = Array.from({ length: size }, (_, r) =>
        Array.from({ length: size }, (_, c) => (qr.isDark(r, c) ? 1 : 0))
    );

    return { size, modules };
}

export default function QrCode({ value, size = 240, label, className = '' }) {
    const matrix = useMemo(() => generateQrMatrix(value || ''), [value]);
    const quiet = 2;
    const total = matrix.size + quiet * 2;

    const rects = [];
    for (let r = 0; r < matrix.size; r += 1) {
        for (let c = 0; c < matrix.size; c += 1) {
            if (matrix.modules[r][c] === 1) {
                rects.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
            }
        }
    }

    const combinedClass = ['ui-qr-svg', className].filter(Boolean).join(' ');

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${total} ${total}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={label || `Kode QR ${value}`}
            className={combinedClass}
        >
            <rect width={total} height={total} fill="#FFFFFF" />
            <path d={rects.join('')} fill="#08140D" />
        </svg>
    );
}
