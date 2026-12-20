import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import Button from './Button';
import Icon from './Icon';
import { apiPostJson } from '../utils/midtransSnap';

const READER_ID = 'bmf-qr-reader';
const SCAN_COOLDOWN_MS = 2500;

function playBeep(type) {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'success') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.08);
            gain.gain.setValueAtTime(0.14, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
            osc.start();
            osc.stop(ctx.currentTime + 0.22);
        } else {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, ctx.currentTime);
            gain.gain.setValueAtTime(0.14, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
            osc.start();
            osc.stop(ctx.currentTime + 0.2);
        }
    } catch {
        // Ignore browser autoplay audio restrictions cleanly.
    }
}

export default function QrCheckinModal({ open, onClose, onCheckedIn }) {
    const [tab, setTab] = useState('camera'); // 'camera' | 'manual'
    const [cameras, setCameras] = useState([]);
    const [cameraId, setCameraId] = useState('');
    const [cameraError, setCameraError] = useState(null);
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraRestartKey, setCameraRestartKey] = useState(0);

    const [manualInput, setManualInput] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [scanResult, setScanResult] = useState(null); // { tone: 'ok' | 'warn' | 'danger', title, message, tiket? }

    const scannerRef = useRef(null);
    const submittingRef = useRef(false);
    const submitPayloadRef = useRef(null);
    const lastScanRef = useRef({ payload: '', time: 0 });
    const manualInputRef = useRef(null);
    const fileInputRef = useRef(null);

    async function stopScanner() {
        const instance = scannerRef.current;
        if (!instance) return;
        scannerRef.current = null;
        setCameraReady(false);
        try {
            if (instance.isScanning) {
                await instance.stop();
            }
            instance.clear();
        } catch {
            // Safe cleanup if already stopped.
        }
    }

    async function submitPayload(rawPayload) {
        const payload = String(rawPayload || '').trim();
        if (!payload || submittingRef.current) return;

        submittingRef.current = true;
        setSubmitting(true);
        try {
            const res = await apiPostJson('/admin/tiket/scan', { qr_payload: payload });
            playBeep('success');
            setScanResult({
                tone: 'ok',
                title: 'Check-in Berhasil',
                message: res.message || 'Check-in berhasil! Pengunjung dapat masuk.',
                tiket: res.tiket || null,
            });
            setManualInput('');
            if (typeof onCheckedIn === 'function') {
                onCheckedIn();
            }
        } catch (err) {
            const status = err?.status;
            const data = err?.data || {};
            playBeep('error');

            if (status === 409) {
                setScanResult({
                    tone: 'warn',
                    title: 'Tiket Sudah Digunakan',
                    message: data.message || 'Tiket sudah pernah digunakan sebelumnya.',
                    tiket: data.tiket || null,
                });
            } else if (status === 422) {
                const title = data.status === 'salah_tanggal'
                    ? 'Tanggal Kunjungan Tidak Sesuai'
                    : data.status === 'refund_requested'
                        ? 'Tiket Sedang Proses Refund'
                        : 'Tiket Dibatalkan / Tidak Valid';
                setScanResult({
                    tone: 'danger',
                    title,
                    message: data.message || err.message || 'Tiket ini sudah dibatalkan / di-refund.',
                    tiket: data.tiket || null,
                });
            } else if (status === 419) {
                setScanResult({
                    tone: 'warn',
                    title: 'Halaman Perlu Dimuat Ulang',
                    message: data.message || 'Halaman terlalu lama dibuka, silakan muat ulang lalu coba check-in kembali.',
                    tiket: null,
                });
            } else if (status === 403) {
                setScanResult({
                    tone: 'danger',
                    title: 'Akses Ditolak',
                    message: data.message || 'Anda tidak memiliki izin untuk memproses check-in. Silakan masuk ulang sebagai admin.',
                    tiket: null,
                });
            } else if (status === 404) {
                setScanResult({
                    tone: 'danger',
                    title: 'E-Tiket Tidak Ditemukan',
                    message: data.message || err.message || 'E-tiket tidak ditemukan.',
                    tiket: null,
                });
            } else {
                setScanResult({
                    tone: 'danger',
                    title: 'Gangguan Koneksi Sementara',
                    message: data.message || err.message || 'Gagal memeriksa tiket karena koneksi terganggu. Silakan coba lagi.',
                    tiket: null,
                });
            }
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    }
    submitPayloadRef.current = submitPayload;

    // Close on Escape when not actively submitting
    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !submittingRef.current) {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    // Enumerate cameras when modal opens on camera tab
    useEffect(() => {
        if (!open) {
            stopScanner();
            setScanResult(null);
            setCameraError(null);
            setManualInput('');
            return undefined;
        }

        if (tab === 'manual') {
            stopScanner();
            const timer = setTimeout(() => manualInputRef.current?.focus(), 60);
            return () => clearTimeout(timer);
        }

        let cancelled = false;
        setCameraError(null);

        Html5Qrcode.getCameras()
            .then((devices) => {
                if (cancelled) return;
                setCameras(devices || []);
                if (!devices || devices.length === 0) {
                    setCameraError('Kamera tidak ditemukan pada perangkat ini. Gunakan unggah gambar QR atau tab Input Nomor Tiket.');
                    return;
                }
                const preferred = devices.find((d) => /back|rear|environment/i.test(d.label || '')) || devices[0];
                setCameraId((prev) => (prev && devices.some((d) => d.id === prev) ? prev : preferred.id));
            })
            .catch(() => {
                if (!cancelled) {
                    setCameraError('Izin akses kamera ditolak atau tidak tersedia. Aktifkan izin kamera browser atau gunakan unggah gambar QR / tab Input Nomor Tiket.');
                }
            });

        return () => {
            cancelled = true;
        };
    }, [open, tab]);

    // Start live webcam scanning whenever cameraId is ready on camera tab
    useEffect(() => {
        if (!open || tab !== 'camera' || !cameraId) {
            return undefined;
        }

        let cancelled = false;

        async function startCamera() {
            await stopScanner();
            if (cancelled) return;

            const el = document.getElementById(READER_ID);
            if (!el) return;

            const instance = new Html5Qrcode(READER_ID);
            scannerRef.current = instance;

            try {
                await instance.start(
                    cameraId,
                    {
                        fps: 10,
                        qrbox: (viewfinderWidth, viewfinderHeight) => {
                            const size = Math.min(220, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72));
                            const clamped = Math.max(140, size);
                            return { width: clamped, height: clamped };
                        },
                        aspectRatio: 1.333,
                    },
                    (decodedText) => {
                        if (submittingRef.current) return;
                        const now = Date.now();
                        const prev = lastScanRef.current;
                        if (now - prev.time < SCAN_COOLDOWN_MS) {
                            return;
                        }
                        lastScanRef.current = { payload: decodedText, time: now };
                        submitPayloadRef.current?.(decodedText);
                    },
                    () => {
                        // Frame without QR code — ignore silently.
                    }
                );
                if (!cancelled) {
                    setCameraReady(true);
                    setCameraError(null);
                }
            } catch {
                if (!cancelled) {
                    setCameraReady(false);
                    setCameraError('Gagal memulai kamera. Pastikan kamera tidak sedang digunakan aplikasi lain, atau gunakan unggah gambar QR.');
                }
            }
        }

        startCamera();

        return () => {
            cancelled = true;
            stopScanner();
        };
    }, [open, tab, cameraId, cameraRestartKey]);

    async function handleUploadQrImage(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        setCameraError(null);

        const maxBytes = 5 * 1024 * 1024;
        if (!String(file.type || '').startsWith('image/')) {
            setScanResult({
                tone: 'danger',
                title: 'Format Berkas Tidak Didukung',
                message: 'Pilih berkas gambar (PNG, JPG, atau WebP) yang berisi kode QR e-tiket.',
                tiket: null,
            });
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        if (file.size === 0 || file.size > maxBytes) {
            setScanResult({
                tone: 'danger',
                title: 'Ukuran Gambar Tidak Sesuai',
                message: file.size === 0
                    ? 'Berkas gambar kosong atau rusak.'
                    : 'Ukuran gambar maksimal 5 MB. Kompres atau unggah tangkapan layar QR yang lebih ringan.',
                tiket: null,
            });
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        try {
            await stopScanner();
            const tempScanner = new Html5Qrcode(READER_ID);
            const decodedText = await tempScanner.scanFile(file, false);
            tempScanner.clear();
            await submitPayload(decodedText);
        } catch {
            setScanResult({
                tone: 'danger',
                title: 'QR Tidak Terbaca',
                message: 'Tidak dapat membaca kode QR dari gambar tersebut. Pastikan gambar jelas dan tidak terpotong.',
                tiket: null,
            });
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
            if (open && tab === 'camera' && cameraId) {
                setCameraRestartKey((k) => k + 1);
            }
        }
    }

    function handleManualSubmit(e) {
        e.preventDefault();
        submitPayload(manualInput);
    }

    if (!open) return null;

    return (
        <div
            className="pby__modal-backdrop"
            role="presentation"
            onClick={() => !submitting && onClose()}
        >
            <div
                className="pby__modal pby__modal--wide qrc-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="qrc-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="qrc-modal__head">
                    <div>
                        <h2 id="qrc-modal-title" className="pby__modal-title">
                            Check-in Pengunjung
                        </h2>
                        <p className="qrc-modal__sub">
                            Arahkan QR e-tiket pengunjung ke kamera atau masukkan nomor tiket / kode booking.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="qrc-modal__close"
                        aria-label="Tutup modal check-in"
                        disabled={submitting}
                        onClick={() => !submitting && onClose()}
                    >
                        <Icon name="close" size={18} />
                    </button>
                </div>

                {/* 2 Tab Sejajar */}
                <div className="qrc-tabs" role="tablist" aria-label="Metode check-in">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'camera'}
                        className={`qrc-tab${tab === 'camera' ? ' qrc-tab--on' : ''}`}
                        onClick={() => setTab('camera')}
                    >
                        <Icon name="camera" size={15} />
                        Kamera QR
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'manual'}
                        className={`qrc-tab${tab === 'manual' ? ' qrc-tab--on' : ''}`}
                        onClick={() => setTab('manual')}
                    >
                        <Icon name="ticket" size={15} />
                        Input Manual
                    </button>
                </div>

                {/* Kartu Status Hasil Scan (di atas viewfinder agar langsung terlihat di HP) */}
                {scanResult ? (
                    <div className={`qrc-result qrc-result--${scanResult.tone}`} role="status">
                        <div className="qrc-result__head">
                            <Icon
                                name={scanResult.tone === 'ok' ? 'check' : 'alert'}
                                size={18}
                            />
                            <strong>{scanResult.title}</strong>
                        </div>
                        <p className="qrc-result__msg">{scanResult.message}</p>

                        {scanResult.tiket ? (
                            <dl className="qrc-result__dl">
                                <div>
                                    <dt>Kode Booking &amp; E-Tiket</dt>
                                    <dd>{scanResult.tiket.kode || scanResult.tiket.nomor_tiket}</dd>
                                </div>
                                <div>
                                    <dt>Pengunjung</dt>
                                    <dd>{scanResult.tiket.pemesan} · {scanResult.tiket.jumlah} orang</dd>
                                </div>
                                <div>
                                    <dt>Paket &amp; Jadwal</dt>
                                    <dd>
                                        {scanResult.tiket.paket}
                                        {scanResult.tiket.tanggal ? ` · ${scanResult.tiket.tanggal}` : ''}
                                        {scanResult.tiket.jam_mulai ? ` (${scanResult.tiket.jam_mulai}–${scanResult.tiket.jam_selesai})` : ''}
                                    </dd>
                                </div>
                            </dl>
                        ) : null}
                    </div>
                ) : null}

                {/* Tab 1: Kamera QR */}
                {tab === 'camera' ? (
                    <div className="qrc-cam">
                        {cameras.length > 1 ? (
                            <div className="qrc-cam__bar">
                                <label htmlFor="qrc-cam-select" className="ui-field__label">Pilih kamera</label>
                                <select
                                    id="qrc-cam-select"
                                    className="jdwa__select"
                                    value={cameraId}
                                    onChange={(e) => setCameraId(e.target.value)}
                                >
                                    {cameras.map((cam, idx) => (
                                        <option key={cam.id} value={cam.id}>
                                            {cam.label || `Kamera ${idx + 1}`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ) : null}

                        <div className="qrc-viewfinder">
                            <div id={READER_ID} className="qrc-reader" />
                            {!cameraReady && !cameraError ? (
                                <p className="qrc-viewfinder__hint">Menyiapkan kamera...</p>
                            ) : null}
                        </div>

                        {cameraError ? (
                            <p className="ui-flash ui-flash--error" role="alert">
                                <Icon name="alert" size={16} />
                                {cameraError}
                            </p>
                        ) : null}

                        <div className="qrc-cam__fallback">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                id="qrc-file-upload"
                                onChange={handleUploadQrImage}
                            />
                            <label htmlFor="qrc-file-upload" className="ui-btn ui-btn--secondary ui-btn--sm">
                                Unggah Gambar QR (Cadangan)
                            </label>
                        </div>
                    </div>
                ) : (
                    /* Tab 2: Input Nomor Tiket / Kode Booking */
                    <form onSubmit={handleManualSubmit} className="qrc-manual">
                        <div className="ui-field">
                            <label htmlFor="qrc-manual-input" className="ui-field__label">
                                Kode Booking / E-Tiket
                            </label>
                            <input
                                ref={manualInputRef}
                                id="qrc-manual-input"
                                type="text"
                                className="ui-field__control"
                                value={manualInput}
                                onChange={(e) => setManualInput(e.target.value)}
                                placeholder="Contoh: BMF48291736 (kode lama juga didukung)"
                                autoComplete="off"
                                spellCheck={false}
                                required
                            />
                            <p className="ui-field__hint">
                                Tekan Enter atau klik tombol di bawah untuk memverifikasi dan menandai tiket digunakan.
                            </p>
                        </div>
                        <div className="qrc-manual__aksi">
                            <Button type="submit" variant="primary" disabled={submitting || !manualInput.trim()}>
                                {submitting ? 'Memverifikasi...' : 'Verifikasi & Check-in'}
                            </Button>
                        </div>
                    </form>
                )}

                <div className="qrc-modal__foot">
                    <span className="qrc-modal__foot-kb">
                        <kbd className="adm-kbd">Esc</kbd> Tutup jendela
                    </span>
                    {tab === 'manual' ? (
                        <span className="qrc-modal__foot-kb">
                            <kbd className="adm-kbd">Enter</kbd> Verifikasi kode
                        </span>
                    ) : (
                        <span>Pindai otomatis atau unggah gambar QR</span>
                    )}
                </div>
            </div>
        </div>
    );
}
