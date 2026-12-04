<?php

namespace App\Service;

use App\Entity\Site;
use Dompdf\Dompdf;
use Dompdf\Options;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\Response;
use Twig\Environment;

/**
 * Documents PDF (ticket 80 mm, rapport de caisse, bon de réception, rapport
 * d'inventaire) : gabarit Twig rendu par Dompdf (modèle auto-moto PdfRenderer).
 */
class PdfRenderer
{
    /** Ticket 80 mm : 226 points de large, hauteur généreuse (rouleau). */
    public const TICKET = [0, 0, 226.77, 841.89];

    public function __construct(private readonly Environment $twig)
    {
    }

    /**
     * @param string|array<int, float> $paper
     */
    public function render(string $template, array $context, Site $site, string|array $paper = 'A4', string $orientation = 'portrait'): string
    {
        $html = $this->twig->render($template, $context + ['site' => $site]);
        $options = new Options();
        $options->setDefaultFont('Helvetica');
        $options->setIsRemoteEnabled(false);
        $options->setIsPhpEnabled(false);
        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper($paper, $orientation);
        $dompdf->render();

        return (string) $dompdf->output();
    }

    public function response(string $pdf, string $filename): Response
    {
        return new Response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => HeaderUtils::makeDisposition(HeaderUtils::DISPOSITION_INLINE, $filename),
        ]);
    }
}
