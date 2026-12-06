<?php

namespace App\EventListener;

use Psr\Log\LoggerInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Every error under /api becomes JSON: {"error": "...", "details"?: {...}}.
 * Unexpected errors are logged and hidden behind a generic message.
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -10)]
final class ApiExceptionListener
{
    public function __construct(private readonly LoggerInterface $logger)
    {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }
        $e = $event->getThrowable();

        if ($e instanceof HttpExceptionInterface) {
            // Router messages contain the full URL/host: replace them with a generic one
            $message = str_starts_with($e->getMessage(), 'No route found') ? 'Not found' : ($e->getMessage() ?: 'Request failed');
            $response = new JsonResponse(['error' => $message], $e->getStatusCode(), $e->getHeaders());
        } else {
            $this->logger->error($e->getMessage(), ['exception' => $e]);
            $response = new JsonResponse(['error' => 'Internal server error'], 500);
        }
        $event->setResponse($response);
    }
}
