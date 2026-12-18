<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>E-Tiket Bali Mesari Farm — {{ $nomorTiket }}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1C2A21;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F3;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DDE3DC;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="background-color:#1B6B33;padding:24px 24px 20px;color:#FFFFFF;">
                            <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">Bali Mesari Farm · E-Tiket Resmi</p>
                            <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-weight:700;color:#FFFFFF;">Pembayaran Lunas &amp; E-Tiket Terbit</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;">
                            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
                                Halo <strong>{{ $namaPemesan }}</strong>,
                            </p>
                            <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#415247;">
                                Pembayaran Anda telah <strong>terverifikasi lunas</strong>. Tunjukkan QR Code e-tiket di bawah ini kepada petugas di pintu masuk Bali Mesari Farm 10 menit sebelum sesi dimulai.
                            </p>

                            {{-- QR Code PNG via CID inline attachment (100% kompatibel Gmail HP) --}}
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAF7;border:1px solid #DDE3DC;border-radius:10px;margin-bottom:20px;">
                                <tr>
                                    <td align="center" style="padding:22px 16px 14px;">
                                        @if (! empty($qrPngBinary))
                                            <img
                                                src="{{ $message->embedData($qrPngBinary, 'qr-tiket.png', 'image/png') }}"
                                                alt="QR Code E-Tiket {{ $nomorTiket }}"
                                                width="210"
                                                height="210"
                                                style="display:block;width:210px;height:210px;border:1px solid #DDE3DC;border-radius:8px;background-color:#FFFFFF;padding:8px;"
                                            >
                                        @endif
                                        <p style="margin:14px 0 2px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#5A6B60;">Nomor Tiket</p>
                                        <p style="margin:0;font-size:22px;font-weight:800;color:#1B6B33;letter-spacing:0.6px;">{{ $nomorTiket }}</p>
                                        <p style="margin:4px 0 0;font-size:13px;font-weight:600;color:#415247;">Kode Booking: {{ $kodeBooking }}</p>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:12px 16px 16px;border-top:1px dashed #CBD5C9;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.55;">
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Nama Pemesan</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPemesan }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Paket Wisata</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPaket }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Jadwal Kunjungan</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $tanggalKunjungan }} · {{ $sesiJam }} WITA</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Jumlah Pengunjung</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $jumlahPengunjung }} orang</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Total Dibayar</td>
                                                <td align="right" style="padding:4px 0;font-weight:700;color:#1B6B33;">{{ $totalTagihan }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:0 0 18px;">
                                        <a href="{{ $urlTiket }}" style="display:inline-block;background-color:#1B6B33;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:13px 26px;border-radius:8px;">
                                            Buka E-Tiket di Browser
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0;font-size:12px;line-height:1.6;color:#5A6B60;">
                                Satu e-tiket berlaku untuk satu sesi kunjungan. Sampai jumpa di kebun Bali Mesari Farm!
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="background-color:#F8FAF7;padding:14px 24px;border-top:1px solid #E6ECE5;font-size:12px;color:#5A6B60;text-align:center;">
                            Bali Mesari Farm · Kelurahan Kesiman, Denpasar Timur<br>
                            Email ini dikirim otomatis setelah pembayaran terverifikasi.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
