<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\ReminderInput;
use App\Entity\Customer;
use App\Service\AuditLogger;
use App\Service\Messaging\WhatsAppSenderInterface;
use App\Utils\Base;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Relance d'un client (SMS / WhatsApp) : solde et casiers à rendre.
 *
 * @implements ProcessorInterface<ReminderInput, JsonResponse>
 */
class ReminderProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(
        private readonly WhatsAppSenderInterface $sender,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): JsonResponse
    {
        $customer = $this->lu($context, Customer::class);
        if (null === $customer->getPhone()) {
            throw new UnprocessableEntityHttpException("Ce client n'a pas de numéro de téléphone.");
        }
        $message = $data->message ?: \sprintf(
            'Bonjour %s, votre solde au %s est de %s%s. Merci de passer régulariser.',
            $customer->getName(), $customer->getCompany()?->getName(), Base::fcfa(max(0, $customer->getMoneyBalance())),
            $customer->getCrateBalance() > 0 ? ' et '.$customer->getCrateBalance().' casier(s) à rendre' : '',
        );
        $this->sender->envoyer($customer->getPhone(), $message);
        $this->audit->journaliser('customer.remind', null, null, 'customer', $customer->getId()->toRfc4122(), null, ['message' => $message]);

        return new JsonResponse(['envoye' => true, 'phone' => $customer->getPhone(), 'message' => $message], 202);
    }
}
