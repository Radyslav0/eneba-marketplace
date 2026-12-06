<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Data migration: adds the category-icon row to the homepage layout of an already
 * seeded database (production). On a fresh DB home_block is empty here and the seed
 * command creates the full layout, so this is a no-op then.
 */
final class Version20261206230000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add category_nav homepage block';
    }

    public function up(Schema $schema): void
    {
        $this->addSql("UPDATE home_block SET position = position + 1 WHERE position >= 2 AND NOT EXISTS (SELECT 1 FROM home_block WHERE source = 'categories')");
        $this->addSql("INSERT INTO home_block (type, source, title, position) SELECT 'category_nav', 'categories', NULL, 2 WHERE EXISTS (SELECT 1 FROM home_block) AND NOT EXISTS (SELECT 1 FROM home_block WHERE source = 'categories')");
    }

    public function down(Schema $schema): void
    {
        $this->addSql("DELETE FROM home_block WHERE source = 'categories'");
        $this->addSql('UPDATE home_block SET position = position - 1 WHERE position > 2');
    }
}
