import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';

import { ToolPage } from '@/components/tools/tool-page';
import { ZakatCalculator } from '@/components/tools/zakat-calculator';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/tools/zakat',
  title: 'Zakat Calculator for Gold, Silver and Savings',
  description: 'Work out the Zakat due on your savings, gold, silver, investments and business goods, with the nisab by gold (85 g) or silver (595 g). Free and private.',
});

export default function ZakatPage() {
  return (
    <ToolPage slug="zakat" title="Zakat calculator" intro="Zakat is due on wealth above the nisab that you have held for a lunar year. Enter what you own; nothing leaves your device.">
      <ZakatCalculator />
      <div className="mt-14 space-y-4 text-[16px] leading-relaxed text-ink-2">
        <h2 className="text-[22px] text-ink">How it’s worked out</h2>
        <p>
          Your Zakat-able wealth is your cash, gold, silver, investments, business goods and money owed to you, less debts due now. If that
          is at or above the nisab, the value of 85 g of gold or 595 g of silver, Zakat is 2.5% of it.
        </p>
        <p>
          Some scholars prefer the silver nisab because it is lower and so reaches more of those in need; others use gold. For your own
          circumstances, such as jewellery, pensions or a business partnership, ask a scholar you trust.
        </p>
      </div>
    </ToolPage>
  );
}
