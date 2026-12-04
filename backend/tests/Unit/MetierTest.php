<?php

namespace App\Tests\Unit;

use App\Entity\Site;
use App\Enum\Plan;
use App\Enum\MemberRole;
use App\Service\FrenchNumber;
use App\Service\Schedule\CronExpression;
use App\Utils\Base;
use PHPUnit\Framework\TestCase;

class MetierTest extends TestCase
{
    public function testNormalisationDuTelephone(): void
    {
        self::assertSame('+22997000000', Base::normaliserTelephone('97 00 00 00'));
        self::assertSame('+2290197000000', Base::normaliserTelephone('01 97 00 00 00'));
        self::assertSame('+22997000000', Base::normaliserTelephone('+229 97-00-00-00'));
        self::assertSame('+33612345678', Base::normaliserTelephone('0033612345678'));
    }

    public function testMontantEnLettres(): void
    {
        self::assertSame('cent dix-huit mille huit cents', FrenchNumber::toWords(118800));
        self::assertSame('un million deux cent mille', FrenchNumber::toWords(1200000));
    }

    public function testRoles(): void
    {
        self::assertSame('ROLE_MANAGER', MemberRole::MANAGER->securityRole());
        self::assertGreaterThan(MemberRole::MANAGER->poids(), MemberRole::OWNER->poids());
        self::assertContains('mobile_money', Plan::PREMIUM->modules());
        self::assertNotContains('receipts', Plan::ESSENTIAL->modules());
    }

    public function testHorairesDuDepot(): void
    {
        $d = (new Site())->setShiftHours(['day' => '07:00-19:00', 'evening' => '19:00-23:00']);
        self::assertTrue($d->isWithinHours(new \DateTimeImmutable('2026-12-02 10:00')));
        self::assertFalse($d->isWithinHours(new \DateTimeImmutable('2026-12-02 02:30')));
        $nuit = (new Site())->setShiftHours(['nuit' => '22:00-06:00']);
        self::assertTrue($nuit->isWithinHours(new \DateTimeImmutable('2026-12-02 02:30')));
    }

    public function testExpressionCron(): void
    {
        $cron = new CronExpression('*/5 * * * *');
        self::assertTrue($cron->correspond(new \DateTimeImmutable('2026-12-02 10:05')));
        self::assertFalse($cron->correspond(new \DateTimeImmutable('2026-12-02 10:06')));
        self::assertFalse($cron->estDue(new \DateTimeImmutable('2026-12-02 10:05'), new \DateTimeImmutable('2026-12-02 10:07')));
        self::assertTrue($cron->estDue(new \DateTimeImmutable('2026-12-02 10:05'), new \DateTimeImmutable('2026-12-02 10:10')));
    }
}
