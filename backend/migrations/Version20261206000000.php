<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * pg_trgm powers typo-tolerant search (similarity / word_similarity + GIN index).
 * Neon supports it out of the box.
 */
final class Version20261206000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Enable pg_trgm extension';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP EXTENSION IF EXISTS pg_trgm');
    }
}
