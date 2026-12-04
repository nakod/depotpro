<?php

namespace App\Validator;

use App\Service\PhoneService;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\ConstraintValidator;
use Symfony\Component\Validator\Exception\UnexpectedTypeException;

class InternationalPhoneValidator extends ConstraintValidator
{
    public function __construct(private readonly PhoneService $telephones)
    {
    }

    public function validate(mixed $value, Constraint $constraint): void
    {
        if (!$constraint instanceof InternationalPhone) {
            throw new UnexpectedTypeException($constraint, InternationalPhone::class);
        }
        if (null !== ($erreur = $this->telephones->erreur(null === $value ? null : (string) $value))) {
            $this->context->buildViolation($erreur)->addViolation();
        }
    }
}
