<?php

namespace App\Controller;

use App\Service\AccessCodeService;
use App\Service\Throttle;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * POST /api/auth/forgot-code {identifiant} (public) : l'utilisateur qui a
 * perdu son code prévient ses responsables, qui lui posent un code
 * provisoire. La réponse est toujours la même, que le compte existe ou non :
 * ce formulaire ne doit pas servir d'annuaire des comptes.
 */
class ForgotCodeController
{
    public const MESSAGE = 'Demande transmise. Si ce compte existe, votre responsable est prévenu et vous communiquera un code provisoire.';

    public function __construct(
        private readonly AccessCodeService $codes,
        private readonly Throttle $throttle,
    ) {
    }

    #[Route('/api/auth/forgot-code', name: 'auth_forgot_code', methods: ['POST'])]
    public function __invoke(Request $request): JsonResponse
    {
        // Même limite que la connexion : 5 demandes par adresse IP, puis 15 minutes d'attente.
        $cle = 'forgot-code|'.($request->getClientIp() ?? '-');
        if ($this->throttle->estBloque($cle)) {
            return new JsonResponse(['message' => 'Trop de demandes. Réessayez dans 15 minutes.'], Response::HTTP_TOO_MANY_REQUESTS);
        }
        $this->throttle->echec($cle);

        $body = json_decode((string) $request->getContent(), true);
        $identifier = \is_array($body) ? trim((string) ($body['identifier'] ?? '')) : '';
        if ('' === $identifier) {
            return new JsonResponse(['message' => 'Saisissez votre téléphone ou votre email.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $this->codes->demander($identifier);

        return new JsonResponse(['message' => self::MESSAGE], Response::HTTP_ACCEPTED);
    }
}
