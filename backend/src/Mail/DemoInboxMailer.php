<?php

declare(strict_types=1);

namespace App\Mail;

use App\Entity\DemoEmail;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;

/** Demo only: nothing is delivered. Messages are stored and shown on the user's "Demo inbox" page. */
final class DemoInboxMailer implements Mailer
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function send(User $to, string $subject, string $body, ?string $actionPath = null, ?string $actionLabel = null): void
    {
        $this->em->persist(new DemoEmail($to, $to->getEmail(), $subject, $body, $actionPath, $actionLabel));
        $this->em->flush();
    }
}
