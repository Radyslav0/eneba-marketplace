<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * One-time email verification token. Only the SHA-256 of the token is stored: a database leak
 * doesn't reveal usable links. (SHA-256 rather than bcrypt is fine here: the token has 256 bits
 * of randomness, so it can't be brute-forced from its hash.) Single use (usedAt), 24h expiry.
 */
#[ORM\Entity]
#[ORM\Table(name: 'email_verification_token')]
class EmailVerificationToken
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $usedAt = null;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    public function __construct(
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private User $user,
        #[ORM\Column(length: 64, unique: true)] private string $tokenHash,
        #[ORM\Column] private \DateTimeImmutable $expiresAt,
    ) {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }
    public function getUser(): User { return $this->user; }
    public function getExpiresAt(): \DateTimeImmutable { return $this->expiresAt; }
    public function getUsedAt(): ?\DateTimeImmutable { return $this->usedAt; }
}
