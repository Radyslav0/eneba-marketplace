<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\EmailVerificationToken;
use App\Entity\User;
use App\Mail\Mailer;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Clock\ClockInterface;

/**
 * Token-based email verification: random 256-bit token, only its SHA-256 stored,
 * valid 24 hours, single use. Sending a new link invalidates the older unused ones.
 */
final class EmailVerification
{
    public const TTL = '+24 hours';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly Mailer $mailer,
        private readonly ClockInterface $clock,
    ) {
    }

    public function send(User $user): void
    {
        $now = $this->clock->now();
        $conn = $this->em->getConnection();
        // Invalidate older unused links: only the newest one works
        $conn->executeStatement('UPDATE email_verification_token SET used_at = :now WHERE user_id = :u AND used_at IS NULL', [
            'now' => $now->format('Y-m-d H:i:s'), 'u' => $user->getId(),
        ]);

        $token = bin2hex(random_bytes(32));
        $this->em->persist(new EmailVerificationToken($user, hash('sha256', $token), $now->modify(self::TTL)));
        $this->em->flush();

        $this->mailer->send(
            $user,
            'Confirm your email address',
            "Hi,\n\nPlease confirm that {$user->getEmail()} is your email address so you can check out.\n".
            "The link is valid for 24 hours and can be used once.\n\nIf you didn't create an account, you can ignore this email.",
            '/verify-email?token='.$token,
            'Verify email address',
        );
    }

    /**
     * Consumes the token atomically (one UPDATE ... WHERE used_at IS NULL AND not expired), so two
     * concurrent requests with the same token can't both succeed.
     *
     * @return bool true if the email is now verified
     */
    public function verify(string $token): bool
    {
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
            return false;
        }
        $now = $this->clock->now()->format('Y-m-d H:i:s');
        $conn = $this->em->getConnection();
        $userId = $conn->fetchOne(
            'UPDATE email_verification_token SET used_at = :now
             WHERE token_hash = :hash AND used_at IS NULL AND expires_at > :now
             RETURNING user_id',
            ['now' => $now, 'hash' => hash('sha256', $token)],
        );
        if (false === $userId) {
            return false;
        }
        $conn->executeStatement('UPDATE users SET email_verified_at = COALESCE(email_verified_at, :now) WHERE id = :id', ['now' => $now, 'id' => $userId]);

        return true;
    }
}
