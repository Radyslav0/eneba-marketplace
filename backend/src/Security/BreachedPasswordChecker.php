<?php

declare(strict_types=1);

namespace App\Security;

/** Answers "has this password appeared in a known data breach?" */
interface BreachedPasswordChecker
{
    public function isBreached(string $password): bool;
}
