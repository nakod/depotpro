<?php

namespace App\Service;

use App\Dto\SiteProductInput;
use App\Dto\SiteProductPatchInput;
use App\Entity\Category;
use App\Entity\Product;
use App\Entity\Site;
use App\Entity\SiteProduct;
use App\Entity\User;
use App\Repository\ProductRepository;
use App\Repository\SiteProductRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Catalogue d'un site (point 10) : résolution produit générique → fiche du
 * site, ajout (produit existant ou introuvable), réglages tracés. Toute vente,
 * achat ou inventaire passe par ces fiches.
 */
class SiteProductService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly ProductRepository $products,
        private readonly SiteProductRepository $catalogue,
        private readonly CategoryService $categories,
        private readonly AuditLogger $audit,
    ) {
    }

    /** Fiche du site pour un produit générique, ou erreur si le produit n'est pas au catalogue. */
    public function resoudre(Site $site, ?Product $product = null, ?string $siteProductIri = null): SiteProduct
    {
        if (null !== $siteProductIri && '' !== trim($siteProductIri)) {
            $id = basename($siteProductIri);
            $fiche = Uuid::isValid($id) ? $this->catalogue->find(Uuid::fromString($id)) : null;
            if (null === $fiche
                || !$fiche->getSite()?->getId()->equals($site->getId())
                || !$fiche->isActive()
                || null === $fiche->getProduct()
                || $fiche->getProduct()?->isSupprime()) {
                throw new UnprocessableEntityHttpException('Produit absent du catalogue de ce site.');
            }

            return $fiche;
        }
        if (null === $product || $product->isSupprime()) {
            throw new UnprocessableEntityHttpException('Produit inconnu.');
        }
        $fiche = $this->catalogue->pour($site, $product);
        if (null === $fiche || !$fiche->isActive()) {
            throw new UnprocessableEntityHttpException(\sprintf('%s n\'est pas dans le catalogue de ce site.', $product->getName()));
        }

        return $fiche;
    }

    public function ajouter(Site $site, SiteProductInput $in): SiteProduct
    {
        $product = $in->product;
        $categorieReutilisee = null;
        if (null === $product) {
            $nouveau = $in->newProduct;
            if (null === $nouveau) {
                throw new UnprocessableEntityHttpException('Choisissez un produit ou créez-en un.');
            }
            $product = $this->products->findSimilaire((string) $nouveau->name, $nouveau->format);
            if (null === $product) {
                $categorie = $nouveau->category;
                if (null !== $nouveau->newCategory && '' !== trim($nouveau->newCategory)) {
                    [$categorie, $categorieReutilisee] = $this->categories->creerOuTrouver($nouveau->newCategory, $site);
                }
                if (null === $categorie) {
                    throw new UnprocessableEntityHttpException('La catégorie est obligatoire.');
                }
                $product = (new Product())
                    ->setName(trim((string) $nouveau->name))
                    ->setFormat(trim((string) $nouveau->format))
                    ->setCategory($categorie)
                    ->setDeposit($nouveau->deposit)
                    ->setCreatedBySite($site);
                $this->em->persist($product);
            }
        }
        if (null === $product || $product->isSupprime()) {
            throw new UnprocessableEntityHttpException('Produit inconnu.');
        }

        $existante = $this->catalogue->pour($site, $product);
        if (null !== $existante) {
            throw new ConflictHttpException(\sprintf('Ce produit est déjà dans le catalogue : %s.', $existante->getName()));
        }

        $fiche = (new SiteProduct())
            ->setSite($site)
            ->setProduct($product)
            ->setCustomName($in->customName)
            ->setSalePrice($in->salePrice)
            ->setPurchasePrice($in->purchasePrice)
            ->setAlertThreshold($in->alertThreshold)
            ->setSortOrder($in->sortOrder > 0 ? $in->sortOrder : $this->catalogue->prochainOrdre($site))
            ->setActive($in->active);
        $fiche->setTraces([$this->trace('created', [
            'salePrice' => [null, $in->salePrice],
            'purchasePrice' => [null, $in->purchasePrice],
            'alertThreshold' => [null, $in->alertThreshold],
        ])]);
        $this->em->persist($fiche);

        return $fiche;
    }

    public function modifier(SiteProduct $fiche, SiteProductPatchInput $in): SiteProduct
    {
        if (null !== $in->version && $in->version !== $fiche->getVersion()) {
            throw new ConflictHttpException(\sprintf('Ce produit a été modifié entre-temps (version %d, vous aviez la version %d). Rechargez-le.', $fiche->getVersion(), $in->version));
        }
        $changes = [];
        $simple = function (string $champ, mixed $ancien, mixed $nouveau) use (&$changes, $fiche): void {
            if (null === $nouveau || $ancien === $nouveau) {
                return;
            }
            $changes[$champ] = [$ancien, $nouveau];
        };
        $simple('salePrice', $fiche->getSalePrice(), $in->salePrice);
        $simple('purchasePrice', $fiche->getPurchasePrice(), $in->purchasePrice);
        $simple('alertThreshold', $fiche->getAlertThreshold(), $in->alertThreshold);
        $simple('customName', $fiche->getCustomName(), $in->customName);
        $simple('sortOrder', $fiche->getSortOrder(), $in->sortOrder);
        $simple('active', $fiche->isActive(), $in->active);
        if (null !== $in->salePrice) {
            $fiche->setSalePrice($in->salePrice);
        }
        if (null !== $in->purchasePrice) {
            $fiche->setPurchasePrice($in->purchasePrice);
        }
        if (null !== $in->alertThreshold) {
            $fiche->setAlertThreshold($in->alertThreshold);
        }
        if (null !== $in->customName) {
            $fiche->setCustomName($in->customName);
        }
        if (null !== $in->sortOrder) {
            $fiche->setSortOrder($in->sortOrder);
        }
        if (null !== $in->active) {
            $fiche->setActive($in->active);
        }
        if ([] !== $changes) {
            $fiche->setTraces([...$fiche->getTraces(), $this->trace('updated', $changes)]);
            $fiche->touch();
            $action = isset($changes['salePrice'], $changes['purchasePrice']) || isset($changes['salePrice']) || isset($changes['purchasePrice']) ? 'price.update' : 'site_product.update';
            $this->audit->journaliser($action, null, $fiche->getSite(), 'site_product', $fiche->getId()->toRfc4122(),
                ['purchasePrice' => $changes['purchasePrice'][0] ?? null, 'salePrice' => $changes['salePrice'][0] ?? null],
                ['purchasePrice' => $changes['purchasePrice'][1] ?? null, 'salePrice' => $changes['salePrice'][1] ?? null]);
        }

        return $fiche;
    }

    public function trace(string $action, array $changes): array
    {
        $user = $this->context->getUser();
        $impersonation = $this->context->getImpersonation();
        $entree = [
            'at' => (new \DateTimeImmutable())->format(\DATE_ATOM),
            'by' => $user?->getId()->toRfc4122(),
            'byName' => $this->nom($user),
            'action' => $action,
            'changes' => $changes,
        ];
        if (null !== $impersonation) {
            $entree['impersonator'] = $impersonation->getImpersonatorId()->toRfc4122();
        }

        return $entree;
    }

    private function nom(?User $user): ?string
    {
        if (null === $user) {
            return null;
        }

        return trim(($user->getFirstName() ?? '').' '.$user->getName());
    }
}
