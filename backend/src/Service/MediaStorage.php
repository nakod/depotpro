<?php

namespace App\Service;

use App\Entity\MediaObject;
use League\Flysystem\FilesystemOperator;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\UriSigner;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

/**
 * Fichiers téléversés : stockage privé (Flysystem) et adresses signées à
 * durée limitée (modèle auto-moto MediaContentController).
 */
class MediaStorage
{
    public function __construct(
        #[Autowire(service: 'media.storage')] private readonly FilesystemOperator $storage,
        private readonly UrlGeneratorInterface $urls,
        private readonly UriSigner $signer,
        #[Autowire('%app.media_url_ttl%')] private readonly int $ttl,
    ) {
    }

    public function enregistrer(UploadedFile $file, string $id): string
    {
        $path = date('Y/m/').$id.'.'.($file->guessExtension() ?? 'bin');
        $flux = fopen($file->getPathname(), 'r');
        $this->storage->writeStream($path, $flux);
        \is_resource($flux) && fclose($flux);

        return $path;
    }

    public function lire(MediaObject $media): string
    {
        return $this->storage->read((string) $media->getPath());
    }

    public function adresseSignee(MediaObject $media): string
    {
        $url = $this->urls->generate('media_content', ['id' => $media->getId()->toRfc4122(), 'expires' => time() + $this->ttl], UrlGeneratorInterface::ABSOLUTE_URL);

        return $this->signer->sign($url);
    }

    public function verifier(string $uri, int $expires): bool
    {
        return $expires >= time() && $this->signer->check($uri);
    }
}
