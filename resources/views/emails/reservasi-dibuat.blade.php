<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reservasi Dibuat — Bali Mesari Farm</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1C2A21;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F3;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DDE3DC;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="background-color:#1B6B33;padding:24px 24px 20px;color:#FFFFFF;">
                            <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">Bali Mesari Farm · Agrowisata Kesiman</p>
                            <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-weight:700;color:#FFFFFF;">Reservasi Anda Berhasil Dibuat</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;">
                            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
                                Halo <strong>{{ $namaPemesan }}</strong>,
                            </p>
                            <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#415247;">
                                Terima kasih telah melakukan reservasi kunjungan di <strong>Bali Mesari Farm</strong>. Kuota sesi Anda telah kami tahan. Silakan selesaikan pembayaran melalui Midtrans agar e-tiket langsung terbit otomatis.
                            </p>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAF7;border:1px solid #DDE3DC;border-radius:8px;margin-bottom:20px;">
                                <tr>
                                    <td style="padding:14px 16px;border-bottom:1px solid #E6ECE5;">
                                        <span style="font-size:12px;color:#5A6B60;display:block;">Kode Booking</span>
                                        <strong style="font-size:20px;color:#1B6B33;letter-spacing:0.5px;">{{ $kodeBooking }}</strong>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:12px 16px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.55;">
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Paket Wisata</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPaket }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Tanggal &amp; Sesi</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $tanggalKunjungan }} · {{ $sesiJam }} WITA</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Jumlah Pengunjung</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $jumlahPengunjung }} orang</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:10px 0 2px;border-top:1px solid #E6ECE5;color:#1C2A21;font-weight:700;">Total Tagihan</td>
                                                <td align="right" style="padding:10px 0 2px;border-top:1px solid #E6ECE5;font-size:16px;font-weight:700;color:#1B6B33;">{{ $totalTagihan }}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:4px 0 18px;">
                                        <a href="{{ $urlPembayaran }}" style="display:inline-block;background-color:#1B6B33;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:13px 26px;border-radius:8px;">
                                            Bayar Sekarang
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin:0;font-size:12px;line-height:1.6;color:#5A6B60;">
                                Jika tombol tidak berfungsi, salin tautan ini ke browser Anda:<br>
                                <a href="{{ $urlPembayaran }}" style="color:#1B6B33;word-break:break-all;">{{ $urlPembayaran }}</a>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="background-color:#F8FAF7;padding:14px 24px;border-top:1px solid #E6ECE5;font-size:12px;color:#5A6B60;text-align:center;">
                            Bali Mesari Farm · Kelurahan Kesiman, Denpasar Timur<br>
                            Email ini dikirim otomatis. Simpan kode booking Anda untuk cek status kunjungan.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
