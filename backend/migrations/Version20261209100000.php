<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/** Last stored ECB reference rates (fallback when the feed is down). Written by hand: diff would drop the trigram index. */
final class Version20261209100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'exchange_rate: last known EUR reference rate per currency';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE exchange_rate (currency VARCHAR(3) NOT NULL, rate_micros BIGINT NOT NULL, rate_date DATE NOT NULL, fetched_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, PRIMARY KEY (currency))');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE exchange_rate');
    }
}
