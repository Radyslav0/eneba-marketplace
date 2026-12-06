<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** A message "sent" by the demo mailer: stored instead of delivered, shown in the Demo inbox. */
#[ORM\Entity]
#[ORM\Table(name: 'demo_email')]
#[ORM\Index(columns: ['user_id', 'created_at'])]
class DemoEmail
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    public function __construct(
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private User $user,
        #[ORM\Column(length: 180)] private string $recipient,
        #[ORM\Column(length: 200)] private string $subject,
        #[ORM\Column(type: 'text')] private string $body,
        /** Relative app path for the call-to-action button, e.g. /verify-email?token=... */
        #[ORM\Column(length: 500, nullable: true)] private ?string $actionPath = null,
        #[ORM\Column(length: 80, nullable: true)] private ?string $actionLabel = null,
    ) {
        $this->createdAt = new \DateTimeImmutable();
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'id' => $this->id, 'to' => $this->recipient, 'subject' => $this->subject, 'body' => $this->body,
            'actionPath' => $this->actionPath, 'actionLabel' => $this->actionLabel, 'sentAt' => $this->createdAt->format(DATE_ATOM),
        ];
    }
}
