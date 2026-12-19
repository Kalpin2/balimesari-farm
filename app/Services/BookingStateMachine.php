<?php

namespace App\Services;

use App\Exceptions\MidtransApiException;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;

/**
 * Single source of truth for allowed status transitions and cross-entity guards.
 */
class BookingStateMachine
{
    public const PEMESANAN_MENUNGGU = 'menunggu';

    public const PEMESANAN_LUNAS = 'lunas';

    public const PEMESANAN_BATAL = 'batal';

    public const PAY_MENUNGGU = 'menunggu';

    public const PAY_PENDING = 'pending';

    public const PAY_VERIFIED = 'verified';

    public const PAY_PAID = 'paid';

    public const PAY_PARTIALLY_REFUNDED = 'partially_refunded';

    public const PAY_REFUND_REQUESTED = 'refund_requested';

    public const PAY_REFUND_PROCESSING = 'refund_processing';

    public const PAY_REFUNDED = 'refunded';

    public const PAY_DITOLAK = 'ditolak';

    public const PAY_EXPIRED = 'expired';

    public const PAY_CANCELLED = 'cancelled';

    public const TIKET_AKTIF = 'aktif';

    public const TIKET_DIGUNAKAN = 'digunakan';

    public const TIKET_BATAL = 'batal';

    /** @var array<string, list<string>> */
    public const PEMESANAN_TRANSITIONS = [
        self::PEMESANAN_MENUNGGU => [self::PEMESANAN_MENUNGGU, self::PEMESANAN_LUNAS, self::PEMESANAN_BATAL],
        self::PEMESANAN_LUNAS => [self::PEMESANAN_LUNAS, self::PEMESANAN_BATAL],
        self::PEMESANAN_BATAL => [self::PEMESANAN_BATAL],
    ];

    /** @var array<string, list<string>> */
    public const PEMBAYARAN_TRANSITIONS = [
        self::PAY_MENUNGGU => [self::PAY_MENUNGGU, self::PAY_VERIFIED, self::PAY_DITOLAK, self::PAY_EXPIRED, self::PAY_CANCELLED],
        self::PAY_PENDING => [self::PAY_PENDING, self::PAY_PAID, self::PAY_EXPIRED, self::PAY_CANCELLED],
        self::PAY_VERIFIED => [self::PAY_VERIFIED],
        self::PAY_PAID => [self::PAY_PAID, self::PAY_REFUND_REQUESTED, self::PAY_REFUND_PROCESSING, self::PAY_PARTIALLY_REFUNDED, self::PAY_REFUNDED],
        self::PAY_REFUND_REQUESTED => [self::PAY_REFUND_REQUESTED, self::PAY_PAID, self::PAY_REFUND_PROCESSING, self::PAY_PARTIALLY_REFUNDED, self::PAY_REFUNDED],
        self::PAY_REFUND_PROCESSING => [self::PAY_REFUND_PROCESSING, self::PAY_PAID, self::PAY_REFUND_REQUESTED, self::PAY_PARTIALLY_REFUNDED, self::PAY_REFUNDED],
        self::PAY_PARTIALLY_REFUNDED => [self::PAY_PARTIALLY_REFUNDED, self::PAY_REFUND_PROCESSING, self::PAY_REFUNDED],
        self::PAY_REFUNDED => [self::PAY_REFUNDED],
        self::PAY_DITOLAK => [self::PAY_DITOLAK],
        self::PAY_EXPIRED => [self::PAY_EXPIRED, self::PAY_REFUNDED],
        self::PAY_CANCELLED => [self::PAY_CANCELLED, self::PAY_REFUNDED],
    ];

    /** @var array<string, list<string>> */
    public const TIKET_TRANSITIONS = [
        self::TIKET_AKTIF => [self::TIKET_AKTIF, self::TIKET_DIGUNAKAN, self::TIKET_BATAL],
        self::TIKET_DIGUNAKAN => [self::TIKET_DIGUNAKAN],
        self::TIKET_BATAL => [self::TIKET_BATAL],
    ];

    public static function canTransitionPemesanan(string $from, string $to): bool
    {
        return in_array($to, self::PEMESANAN_TRANSITIONS[$from] ?? [], true);
    }

    public static function canTransitionPembayaran(string $from, string $to): bool
    {
        return in_array($to, self::PEMBAYARAN_TRANSITIONS[$from] ?? [], true);
    }

    public static function canTransitionTiket(string $from, string $to): bool
    {
        return in_array($to, self::TIKET_TRANSITIONS[$from] ?? [], true);
    }

    public static function assertPemesananTransition(string $from, string $to): void
    {
        if (! self::canTransitionPemesanan($from, $to)) {
            throw new MidtransApiException("Transisi status reservasi dari '{$from}' ke '{$to}' tidak diizinkan.", 422);
        }
    }

    public static function assertPembayaranTransition(string $from, string $to): void
    {
        if (! self::canTransitionPembayaran($from, $to)) {
            throw new MidtransApiException("Transisi status pembayaran dari '{$from}' ke '{$to}' tidak diizinkan.", 422);
        }
    }

    public static function assertTiketTransition(string $from, string $to): void
    {
        if (! self::canTransitionTiket($from, $to)) {
            throw new MidtransApiException("Transisi status tiket dari '{$from}' ke '{$to}' tidak diizinkan.", 422);
        }
    }

    public static function isPaidOrRefunding(?string $status): bool
    {
        return in_array($status, [
            self::PAY_PAID,
            self::PAY_VERIFIED,
            self::PAY_PARTIALLY_REFUNDED,
            self::PAY_REFUND_REQUESTED,
            self::PAY_REFUND_PROCESSING,
            self::PAY_REFUNDED,
        ], true);
    }

    public static function isRefundBlockedForCancel(?string $status): bool
    {
        return in_array($status, [
            self::PAY_REFUND_REQUESTED,
            self::PAY_REFUND_PROCESSING,
            self::PAY_PARTIALLY_REFUNDED,
            self::PAY_REFUNDED,
        ], true);
    }

    public static function isTerminalClosedPayment(?string $status): bool
    {
        return in_array($status, [
            self::PAY_CANCELLED,
            self::PAY_EXPIRED,
            self::PAY_REFUNDED,
            self::PAY_DITOLAK,
        ], true);
    }

    /**
     * Decision #5 (Opsi A): Block soft-delete & forceDelete for financial/active bookings.
     */
    public static function canDeleteOrForceDelete(Pemesanan $pemesanan, ?Pembayaran $pembayaran, bool $hasUsedTicket = false): bool
    {
        if ($hasUsedTicket) {
            return false;
        }

        if ($pemesanan->status === self::PEMESANAN_LUNAS) {
            return false;
        }

        if ($pembayaran) {
            if (self::isPaidOrRefunding($pembayaran->status)) {
                return false;
            }

            if (
                $pembayaran->isMidtrans()
                && ($pembayaran->status === self::PAY_PENDING || ! empty($pembayaran->midtrans_transaction_id))
            ) {
                return false;
            }
        }

        return true;
    }

    /**
     * Unified QR visibility check shared across /cek and /tiket/{kode}.
     */
    public static function isQrAccessible(Pemesanan $pemesanan, ?Pembayaran $pembayaran, ?Tiket $tiket): bool
    {
        if ($pemesanan->status !== self::PEMESANAN_LUNAS) {
            return false;
        }

        if (! $tiket || $tiket->trashed() || $tiket->status === self::TIKET_BATAL) {
            return false;
        }

        if ($pembayaran && ! $pembayaran->trashed()) {
            return in_array($pembayaran->status, [
                self::PAY_PAID,
                self::PAY_VERIFIED,
                self::PAY_PARTIALLY_REFUNDED,
            ], true);
        }

        return true;
    }
}
