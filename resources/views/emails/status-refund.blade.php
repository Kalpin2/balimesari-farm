<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Status Refund — Bali Mesari Farm</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1C2A21;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6F3;padding:24px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DDE3DC;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="background-color:{{ $disetujui ? '#1B6B33' : '#9B2C2C' }};padding:24px 24px 20px;color:#FFFFFF;">
                            <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">Bali Mesari Farm · Informasi Refund</p>
                            <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;font-weight:700;color:#FFFFFF;">
                                {{ $disetujui ? 'Pengajuan Refund Anda Disetujui' : 'Pengajuan Refund Anda Ditolak' }}
                            </h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;">
                            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
                                Halo <strong>{{ $namaPemesan }}</strong>,
                            </p>
                            @if ($disetujui)
                                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#415247;">
                                    Pengembalian dana (refund) untuk reservasi <strong>{{ $kodeBooking }}</strong> telah diproses melalui Midtrans. E-tiket terkait telah dibatalkan dan kuota sesi telah dikembalikan.
                                </p>
                            @else
                                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#415247;">
                                    Mohon maaf, pengajuan refund untuk reservasi <strong>{{ $kodeBooking }}</strong> tidak dapat disetujui oleh pengelola. E-tiket Anda <strong>tetap aktif</strong> dan masih dapat digunakan sesuai jadwal kunjungan.
                                </p>
                            @endif

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAF7;border:1px solid #DDE3DC;border-radius:8px;margin-bottom:20px;">
                                <tr>
                                    <td style="padding:14px 16px;">
                                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.55;">
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Kode Booking</td>
                                                <td align="right" style="padding:4px 0;font-weight:700;color:#1C2A21;">{{ $kodeBooking }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Paket Wisata</td>
                                                <td align="right" style="padding:4px 0;font-weight:600;color:#1C2A21;">{{ $namaPaket }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Nominal</td>
                                                <td align="right" style="padding:4px 0;font-weight:700;color:#1C2A21;">{{ $totalTagihan }}</td>
                                            </tr>
                                            <tr>
                                                <td style="padding:4px 0;color:#5A6B60;">Status</td>
                                                <td align="right" style="padding:4px 0;font-weight:700;color:{{ $disetujui ? '#1B6B33' : '#9B2C2C' }};">
                                                    {{ $disetujui ? 'DANA DIKEMBALIKAN' : 'DITOLAK (E-TIKET TETAP AKTIF)' }}
                                                </td>
                                            </tr>
                                        </table>

                                        @if (! empty($catatan))
                                            <div style="margin-top:12px;padding-top:10px;border-top:1px solid #E6ECE5;">
                                                <span style="display:block;font-size:12px;color:#5A6B60;margin-bottom:4px;">
                                                    {{ $disetujui ? 'Catatan / Alasan Refund:' : 'Alasan Penolakan dari Admin:' }}
                                                </span>
                                                <p style="margin:0;font-size:14px;color:#1C2A21;line-height:1.5;">{{ $catatan }}</p>
                                            </div>
                                        @endif
                                    </td>
                                </tr>
                            </table>

                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding:0 0 18px;">
                                        <a href="{{ $urlCek }}" style="display:inline-block;background-color:#1B6B33;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:12px 24px;border-radius:8px;">
                                            Cek Status Reservasi
                                        </a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="background-color:#F8FAF7;padding:14px 24px;border-top:1px solid #E6ECE5;font-size:12px;color:#5A6B60;text-align:center;">
                            Bali Mesari Farm · Kelurahan Kesiman, Denpasar Timur<br>
                            Email ini dikirim otomatis oleh sistem Bali Mesari Farm.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
