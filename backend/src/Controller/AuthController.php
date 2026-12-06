<?php

namespace App\Controller;

use App\Entity\DemoEmail;
use App\Entity\User;
use App\Mail\Mailer;
use App\Security\PasswordPolicy;
use App\Security\RateLimit;
use App\Service\EmailVerification;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** Sign-up, email verification and account endpoints. Sign-in is POST /api/auth/login (json_login firewall, throttled). */
final class AuthController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserPasswordHasherInterface $hasher,
        private readonly PasswordPolicy $passwords,
        private readonly EmailVerification $verification,
        private readonly Mailer $mailer,
        private readonly RateLimiterFactoryInterface $registerLimiter,
        private readonly RateLimiterFactoryInterface $verificationEmailLimiter,
        private readonly RateLimiterFactoryInterface $verifyEmailLimiter,
    ) {
    }

    /**
     * POST /api/auth/register {email, password, acceptTerms} -> 202 {status, message}
     *
     * Neutral response (no account enumeration): new and already-registered emails get the same
     * answer and the same work (the password is hashed either way, so timing matches too).
     * A new user gets a verification email; an existing user gets an "you already have an account"
     * email. Input errors (format, password policy, terms) are still reported: they don't depend on
     * whether the account exists. The user then signs in and opens the Demo inbox.
     */
    #[Route('/api/auth/register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        if ($tooMany = RateLimit::exceeded($this->registerLimiter->create($request->getClientIp()))) {
            return $tooMany;
        }
        $data = json_decode($request->getContent(), true) ?? [];
        $email = mb_strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');

        $errors = [];
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 180) {
            $errors['email'] = 'Enter a valid email address.';
        }
        if ($problem = $this->passwords->check($password, $email)) {
            $errors['password'] = $problem;
        }
        if (true !== ($data['acceptTerms'] ?? false)) {
            $errors['acceptTerms'] = 'You must accept the Terms and Privacy Policy.';
        }
        if ($errors) {
            return new JsonResponse(['error' => 'Please fix the highlighted fields.', 'details' => $errors], 422);
        }

        $user = new User($email, new \DateTimeImmutable());
        $user->setPassword($this->hasher->hashPassword($user, $password)); // only the hash is stored
        $existing = $this->em->getRepository(User::class)->findOneBy(['email' => $email]);
        if ($existing) {
            $this->mailer->send(
                $existing,
                'You already have an account',
                "Someone, possibly you, tried to create a new account with {$email}.

".
                "You already have an account with this address, so nothing was changed. Sign in instead.
".
                "If this wasn't you, you can ignore this email.",
                '/login',
                'Sign in',
            );
        } else {
            $this->em->persist($user);
            $this->em->flush();
            $this->verification->send($user);
        }

        return new JsonResponse([
            'status' => 'check_email',
            'message' => 'Thanks! If this email is new, your account is ready. Either way we sent you an email: sign in and open your Demo inbox.',
        ], 202);
    }

    /** POST /api/auth/verify-email {token} -> 200 {verified: true} | 400 (invalid, expired or already used) */
    #[Route('/api/auth/verify-email', methods: ['POST'])]
    public function verifyEmail(Request $request): JsonResponse
    {
        if ($tooMany = RateLimit::exceeded($this->verifyEmailLimiter->create($request->getClientIp()))) {
            return $tooMany;
        }
        $data = json_decode($request->getContent(), true) ?? [];
        if (!$this->verification->verify((string) ($data['token'] ?? ''))) {
            return new JsonResponse(['error' => 'This verification link is invalid, expired or already used. Request a new one from your account.'], 400);
        }

        return new JsonResponse(['verified' => true]);
    }

    /** POST /api/me/verification-email -> 202; sends a fresh link (older links stop working) */
    #[Route('/api/me/verification-email', methods: ['POST'])]
    public function resendVerification(#[CurrentUser] User $user): JsonResponse
    {
        if ($user->isEmailVerified()) {
            return new JsonResponse(['error' => 'Your email is already verified.'], 409);
        }
        if ($tooMany = RateLimit::exceeded($this->verificationEmailLimiter->create('user-'.$user->getId()))) {
            return $tooMany;
        }
        $this->verification->send($user);

        return new JsonResponse(['sent' => true], 202);
    }

    /** GET /api/me/inbox -> the current user's demo emails (newest first). Demo only: no real email is sent. */
    #[Route('/api/me/inbox', methods: ['GET'])]
    public function inbox(#[CurrentUser] User $user): JsonResponse
    {
        $emails = $this->em->getRepository(DemoEmail::class)->findBy(['user' => $user], ['id' => 'DESC'], 20);

        return new JsonResponse(['items' => array_map(static fn (DemoEmail $e) => $e->toArray(), $emails)]);
    }

    #[Route('/api/me', methods: ['GET'])]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse($this->serialize($user));
    }

    /**
     * DELETE /api/me {password}. Deletes the account and, via ON DELETE CASCADE,
     * its orders, keys, tokens and demo emails. The password is required again to prevent accidents or a stolen token.
     */
    #[Route('/api/me', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true) ?? [];
        if (!$this->hasher->isPasswordValid($user, (string) ($data['password'] ?? ''))) {
            return new JsonResponse(['error' => 'Incorrect password.', 'details' => ['password' => 'Incorrect password.']], 403);
        }

        $this->em->remove($user);
        $this->em->flush();

        return new JsonResponse(null, 204);
    }

    private function serialize(User $user): array
    {
        return [
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'emailVerified' => $user->isEmailVerified(),
            'createdAt' => $user->getCreatedAt()->format(DATE_ATOM),
        ];
    }
}
