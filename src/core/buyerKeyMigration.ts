import { buyerKey } from './buyers';
import type { Sale, SaleRecord } from './types';

/**
 * Moving stored buyer keys onto the unicode aware key, once at load.
 *
 * The old key kept only plain ASCII letters and digits, so "José" was stored as "jos" and a
 * Chinese name as empty. The new key folds the accent ("jose") and keeps every alphabet, so a
 * note, a packing mark or a hand pairing stored under the old key would stop finding its buyer.
 *
 * A stored key only moves when the names still on record prove where it belongs: every name in
 * its scope that keyed the old way to that stored key keys the new way to one and the same new
 * key, that new key is not already taken in the record being moved, and no other stored key
 * there is moving to it either. Anything doubtful stays exactly as stored. That means a buyer
 * really called "Jos" beside a "José" keeps both keys where they are, because "jos" could be
 * either of them, and a key whose buyer is no longer named anywhere is left alone rather than
 * guessed at. Running it again changes nothing.
 *
 * Names come from the records, each sale's claim order, and its checkout responses. A sale's
 * packing marks and hand pairings are judged against that sale's names alone; buyer notes,
 * which are kept once for the whole app, against every name there is.
 */

/** The key as it was before the unicode aware one: plain ASCII letters and digits only. */
function oldBuyerKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Old key to new key, for the old keys these names settle beyond doubt. */
function settledMoves(names: string[]): Map<string, string> {
  const news = new Map<string, Set<string>>();
  for (const name of names) {
    const next = buyerKey(name);
    if (!next) continue;
    const old = oldBuyerKey(name);
    const set = news.get(old) ?? new Set<string>();
    set.add(next);
    news.set(old, set);
  }
  const moves = new Map<string, string>();
  for (const [old, set] of news) {
    const [next] = [...set];
    if (set.size === 1 && next !== old) moves.set(old, next);
  }
  return moves;
}

/**
 * The moves that may actually land in one keyed record: the new key is absent there, and only
 * one stored key present there is headed for it.
 */
function landable(moves: Map<string, string>, present: string[]): Map<string, string> {
  const here = new Set(present);
  const headed = new Map<string, number>();
  for (const old of here) {
    const next = moves.get(old);
    if (next) headed.set(next, (headed.get(next) ?? 0) + 1);
  }
  const out = new Map<string, string>();
  for (const old of here) {
    const next = moves.get(old);
    if (next && !here.has(next) && headed.get(next) === 1) out.set(old, next);
  }
  return out;
}

function rekeyed<T>(record: Record<string, T>, names: string[]): Record<string, T> {
  const moves = landable(settledMoves(names), Object.keys(record));
  if (!moves.size) return record;
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [moves.get(k) ?? k, v]));
}

/** Every buyer name one sale still carries. */
function saleNames(sale: Sale, records: SaleRecord[]): string[] {
  return [
    ...records.filter((r) => r.saleId === sale.id).map((r) => r.buyer),
    ...Object.values(sale.claimOrder ?? {}).flat(),
    ...(sale.checkout?.responses ?? []).map((r) => r.facebookName),
  ];
}

export interface BuyerKeyedData {
  sales: Sale[];
  records: SaleRecord[];
  buyerNotes: Record<string, string>;
}

/** The same data with every provably old buyer key moved. Untouched parts keep their identity. */
export function migrateBuyerKeys<T extends BuyerKeyedData>(data: T): T {
  const sales = data.sales.map((sale) => {
    const names = saleNames(sale, data.records);
    const fulfillment = sale.fulfillment ? rekeyed(sale.fulfillment, names) : sale.fulfillment;
    let checkout = sale.checkout;
    if (checkout?.links) {
      // A hand pairing points a response row at a buyer key, so the values are the keys here.
      // The same care applies: a value only moves when its new key is not already pointed at.
      const moves = landable(settledMoves(names), Object.values(checkout.links));
      if (moves.size) {
        checkout = { ...checkout, links: Object.fromEntries(Object.entries(checkout.links).map(([row, k]) => [row, moves.get(k) ?? k])) };
      }
    }
    return fulfillment === sale.fulfillment && checkout === sale.checkout ? sale : { ...sale, fulfillment, checkout };
  });
  const names = [...data.records.map((r) => r.buyer), ...data.sales.flatMap((s) => saleNames(s, data.records))];
  const buyerNotes = rekeyed(data.buyerNotes, names);
  const salesSame = sales.every((s, i) => s === data.sales[i]);
  return salesSame && buyerNotes === data.buyerNotes ? data : { ...data, sales, buyerNotes };
}
