<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\User;
use App\Service\AuditLogger;
use App\Service\AccessCodeService;
use App\Service\SiteContext;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Super-admin : comptes de l'équipe plateforme (Support, Super-admin), et
 * réinitialisation du code de n'importe quel compte (plainPassword), par
 * exemple d'un propriétaire qui a perdu le sien.
 * Un compte plateforme n'est jamais rattaché à un dépôt ni impersonnable.
 *
 * @implements ProcessorInterface<User, Utilisateur>
 */
class AdminUserProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly AccessCodeService $codes,
        private readonly SiteContext $context,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): User
    {
        $creation = $operation instanceof Post;
        if ($creation) {
            if ([] === $data->getRolesPlateforme()) {
                throw new UnprocessableEntityHttpException('Choisissez le rôle : ROLE_IMPERSONATOR (Support) ou ROLE_SUPER_ADMIN.');
            }
            if (null === $data->getPlainPassword()) {
                throw new UnprocessableEntityHttpException('Mot de passe provisoire obligatoire (8 caractères minimum).');
            }
        }
        $soiMeme = $data->getId()->equals($this->context->getUser()?->getId());
        if ($soiMeme && !$data->isActive()) {
            throw new UnprocessableEntityHttpException('Vous ne pouvez pas désactiver votre propre compte.');
        }
        if (null !== ($secret = $data->getPlainPassword())) {
            if ($soiMeme) {
                throw new UnprocessableEntityHttpException('Changez votre propre mot de passe depuis « Mon compte ».');
            }
            $this->codes->definirProvisoire($data, $secret);
        }
        $this->audit->journaliser($creation ? 'platform.create' : 'platform.update', null, null, 'user', $data->getId()->toRfc4122(), null,
            ['name' => $data->getFullName(), 'roles' => $data->getRolesPlateforme(), 'active' => $data->isActive()]);

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
