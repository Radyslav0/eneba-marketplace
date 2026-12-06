<?php

namespace App\Service;

/** Business-rule failure with an HTTP status and optional per-field/per-item details for the client. */
final class OrderException extends \RuntimeException
{
    public function __construct(string $message, public readonly int $status, public readonly array $details = [])
    {
        parent::__construct($message);
    }
}
