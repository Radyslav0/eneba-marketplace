<?php

declare(strict_types=1);

namespace App\Mail;

use App\Entity\User;

/**
 * Outgoing email abstraction. The app only talks to this interface, so a real provider
 * (e.g. a Symfony Mailer transport) can replace DemoInboxMailer without touching callers.
 */
interface Mailer
{
    public function send(User $to, string $subject, string $body, ?string $actionPath = null, ?string $actionLabel = null): void;
}
