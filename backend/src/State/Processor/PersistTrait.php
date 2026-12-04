<?php

namespace App\State\Processor;

use ApiPlatform\State\ProcessorInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\Service\Attribute\Required;

trait PersistTrait
{
    private ProcessorInterface $persist;

    #[Required]
    public function setPersistProcessor(#[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')] ProcessorInterface $persist): void
    {
        $this->persist = $persist;
    }
}
