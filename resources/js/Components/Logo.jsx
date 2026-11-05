/*
 * Logo merek (T5, revisi gabungan).
 *
 * Tanpa `src`: monogram teks "BMF" di kotak bergaris 1px var(--border), sudut 0,
 * tanpa shadow — dipakai kalau berkas logo belum ada. aria-hidden karena tautan
 * merek di navigasi sudah punya aria-label "Bali Mesari Farm - ke beranda".
 *
 * Dengan `src`: <img> apa adanya, tinggi tetap, lebar otomatis, object-fit contain.
 * Atribut width/height (500x500 = ukuran asli berkas) ditulis supaya browser tahu
 * rasio aspek sebelum gambar termuat — tidak ada pergeseran tata letak (CLS).
 */
export default function Logo({ src, alt = 'Bali Mesari Farm', height = 44 }) {
    if (src) {
        return (
            <img
                src={src}
                alt={alt}
                width={500}
                height={500}
                className="logo logo--img"
                style={{ height: `${height}px` }}
            />
        );
    }

    return (
        <span
            className="logo logo--mono"
            style={{ height: `${height}px`, width: `${height}px` }}
            aria-hidden="true"
        >
            BMF
        </span>
    );
}
