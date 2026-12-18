<?php

namespace App\Services;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

class QrCodePngGenerator
{
    /**
     * Generate raw PNG binary bytes locally for a QR code payload.
     */
    public function generate(string $payload): string
    {
        $options = new QROptions([
            'outputInterface' => QRGdImagePNG::class,
            'outputBase64' => false,
            'scale' => 8,
            'quietzoneSize' => 2,
            'eccLevel' => EccLevel::M,
        ]);

        return (string) (new QRCode($options))->render($payload);
    }
}
