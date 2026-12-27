'use client';

import { useState } from 'react';

/** Same rules as the app's calculator: nisab of 85 g gold or 595 g silver, 2.5% of net wealth. */
const GOLD_NISAB_G = 85;
const SILVER_NISAB_G = 595;

type Key = 'cash' | 'gold' | 'silver' | 'investments' | 'receivable' | 'debts' | 'goldPrice' | 'silverPrice';

const FIELDS: { key: Key; label: string; hint?: string }[] = [
  { key: 'cash', label: 'Cash and savings', hint: 'At home and in the bank' },
  { key: 'gold', label: 'Gold', hint: 'The value of gold you own' },
  { key: 'silver', label: 'Silver', hint: 'The value of silver you own' },
  { key: 'investments', label: 'Investments and business goods', hint: 'Shares, stock for sale' },
  { key: 'receivable', label: 'Money owed to you', hint: 'That you expect to be repaid' },
  { key: 'debts', label: 'Debts due now', hint: 'Taken away from your wealth' },
];

export function ZakatCalculator() {
  const [v, setV] = useState<Record<Key, string>>({ cash: '', gold: '', silver: '', investments: '', receivable: '', debts: '', goldPrice: '', silverPrice: '' });
  const [basis, setBasis] = useState<'gold' | 'silver'>('gold');
  const num = (s: string) => Math.max(0, Number(s.replace(/,/g, '')) || 0);
  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

  const assets = num(v.cash) + num(v.gold) + num(v.silver) + num(v.investments) + num(v.receivable);
  const net = Math.max(0, assets - num(v.debts));
  const price = basis === 'gold' ? num(v.goldPrice) : num(v.silverPrice);
  const nisab = price * (basis === 'gold' ? GOLD_NISAB_G : SILVER_NISAB_G);
  const due = nisab > 0 && net >= nisab ? net * 0.025 : 0;

  const input = (key: Key, label: string, hint?: string) => (
    <label key={key} className="flex items-center justify-between gap-4 py-4">
      <span>
        <span className="block text-[17px] text-ink">{label}</span>
        {hint && <span className="block text-[14px] text-ink-3">{hint}</span>}
      </span>
      <input
        inputMode="decimal"
        value={v[key]}
        onChange={(e) => setV((x) => ({ ...x, [key]: e.target.value }))}
        placeholder="0"
        className="w-36 rounded-xl border border-hairline bg-page px-3 py-2.5 text-end text-[17px] tabular-nums text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <div className="rounded-[20px] border border-hairline bg-surface p-7 text-center" aria-live="polite">
        <p className="text-[15px] text-ink-2">Zakat due, 2.5%</p>
        <p className="mt-1 text-[clamp(40px,8vw,56px)] font-semibold tabular-nums leading-tight text-accent">{fmt(due)}</p>
        <p className="mx-auto mt-2 max-w-sm text-[15px] text-ink-2">
          {nisab === 0
            ? `Enter today’s price of ${basis} per gram to check the nisab.`
            : net >= nisab
              ? `Your net wealth of ${fmt(net)} is above the nisab of ${fmt(nisab)}.`
              : `Your net wealth of ${fmt(net)} is below the nisab of ${fmt(nisab)}, so no Zakat is due.`}
        </p>
      </div>

      <fieldset className="mt-10">
        <legend className="text-[15px] text-ink-2">Nisab based on</legend>
        <div className="mt-3 flex gap-2">
          {(['gold', 'silver'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBasis(b)}
              aria-pressed={basis === b}
              className={`rounded-full border px-4 py-2 text-[15px] transition-colors ${basis === b ? 'border-accent bg-accent text-on-accent' : 'border-hairline text-ink-2'}`}>
              {b === 'gold' ? `Gold (${GOLD_NISAB_G} g)` : `Silver (${SILVER_NISAB_G} g)`}
            </button>
          ))}
        </div>
        <div className="mt-2 divide-y divide-hairline">
          {basis === 'gold'
            ? input('goldPrice', 'Price of gold per gram', 'In the same currency as below')
            : input('silverPrice', 'Price of silver per gram', 'In the same currency as below')}
        </div>
      </fieldset>

      <div className="mt-6 divide-y divide-hairline border-t border-hairline">{FIELDS.map((f) => input(f.key, f.label, f.hint))}</div>
    </div>
  );
}
