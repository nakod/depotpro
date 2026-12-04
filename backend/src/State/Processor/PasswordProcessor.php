<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\PasswordInput;
use App\Entity\User;
use App\Service\AccessCodeService;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;

/**
 * PATCH /api/me/password : l'utilisateur choisit son code personnel
 * (première connexion, après réinitialisation, ou depuis Mon compte).
 *
 * @implements ProcessorInterface<PasswordInput, Utilisateur>
 */
class PasswordProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly SiteContext $context,
        private readonly AccessCodeService $codes,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): User
    {
        $user = $this->context->utilisateurGere();
        $this->codes->definirPersonnel($user, (string) $data->newSecret, $data->oldSecret);
        $this->em->flush();

        return $user;
    }
}
