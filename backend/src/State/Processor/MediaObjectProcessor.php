<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use ApiPlatform\Validator\ValidatorInterface;
use App\Entity\MediaObject;
use App\Service\MediaStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Téléversement multipart (champ « file ») de la photo / du scan d'un BL
 * (modèle auto-moto MediaObjectProcessor). Stockage privé (Flysystem).
 *
 * @implements ProcessorInterface<mixed, MediaObject>
 */
class MediaObjectProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ValidatorInterface $validator,
        private readonly MediaStorage $storage,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): MediaObject
    {
        $file = $context['request']?->files->get('file');
        if (!$file instanceof UploadedFile) {
            throw new BadRequestHttpException('Le champ « file » est obligatoire.');
        }
        $media = new MediaObject();
        $media->file = $file;
        $this->validator->validate($media);
        $media->setMimeType((string) $file->getMimeType())
            ->setSize((int) $file->getSize())
            ->setOriginalName($file->getClientOriginalName());
        $media->setPath($this->storage->enregistrer($file, $media->getId()->toRfc4122()));
        $media->file = null;
        $this->em->persist($media);
        $this->em->flush();
        $media->contentUrl = $this->storage->adresseSignee($media);

        return $media;
    }
}
