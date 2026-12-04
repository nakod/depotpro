<?php

namespace App\Controller;

use App\Entity\StockCount;
use App\Entity\PurchaseReceipt;
use App\Entity\CashSession;
use App\Entity\Sale;
use App\Service\CashService;
use App\Service\SiteContext;
use App\Service\FrenchNumber;
use App\Service\PdfRenderer;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Uid\Uuid;

/**
 * Fichiers binaires uniquement (modèle auto-moto) : documents PDF. Les
 * entités sont lues sous le filtre de dépôt : un autre dépôt répond 404.
 */
#[Route('/api')]
class PdfController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly PdfRenderer $pdf,
        private readonly SiteContext $context,
        private readonly CashService $caisse,
    ) {
    }

    #[Route('/sales/{id}/ticket.pdf', name: 'pdf_ticket', methods: ['GET'])]
    #[IsGranted('ROLE_SELLER')]
    public function ticket(string $id): Response
    {
        $sale = $this->charger(Sale::class, $id);
        if (!$this->context->isManager() && !$sale->getUser()?->getId()->equals($this->context->getUser()?->getId())) {
            throw new AccessDeniedHttpException();
        }

        return $this->pdf->response(
            $this->pdf->render('pdf/ticket.html.twig', ['sale' => $sale, 'montantLettres' => FrenchNumber::toWords($sale->getTotal())], $sale->getSite(), PdfRenderer::TICKET),
            'ticket-'.$sale->getNumber().'.pdf',
        );
    }

    #[Route('/cash_sessions/{id}/report.pdf', name: 'pdf_cash', methods: ['GET'])]
    #[IsGranted('ROLE_SELLER')]
    public function caisse(string $id): Response
    {
        $session = $this->charger(CashSession::class, $id);
        if (!$this->context->isManager() && !$session->getUser()?->getId()->equals($this->context->getUser()?->getId())) {
            throw new AccessDeniedHttpException();
        }

        return $this->pdf->response(
            $this->pdf->render('pdf/cash_report.html.twig', ['r' => $this->caisse->rapport($session), 'session' => $session], $session->getSite()),
            'caisse-'.$session->getOpenedAt()->format('Y-m-d').'.pdf',
        );
    }

    #[Route('/purchase_receipts/{id}/delivery-note.pdf', name: 'pdf_receipt', methods: ['GET'])]
    #[IsGranted('ROLE_STOREKEEPER')]
    public function receipt(string $id): Response
    {
        $receipt = $this->charger(PurchaseReceipt::class, $id);

        return $this->pdf->response(
            $this->pdf->render('pdf/receipt_note.html.twig', ['receipt' => $receipt, 'manager' => $this->context->isManager()], $receipt->getSite()),
            'reception-'.$receipt->getNumber().'.pdf',
        );
    }

    #[Route('/stock_counts/{id}/report.pdf', name: 'pdf_stock_count', methods: ['GET'])]
    #[IsGranted('ROLE_MANAGER')]
    public function stockCount(string $id): Response
    {
        $stockCount = $this->charger(StockCount::class, $id);

        return $this->pdf->response(
            $this->pdf->render('pdf/stock_count_report.html.twig', ['stockCount' => $stockCount], $stockCount->getSite(), 'A4', 'landscape'),
            'inventaire-'.$stockCount->getNumber().'.pdf',
        );
    }

    /**
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T
     */
    private function charger(string $class, string $id): object
    {
        $entity = Uuid::isValid($id) ? $this->em->find($class, Uuid::fromString($id)) : null;
        if (null === $entity || !$entity->getSite()?->getId()->equals($this->context->getSite()?->getId())) {
            throw new NotFoundHttpException('Document introuvable.');
        }

        return $entity;
    }
}
