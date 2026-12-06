<?php

declare(strict_types=1);

namespace App\Tests\Unit;

use App\Security\BreachedPasswordChecker;
use App\Security\PasswordPolicy;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PasswordPolicyTest extends TestCase
{
    private function policy(bool $breached = false): PasswordPolicy
    {
        $checker = new class($breached) implements BreachedPasswordChecker {
            public function __construct(private bool $breached) {}
            public function isBreached(string $password): bool { return $this->breached; }
        };

        return new PasswordPolicy($checker, dirname(__DIR__, 2).'/resources/common-passwords.txt');
    }

    #[DataProvider('acceptable')]
    public function testAcceptsLongUncommonPasswords(string $password): void
    {
        self::assertNull($this->policy()->check($password, 'john.smith@example.com'));
    }

    public static function acceptable(): iterable
    {
        yield 'passphrase with spaces' => ['violet lantern orbit 73'];
        yield 'no composition rules needed' => ['lowercaseonlybutlong'];
        yield 'unicode counts per character' => ['žalias kalnų šuo'];
        yield 'exactly 12' => ['qz8!mtr2pw#k'];
        yield 'exactly 128' => [str_repeat('ab3', 42).'xy'];
    }

    #[DataProvider('rejected')]
    public function testRejects(string $password, string $expectedFragment): void
    {
        $problem = $this->policy()->check($password, 'john.smith@example.com');

        self::assertNotNull($problem);
        self::assertStringContainsString($expectedFragment, $problem);
    }

    public static function rejected(): iterable
    {
        yield 'too short' => ['Sh0rt!pass', 'at least 12'];
        yield '11 characters' => ['abcdefghijk', 'at least 12'];
        yield 'too long' => [str_repeat('a1', 65), 'at most 128'];
        yield 'contains email name' => ['my-JOHN-secret-phrase', 'email name'];
        yield 'contains email name part' => ['ilovesmithsongs', 'email name'];
        yield 'single repeated char' => ['aaaaaaaaaaaaaa', 'repeat'];
        yield 'common word + digits' => ['password123456', 'too common'];
        yield 'common word + symbols' => ['qwerty!!!!!!!!', 'too common'];
        yield 'common word repeated' => ['qwertyqwerty', 'too common'];
        yield 'only digits' => ['123456789012', 'too common'];
    }

    public function testRejectsBreachedPassword(): void
    {
        self::assertStringContainsString('data breach', (string) $this->policy(breached: true)->check('violet lantern orbit 73', 'a@example.com'));
    }

    public function testShortEmailNameIsNotMatched(): void
    {
        // "jo" is too short to be meaningful; otherwise almost every password would be rejected
        self::assertNull($this->policy()->check('enjoy the long journey', 'jo@example.com'));
    }
}
