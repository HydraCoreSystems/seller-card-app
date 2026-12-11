/**
 * Season totals: plants sold, gross taken, shipping collected and unpaid outstanding, by week,
 * month and season, read straight from the sales record. A season is a calendar year, the span a
 * tax preparer works in.
 *
 * Plants sold counts every lot a buyer kept, paid or still waiting. Gross taken counts only lots
 * marked paid, plus lots entered by hand. Shipping is the one resolved charge per paying buyer per
 * showcase, from shipping.ts, exactly as checkout, the invoice and the payment reminder charge it:
 * local pickup is zero, a typed per buyer tiered charge counts, and only a charge still unknown
 * adds nothing. Unpaid is the plant money still waiting.
 *
 * Plants sold and unpaid count on the day the showcase closed. Gross taken and shipping collected
 * count on the day they were marked paid, on the screen and in the export alike.
 */
import { buyerKey } from './buyers';
import { resolveShippingCharge, shippingChargesForSale } from './shipping';
import { MONTHS, formatDay, parseDay, toDay } from './text';
import type { Profile, Sale, SaleRecord } from './types';

export type Span = 'week' | 'month' | 'season';

export interface Totals {
  plants: number;
  gross: number;
  shipping: number;
  unpaid: number;
}

export interface PeriodTotals extends Totals {
  key: string;
  label: string;
}

/** Weeks start on Sunday. */
export function periodOf(day: string, span: Span): { key: string; label: string } {
  const { y, m, d } = parseDay(day);
  if (span === 'season') return { key: String(y), label: `${y} season` };
  if (span === 'month') return { key: `${y}-${String(m).padStart(2, '0')}`, label: `${MONTHS[m - 1]} ${y}` };
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - date.getDay());
  const start = toDay(date);
  return { key: start, label: `Week of ${formatDay(start)}` };
}

const empty = (): Totals => ({ plants: 0, gross: 0, shipping: 0, unpaid: 0 });

/**
 * The resolved shipping charge for every buyer of every showcase in the record, by sale id
 * then buyerKey, matched against every buyer each sale's records name. A showcase closed
 * before its charge was kept falls back to the profile's flat amount today, inside the
 * resolver. The venue name is what an unnamed sale was tagged with on the checkout form.
 */
function chargesBySale(records: SaleRecord[], sales: Sale[], fallback: number | null, profile?: Pick<Profile, 'venueName'> | null): Map<string, Map<string, number | null>> {
  const names = new Map<string, string[]>();
  for (const r of records) if (r.saleId !== null) names.set(r.saleId, [...(names.get(r.saleId) ?? []), r.buyer]);
  const out = new Map<string, Map<string, number | null>>();
  for (const sale of sales) {
    if (names.has(sale.id)) out.set(sale.id, shippingChargesForSale(sale, names.get(sale.id)!, { fallback, venueName: profile?.venueName }));
  }
  return out;
}

/** One paying buyer's resolved charge. A record whose sale is gone kept no charge, so the fallback stands in. */
function chargeOf(charges: Map<string, Map<string, number | null>>, r: SaleRecord, fallback: number | null): number | null {
  const sale = r.saleId !== null ? charges.get(r.saleId) : undefined;
  return sale ? (sale.get(buyerKey(r.buyer)) ?? null) : resolveShippingCharge({ fallback });
}

/** When money came in: the day it was marked paid, or the record's own day for hand entries and older marks. */
const takenOn = (r: SaleRecord) => r.paidDate ?? r.date;

/**
 * Totals for each period with any sales in it, newest first. Plants sold and unpaid count on the
 * record's day; gross taken and shipping collected count on the day they were paid.
 */
export function seasonTotals(records: SaleRecord[], sales: Sale[], span: Span, fallbackShipping: number | null, profile?: Pick<Profile, 'venueName'> | null): PeriodTotals[] {
  const periods = new Map<string, PeriodTotals>();
  const at = (day: string) => {
    const p = periodOf(day, span);
    if (!periods.has(p.key)) periods.set(p.key, { ...p, ...empty() });
    return periods.get(p.key)!;
  };
  const charges = chargesBySale(records, sales, fallbackShipping, profile);
  const shipped = new Set<string>();
  for (const r of records) {
    if (r.payment === 'never') continue;
    const t = at(r.date);
    const money = at(takenOn(r));
    t.plants += 1;
    const price = r.price ?? 0;
    if (r.saleId === null || r.payment === 'paid') money.gross += price;
    else t.unpaid += price;
    if (r.saleId !== null && r.payment === 'paid') {
      const once = `${r.saleId}:${buyerKey(r.buyer)}`;
      if (!shipped.has(once)) {
        shipped.add(once);
        money.shipping += chargeOf(charges, r, fallbackShipping) ?? 0;
      }
    }
  }
  return [...periods.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}

/**
 * True only while some paying buyer's shipping charge is still unknown, so shipping
 * collected is short by that much. A typed tiered charge, a local pickup and a flat
 * charge are all known; a buyer still waiting to pay, or one who never paid, owes no
 * collected shipping yet, so neither raises the note.
 */
export function hasUncountedShipping(records: SaleRecord[], sales: Sale[], fallbackShipping: number | null = null, profile?: Pick<Profile, 'venueName'> | null): boolean {
  const charges = chargesBySale(records, sales, fallbackShipping, profile);
  const seen = new Set<string>();
  for (const r of records) {
    if (r.saleId === null || r.payment !== 'paid') continue;
    const once = `${r.saleId}:${buyerKey(r.buyer)}`;
    if (seen.has(once)) continue;
    seen.add(once);
    if (chargeOf(charges, r, fallbackShipping) === null) return true;
  }
  return false;
}

const money = (n: number) => n.toFixed(2);

/**
 * One season month by month, with the season total last: a clean file for a tax preparer or a
 * spreadsheet. Gross taken and shipping collected count in the month they were paid.
 */
export function seasonCsv(records: SaleRecord[], sales: Sale[], year: string, fallbackShipping: number | null, profile?: Pick<Profile, 'venueName'> | null): string {
  const months = seasonTotals(records, sales, 'month', fallbackShipping, profile)
    .filter((m) => m.key.startsWith(`${year}-`))
    .reverse();
  const total = seasonTotals(records, sales, 'season', fallbackShipping, profile).find((s) => s.key === year) ?? empty();
  const row = (label: string, t: Totals) => [label, String(t.plants), money(t.gross), money(t.shipping), money(t.gross + t.shipping), money(t.unpaid)];
  const rows = [
    ['Period', 'Items sold', 'Gross taken', 'Shipping collected', 'Taken with shipping', 'Unpaid outstanding'],
    ...months.map((m) => row(m.label, m)),
    row(`${year} total`, total),
  ];
  return rows.map((r) => r.join(',')).join('\r\n') + '\r\n';
}
