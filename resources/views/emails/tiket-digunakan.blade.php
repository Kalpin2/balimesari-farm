<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Check-in Berhasil — {{ $nomorTiket }}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1C2A21;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F3;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DDE3DC;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="background-color:#1B6B33;padding:24px 24px 20px;color:#FFFFFF;">
                            <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">Bali Mesari Farm · Konfirmasi Check-in</p>
                            <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-weight:700;color:#FFFFFF;">Check-in Berhasil — E-Tiket Telah Digunakan</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;">
                            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
                                Selamat datang di <strong>Bali Mesari Farm</strong>, <strong>{{ $namaPemesan }}</strong>!
                            </p>
                            <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#415247;">
                                E-tiket Anda telah berhasil diverifikasi dan tercatat <strong>digunakan</strong> di pintu masuk. Selamat menikmati pengalaman wisata edukasi bersama pemandu kami.
                            </p>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAF7;border:1px solid #DDE3DC;border-radius:10px;margin-bottom:20px;">
                                <tr>
                                    <td style="padding:14px 16px;border-bottom:1px solid #E6ECE5;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td>
                                                    <span style="font-size:12px;color:#5A6B60;display:block;">Nomor Tiket</span>
                                                    <strong style="font-size:20px;color:#1B6B33;letter-spacing:0.5px;">{{ $nomorTiket }}</strong>
                                                </td>
                                                <td align="right" valign="middle">
                                                    <span style="display:inline-block;background-color:#E4F2E8;color:#1B6B33;border:1px solid #A7D4B5;font-size:11px;font-weight:700;letter-spacing:0.6px;padding:4px 10px;border-radius:999px;">
                                                        SUDAH CHECK-IN
                                                    </span>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:12px 16px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.55;">
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Kode Booking</td>
                                                <td align="right" style="padding:4px 0;font-weight:700;color:#1C2A21;">{{ $kodeBooking }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Nama Pemesan</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPemesan }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Paket Wisata</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPaket }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Jumlah Pengunjung</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $jumlahPengunjung }} orang</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Tanggal &amp; Sesi</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $tanggalKunjungan }} · {{ $sesiJam }} WITA</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:10px 0 2px;border-top:1px solid #E6ECE5;color:#1C2A21;font-weight:700;">Waktu Check-in</td>
                                                <td align="right" style="padding:10px 0 2px;border-top:1px solid #E6ECE5;font-weight:700;color:#1B6B33;">{{ $waktuCheckin }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFDF2;border:1px solid #E7DDB3;border-radius:8px;margin-bottom:18px;">
                                <tr>
                                    <td style="padding:12px 14px;font-size:13px;line-height:1.55;color:#5C4B16;">
                                        <strong>Catatan:</strong> Satu e-tiket hanya berlaku untuk satu kali kunjungan dan <strong>tidak dapat digunakan kembali</strong> setelah check-in.
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:0 0 8px;">
                                        <a href="{{ $urlUlasan }}" style="display:inline-block;background-color:#1B6B33;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:8px;">
                                            Bagikan Ulasan Setelah Berkunjung
                                        </a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="background-color:#F8FAF7;padding:14px 24px;border-top:1px solid #E6ECE5;font-size:12px;color:#5A6B60;text-align:center;">
                            Bali Mesari Farm · Kelurahan Kesiman, Denpasar Timur<br>
                            Email konfirmasi check-in ini dikirim otomatis oleh sistem kami.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
