<?php

namespace App\Controller;

use App\Security\RateLimit;
use App\Entity\Order;
use App\Entity\OrderItem;
use App\Entity\User;
use App\Enum\OrderStatus;
use App\Service\OrderException;
use App\Service\OrderService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/** All routes require a signed-in user (access_control ^/api/orders). */
#[Route('/api/orders')]
final class OrderController
{
    public function __construct(
        private readonly RateLimiterFactoryInterface $paymentLimiter,
        private readonly OrderService $orders,
        private readonly EntityManagerInterface $em,
    ) {
    }

    #[Route('', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        $this->orders->expireStale();
        $orders = $this->em->getRepository(Order::class)->findBy(['user' => $user], ['createdAt' => 'DESC', 'id' => 'DESC']);

        return new JsonResponse(['items' => array_map(fn (Order $o) => $this->serialize($o, withKeys: false), $orders)]);
    }

    /** POST /api/orders {items: [{offerId, quantity}]} -> 201 pending order with final, server-computed total */
    #[Route('', methods: ['POST'])]
    public function create(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true) ?? [];
        try {
            $order = $this->orders->create($user, $data['items'] ?? null);
        } catch (OrderException $e) {
            return $this->error($e);
        }

        return new JsonResponse($this->serialize($order), 201);
    }

    #[Route('/{id<\d+>}', methods: ['GET'])]
    public function show(#[CurrentUser] User $user, int $id): JsonResponse
    {
        $this->orders->expireStale();

        return new JsonResponse($this->serialize($this->findOwned($user, $id)));
    }

    /** POST /api/orders/{id}/pay {cardNumber, expiry, cvc} -> paid order with keys */
    #[Route('/{id<\d+>}/pay', methods: ['POST'])]
    public function pay(#[CurrentUser] User $user, int $id, Request $request): JsonResponse
    {
        if ($tooMany = RateLimit::exceeded($this->paymentLimiter->create('user-'.$user->getId()))) {
            return $tooMany;
        }
        $order = $this->findOwned($user, $id);
        $card = json_decode($request->getContent(), true) ?? [];
        try {
            $order = $this->orders->pay($order, is_array($card) ? $card : []);
        } catch (OrderException $e) {
            return $this->error($e);
        }

        return new JsonResponse($this->serialize($order));
    }

    /** 404 (not 403) for other users' orders, so order ids can't be probed */
    private function findOwned(User $user, int $id): Order
    {
        $order = $this->em->find(Order::class, $id);
        if (!$order || $order->getUser()->getId() !== $user->getId()) {
            throw new NotFoundHttpException('Order not found');
        }

        return $order;
    }

    private function error(OrderException $e): JsonResponse
    {
        return new JsonResponse(['error' => $e->getMessage(), 'details' => $e->details ?: null], $e->status);
    }

    private function serialize(Order $order, bool $withKeys = true): array
    {
        $paid = OrderStatus::Paid === $order->getStatus();

        return [
            'id' => $order->getId(),
            'status' => $order->getStatus()->value,
            'currency' => 'EUR',
            // No hidden fees: the breakdown is explicit and fees are zero in this demo
            'subtotalCents' => $order->getTotalCents(),
            'feesCents' => 0,
            'totalCents' => $order->getTotalCents(),
            'createdAt' => $order->getCreatedAt()->format(DATE_ATOM),
            'paidAt' => $order->getPaidAt()?->format(DATE_ATOM),
            // Unpaid orders expire; the checkout page shows the deadline
            'expiresAt' => OrderStatus::Pending === $order->getStatus()
                ? $order->getCreatedAt()->modify(sprintf('+%d minutes', OrderService::PENDING_TTL_MINUTES))->format(DATE_ATOM) : null,
            'items' => array_map(static fn (OrderItem $i) => [
                'id' => $i->getId(),
                'productName' => $i->getProductName(),
                'productSlug' => $i->getProductSlug(),
                'sellerName' => $i->getSellerName(),
                'platformName' => $i->getPlatformName(),
                'regionName' => $i->getRegionName(),
                'unitPriceCents' => $i->getUnitPriceCents(),
                'quantity' => $i->getQuantity(),
                'lineTotalCents' => $i->getLineTotalCents(),
                // Keys exist only after payment and are only sent with the order detail
                'keys' => $withKeys && $paid ? $i->getKeys()->map(static fn ($k) => $k->getCode())->getValues() : [],
            ], $order->getSortedItems()),
        ];
    }
}
