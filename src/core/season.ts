/**
 * Season totals: plants sold, gross taken, shipping collected and unpaid outstanding, by week,
 * month and season, read straight from the sales record. A season is a calendar year, the span a
 * tax preparer works in.
 *
 * Plants sold counts every lot a buyer kept, paid or still waiting. Gross taken counts only lots
 * marked paid, plus lots entered by hand. Shipping is one flat charge per paying buyer per showcase,
 * as the payment reminder asks for it; showcases with tiered shipping add nothing, since the app
 * can't know what each buyer paid. Unpaid is the plant money still waiting.
 *
 * Plants sold and unpaid count on the day the showcase closed. Gross taken and shipping collected
 * count on the day they were marked paid, on the screen and in the export alike.
 */
import { buyerKey } from './buyers';
import { saleCharges } from './checkout';
import { MONTHS, formatDay, parseDay, toDay } from './text';
import type { Sale, SaleRecord } from './types';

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

/** When money came in: the day it was marked paid, or the record's own day for hand entries and older marks. */
const takenOn = (r: SaleRecord) => r.paidDate ?? r.date;

/**
 * Totals for each period with any sales in it, newest first. Plants sold and unpaid count on the
 * record's day; gross taken and shipping collected count on the day they were paid.
 */
export function seasonTotals(records: SaleRecord[], sales: Sale[], span: Span, fallbackShipping: number | null, venueName = ''): PeriodTotals[] {
  const periods = new Map<string, PeriodTotals>();
  const at = (day: string) => {
    const p = periodOf(day, span);
    if (!periods.has(p.key)) periods.set(p.key, { ...p, ...empty() });
    return periods.get(p.key)!;
  };
  const shipped = new Set<string>();
  const charges = chargesBySale(records, sales, fallbackShipping, venueName);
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
        const known = charges.get(r.saleId);
        // A sale that is no longer on the phone leaves only the room's flat amount to go by.
        money.shipping += (known ? known.get(buyerKey(r.buyer)) : fallbackShipping) ?? 0;
      }
    }
  }
  return [...periods.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}

/** What shipping adds for every buyer of every sale in the record, from the one resolver checkout uses. */
function chargesBySale(records: SaleRecord[], sales: Sale[], profileFlat: number | null, venueName: string): Map<string, Map<string, number | null>> {
  const out = new Map<string, Map<string, number | null>>();
  for (const sale of sales) {
    const names = [...new Set(records.filter((r) => r.saleId === sale.id && r.payment !== 'never').map((r) => r.buyer))];
    if (names.length) out.set(sale.id, saleCharges(sale, names, profileFlat, venueName));
  }
  return out;
}

/** True only while some buyer's shipping is still unknown, so the totals note shows only when it is true. */
export function hasUncountedShipping(records: SaleRecord[], sales: Sale[], fallbackShipping: number | null = null, venueName = ''): boolean {
  for (const m of chargesBySale(records, sales, fallbackShipping, venueName).values()) for (const v of m.values()) if (v === null) return true;
  return false;
}

const money = (n: number) => n.toFixed(2);

/**
 * One season month by month, with the season total last: a clean file for a tax preparer or a
 * spreadsheet. Gross taken and shipping collected count in the month they were paid.
 */
export function seasonCsv(records: SaleRecord[], sales: Sale[], year: string, fallbackShipping: number | null, venueName = ''): string {
  const months = seasonTotals(records, sales, 'month', fallbackShipping, venueName)
    .filter((m) => m.key.startsWith(`${year}-`))
    .reverse();
  const total = seasonTotals(records, sales, 'season', fallbackShipping, venueName).find((s) => s.key === year) ?? empty();
  const row = (label: string, t: Totals) => [label, String(t.plants), money(t.gross), money(t.shipping), money(t.gross + t.shipping), money(t.unpaid)];
  const rows = [
    ['Period', 'Items sold', 'Gross taken', 'Shipping collected', 'Taken with shipping', 'Unpaid outstanding'],
    ...months.map((m) => row(m.label, m)),
    row(`${year} total`, total),
  ];
  return rows.map((r) => r.join(',')).join('\r\n') + '\r\n';
}
