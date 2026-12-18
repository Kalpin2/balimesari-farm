<?php

namespace App\Exceptions;

use RuntimeException;

class MidtransApiException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly int $httpStatus = 422,
        ?\Throwable $previous = null
    ) {
        parent::__construct($message, $httpStatus, $previous);
    }
}
