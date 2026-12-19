<?php

namespace App\Models;

use App\Services\BookingStateMachine;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Pembayaran extends Model
{
    use SoftDeletes;
    public const METODE_MIDTRANS = 'midtrans';

    protected $table = 'pembayaran';

    protected $primaryKey = 'id_pembayaran';

    public $timestamps = false;

    protected $fillable = [
        'id_pemesanan',
        'metode',
        'jumlah_bayar',
        'waktu_bayar',
        'expired_at',
        'bukti_bayar',
        'snap_token',
        'midtrans_order_id',
        'midtrans_transaction_id',
        'payment_type',
        'paid_at',
        'refunded_at',
        'refund_amount',
        'refund_reason',
        'refund_requested_at',
        'refund_rejected_reason',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'jumlah_bayar' => 'decimal:2',
            'waktu_bayar' => 'datetime',
            'expired_at' => 'datetime',
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
            'refund_amount' => 'decimal:2',
            'refund_requested_at' => 'datetime',
        ];
    }

    public function isMidtrans(): bool
    {
        return $this->metode === self::METODE_MIDTRANS || ! empty($this->midtrans_order_id);
    }

    public function isPaid(): bool
    {
        return in_array($this->status, [
            BookingStateMachine::PAY_PAID,
            BookingStateMachine::PAY_VERIFIED,
            BookingStateMachine::PAY_PARTIALLY_REFUNDED,
        ], true);
    }

    public function isPaidOrRefunding(): bool
    {
        return BookingStateMachine::isPaidOrRefunding($this->status);
    }

    public function isRefundBlockedForCancel(): bool
    {
        return BookingStateMachine::isRefundBlockedForCancel($this->status);
    }

    public function isPending(): bool
    {
        return in_array($this->status, [
            BookingStateMachine::PAY_PENDING,
            BookingStateMachine::PAY_MENUNGGU,
        ], true);
    }

    public function isRefundRequested(): bool
    {
        return $this->status === BookingStateMachine::PAY_REFUND_REQUESTED;
    }

    public function attempts()
    {
        return $this->hasMany(PaymentAttempt::class, 'id_pembayaran', 'id_pembayaran');
    }

    public function pemesanan()
    {
        return $this->belongsTo(Pemesanan::class, 'id_pemesanan', 'id_pemesanan')->withTrashed();
    }
}
