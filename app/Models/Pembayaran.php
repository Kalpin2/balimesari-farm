<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pembayaran extends Model
{
    public const METODE_MIDTRANS = 'midtrans';

    protected $table = 'pembayaran';

    protected $primaryKey = 'id_pembayaran';

    public $timestamps = false;

    protected $fillable = [
        'id_pemesanan',
        'metode',
        'jumlah_bayar',
        'waktu_bayar',
        'bukti_bayar',
        'snap_token',
        'midtrans_order_id',
        'midtrans_transaction_id',
        'payment_type',
        'paid_at',
        'refunded_at',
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
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
            'refund_requested_at' => 'datetime',
        ];
    }

    public function isMidtrans(): bool
    {
        return $this->metode === self::METODE_MIDTRANS || ! empty($this->midtrans_order_id);
    }

    public function isPaid(): bool
    {
        return in_array($this->status, ['paid', 'verified', 'partially_refunded'], true);
    }

    public function isPending(): bool
    {
        return in_array($this->status, ['pending', 'menunggu'], true);
    }

    public function isRefundRequested(): bool
    {
        return $this->status === 'refund_requested';
    }

    public function pemesanan()
    {
        return $this->belongsTo(Pemesanan::class, 'id_pemesanan', 'id_pemesanan');
    }
}
