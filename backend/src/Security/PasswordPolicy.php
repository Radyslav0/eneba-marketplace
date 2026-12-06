<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Password rules following NIST SP 800-63B (section 3.1.1.2): length over composition.
 *  - 12 to 128 characters (Unicode code points); all characters, including spaces, allowed
 *  - no composition rules ("one digit, one symbol..."): they push users to predictable patterns
 *  - reject known-bad passwords: a bundled top-10k common list (also with trailing digits/symbols
 *    stripped and as a repeated word), trivial repetition, the email's name, and breached
 *    passwords via HIBP (k-anonymity, fails open)
 */
final class PasswordPolicy
{
    public const MIN_LENGTH = 12;
    public const MAX_LENGTH = 128;

    /** @var array<string, true>|null loaded lazily, lowercased */
    private ?array $common = null;

    public function __construct(
        private readonly BreachedPasswordChecker $breaches,
        #[Autowire('%kernel.project_dir%/resources/common-passwords.txt')] private readonly string $commonListPath,
    ) {
    }

    /** @return string|null the first problem in user-facing words, or null if the password is acceptable */
    public function check(string $password, string $email): ?string
    {
        $length = mb_strlen($password);
        if ($length < self::MIN_LENGTH) {
            return sprintf('Use at least %d characters (you have %d). A few unrelated words work well.', self::MIN_LENGTH, $length);
        }
        if ($length > self::MAX_LENGTH) {
            return sprintf('Use at most %d characters.', self::MAX_LENGTH);
        }

        $lower = mb_strtolower($password);
        foreach ($this->emailNameParts($email) as $part) {
            if (str_contains($lower, $part)) {
                return 'Don\'t use your email name in your password.';
            }
        }
        if (1 === count(array_unique(mb_str_split($lower)))) {
            return 'Don\'t repeat a single character.';
        }
        if ($this->isCommon($lower)) {
            return 'This password is too common and easy to guess. Choose something less predictable.';
        }
        if ($this->breaches->isBreached($password)) {
            return 'This password has appeared in a known data breach. Please choose a different one.';
        }

        return null;
    }

    private function isCommon(string $lower): bool
    {
        $this->common ??= array_fill_keys(file($this->commonListPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [], true);

        // As-is, with trailing digits/symbols removed ("password2024!"), and as a repeated word ("qwertyqwerty")
        $base = preg_replace('/[\d\W_]+$/u', '', $lower) ?? $lower;
        $candidates = [$lower, $base];
        if (preg_match('/^(.+?)\1+$/u', $base, $m)) {
            $candidates[] = $m[1];
        }
        foreach ($candidates as $c) {
            if ('' !== $c && isset($this->common[$c]) && mb_strlen($c) >= 4) {
                return true;
            }
        }

        return $lower !== $base && '' === $base; // only digits/symbols, e.g. "123456789012"
    }

    /** "john.smith+shop@example.com" -> ["john.smith+shop", "john", "smith", "shop"] (parts of 3+ chars) */
    private function emailNameParts(string $email): array
    {
        $local = mb_strtolower(explode('@', $email)[0]);
        $parts = array_merge([$local], preg_split('/[._+\-]+/', $local) ?: []);

        return array_values(array_unique(array_filter($parts, static fn (string $p) => mb_strlen($p) >= 3)));
    }
}
