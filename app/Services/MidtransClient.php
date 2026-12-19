<?php

namespace App\Services;

use Midtrans\Config;
use Midtrans\Snap;
use Midtrans\Transaction;

class MidtransClient
{
    public function configure(): void
    {
        Config::$serverKey = (string) config('midtrans.server_key');
        Config::$isProduction = (bool) config('midtrans.is_production', false);
        Config::$isSanitized = (bool) config('midtrans.is_sanitized', true);
        Config::$is3ds = (bool) config('midtrans.is_3ds', true);
        // Set explicit HTTP timeouts; keep CURLOPT_HTTPHEADER key present for midtrans-php ApiRequestor on PHP 8.2.
        Config::$curlOptions = [
            CURLOPT_HTTPHEADER => [],
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 15,
        ];
    }

    /**
     * @param  array<string, mixed>  $params
     */
    public function getSnapToken(array $params): string
    {
        $this->configure();

        return Snap::getSnapToken($params);
    }

    /**
     * @return array<string, mixed>
     */
    public function getStatus(string $orderId): array
    {
        $this->configure();

        return $this->normalizeResponse(Transaction::status($orderId));
    }

    /**
     * @return array<string, mixed>
     */
    public function cancelTransaction(string $orderId): array
    {
        $this->configure();

        return $this->normalizeResponse(Transaction::cancel($orderId));
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    public function refundTransaction(string $orderId, array $params): array
    {
        $this->configure();

        return $this->normalizeResponse(Transaction::refund($orderId, $params));
    }

    /**
     * @return array<string, mixed>
     */
    private function normalizeResponse(mixed $response): array
    {
        if (is_array($response)) {
            return $response;
        }

        if (is_object($response)) {
            return json_decode(json_encode($response, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        }

        return [];
    }
}
