<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Company;
use App\Entity\Membership;
use App\Entity\Site;
use App\Entity\Subscription;
use App\Entity\User;
use App\Enum\MemberRole;
use App\Enum\SiteStatus;
use App\Repository\CountryRepository;
use App\Repository\UserRepository;
use App\Service\AccessCodeService;
use App\Service\AuditLogger;
use App\Service\PhoneService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Super-admin : création d'une compagnie avec son premier site et le compte du
 * propriétaire (rattaché au niveau compagnie, rôle OWNER) plus un abonnement
 * d'essai ; mise à jour (statut, coordonnées).
 *
 * @implements ProcessorInterface<Company, Company>
 */
class AdminCompanyProcessor implements ProcessorInterface
{
    /** Durée de l'abonnement d'essai d'une nouvelle compagnie. */
    public const DUREE_ESSAI = '3 months';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserRepository $utilisateurs,
        private readonly AccessCodeService $codes,
        private readonly PhoneService $telephones,
        private readonly CountryRepository $country,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Company
    {
        $creation = $operation instanceof Post;
        $this->em->persist($data);

        if ($creation) {
            // Le premier site est créé en même temps (modèle Nassina) : ce qui
            // n'est pas donné est repris de la compagnie et du responsable.
            $siteData = \is_array($data->site) ? $data->site : [];
            $ownerData = $data->owner;
            if (!\is_array($ownerData) || (empty($ownerData['phone']) && empty($ownerData['email']))) {
                throw new UnprocessableEntityHttpException('Renseignez le responsable de la compagnie (téléphone ou email).');
            }

            $owner = $this->creerOuRattacherProprietaire($ownerData);
            $data->setPhone($data->getPhone() ?? $owner->getPhone());
            $data->setEmail($data->getEmail() ?? $owner->getEmail());

            $quartier = trim((string) ($siteData['district'] ?? ''));
            $adresse = trim(implode(', ', array_filter([$quartier, trim((string) ($siteData['address'] ?? ''))])));
            $data->setAddress($data->getAddress() ?? ('' !== $adresse ? $adresse : null));
            $nom = trim((string) ($siteData['name'] ?? ''));
            if ('' === $nom) {
                // « Raison sociale - Quartier » (ou la ville, ou la raison sociale seule).
                $lieu = '' !== $quartier ? $quartier : trim((string) ($siteData['city'] ?? ''));
                $nom = $data->getName().('' !== $lieu ? ' - '.$lieu : '');
            }

            $site = (new Site())
                ->setCompany($data)
                ->setName($nom)
                ->setCity($siteData['city'] ?? null)
                ->setAddress('' !== $adresse ? $adresse : null)
                ->setPhone($siteData['phone'] ?? $data->getPhone())
                ->setCrateDeposit((int) ($siteData['crateDeposit'] ?? 3600));
            if (isset($siteData['status'])) {
                $site->setStatus(SiteStatus::from((string) $siteData['status']));
            }
            // Pays non choisi : celui de la compagnie, sinon celui du numéro du propriétaire.
            $country = $data->getCountry() ?? (null !== $owner->getPhone() ? $this->country->pourTelephone($owner->getPhone()) : null);
            if (null !== $country) {
                $data->setCountry($country);
                $site->setCountry($country);
                $data->setCurrency($data->getCurrency() ?? $country->getCurrency());
            }
            $this->em->persist($site);
            $this->em->persist(new Membership($owner, $data, MemberRole::OWNER));
            // Essai de 3 mois (modèle Nassina), prolongeable par le Super-admin.
            $this->em->persist((new Subscription())->setCompany($data)->setEndsAt(new \DateTimeImmutable('today +'.self::DUREE_ESSAI)));
        }

        $this->audit->journaliser($creation ? 'company.create' : 'company.update', null, null, 'company', $data->getId()->toRfc4122(), null, ['name' => $data->getName(), 'status' => $data->getStatus()->value]);
        $this->em->flush();

        return $data;
    }

    private function creerOuRattacherProprietaire(array $ownerData): User
    {
        $identifier = (string) ($ownerData['phone'] ?? $ownerData['email']);
        $owner = $this->utilisateurs->findOneByIdentifiant($identifier);
        if (null === $owner) {
            $owner = (new User())
                ->setName((string) ($ownerData['name'] ?? 'Propriétaire'))
                ->setFirstName($ownerData['firstName'] ?? null)
                ->setPhone($ownerData['phone'] ?? null)
                ->setEmail($ownerData['email'] ?? null);
            if (null !== ($erreur = $this->telephones->erreur($owner->getPhone()))) {
                throw new UnprocessableEntityHttpException('Téléphone du propriétaire : '.$erreur);
            }
            // Code provisoire (par défaut 2508), remplacé à la première connexion.
            $this->codes->definirProvisoire($owner, (string) ($ownerData['code'] ?? AccessCodeService::CODE_PROVISOIRE));
            $this->em->persist($owner);
        } elseif ($owner->isPlatform()) {
            throw new UnprocessableEntityHttpException('Un compte plateforme ne peut pas être propriétaire d\'une compagnie.');
        }

        return $owner;
    }
}
