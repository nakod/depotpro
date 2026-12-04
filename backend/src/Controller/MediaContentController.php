<?php

namespace App\Controller;

use App\Entity\MediaObject;
use App\Service\MediaStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Uid\Uuid;

/**
 * Contenu d'un fichier par adresse signée et limitée dans le temps (jamais
 * public) : utilisable dans une balise <img> sans en-tête Authorization.
 */
class MediaContentController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MediaStorage $storage,
    ) {
    }

    #[Route('/api/medias/content/{id}', name: 'media_content', methods: ['GET'])]
    public function __invoke(string $id, Request $request): Response
    {
        if (!$this->storage->verifier($request->getUri(), (int) $request->query->get('expires'))) {
            throw new AccessDeniedHttpException('Adresse expirée ou invalide.');
        }
        $media = Uuid::isValid($id) ? $this->em->find(MediaObject::class, Uuid::fromString($id)) : null;
        if (null === $media) {
            throw new NotFoundHttpException();
        }

        return new Response($this->storage->lire($media), 200, [
            'Content-Type' => $media->getMimeType(),
            'Cache-Control' => 'private, max-age=600',
        ]);
    }
}
