<?php

namespace App\Controller;

use App\Service\ExchangeRates;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

final class RatesController
{
    public function __construct(private readonly ExchangeRates $rates)
    {
    }

    /**
     * GET /api/rates -> {base: "EUR", scale: 1000000, date, source, rates: {EUR: 1000000, USD: 1082300, ...}}
     * 1 EUR = rates[X] / scale units of X. For display only: everything is charged in EUR.
     */
    #[Route('/api/rates', methods: ['GET'])]
    public function index(): JsonResponse
    {
        $response = new JsonResponse($this->rates->current());
        $response->setPublic();
        $response->setMaxAge(3600);

        return $response;
    }
}
