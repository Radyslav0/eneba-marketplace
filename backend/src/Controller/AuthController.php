<?php

namespace App\Controller;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** Sign-up and account endpoints. Sign-in is POST /api/auth/login (json_login firewall). */
final class AuthController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserPasswordHasherInterface $hasher,
        private readonly JWTTokenManagerInterface $jwt,
    ) {
    }

    /** POST /api/auth/register {email, password, acceptTerms} -> 201 {token, user} (signed in right away) */
    #[Route('/api/auth/register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true) ?? [];
        $email = mb_strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');

        $errors = [];
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 180) {
            $errors['email'] = 'Enter a valid email address.';
        }
        if (mb_strlen($password) < 8 || mb_strlen($password) > 4096) {
            $errors['password'] = 'Password must be at least 8 characters.';
        }
        if (true !== ($data['acceptTerms'] ?? false)) {
            $errors['acceptTerms'] = 'You must accept the Terms and Privacy Policy.';
        }
        if (!$errors && $this->em->getRepository(User::class)->findOneBy(['email' => $email])) {
            $errors['email'] = 'An account with this email already exists.';
        }
        if ($errors) {
            return new JsonResponse(['error' => 'Please fix the highlighted fields.', 'details' => $errors], 422);
        }

        $user = new User($email, new \DateTimeImmutable());
        $user->setPassword($this->hasher->hashPassword($user, $password));
        $this->em->persist($user);
        $this->em->flush();

        return new JsonResponse(['token' => $this->jwt->create($user), 'user' => $this->serialize($user)], 201);
    }

    #[Route('/api/me', methods: ['GET'])]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse($this->serialize($user));
    }

    /**
     * DELETE /api/me {password}. Deletes the account and, via ON DELETE CASCADE,
     * its orders and keys. The password is required again to prevent accidents or a stolen token.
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
        return ['id' => $user->getId(), 'email' => $user->getEmail(), 'createdAt' => $user->getCreatedAt()->format(DATE_ATOM)];
    }
}
