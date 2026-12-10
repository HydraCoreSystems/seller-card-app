/**
 * The proof on the paywall: the real rundown of the made up sample sale, so a seller sees what Pro
 * gives them before paying. It is built by the same code the rundown screen uses, from sample data
 * only. None of it is the seller's own data.
 */
import { readClaims } from './claimReport';
import { sampleData } from './demo';
import { buildRundown } from './rundown';
import { formatPrice } from './text';

export interface ProofRow {
  lot: number;
  name: string;
  winner: string;
  alternates: string[];
  price: string;
}

export interface Proof {
  rows: ProofRow[];
  buyers: { name: string; lots: number; total: string }[];
}

export const PAYWALL_OUTCOMES = [
  'Know exactly who owes you, and how much.',
  'Message every winner in a few taps.',
  'Keep paid and shipped straight, lot by lot.',
] as const;

export const PROOF_NOTE = 'A made up sale, built by the same rundown you get after your own. First comment in wins. Everyone behind them waits as an alternate.';

export function paywallProof(now = new Date()): Proof {
  const d = sampleData(now);
  const sale = d.sales[0];
  const r = buildRundown({ sale, profile: d.profile, report: readClaims(sale.claimText, sale, d.profile), records: d.records });
  return {
    rows: r.lots
      .filter((l) => l.winner)
      .map((l) => ({ lot: l.number, name: l.name, winner: l.winner as string, alternates: l.line, price: formatPrice(l.price) })),
    buyers: r.buyers.map((b) => ({ name: b.name, lots: b.lots.length, total: formatPrice(b.total) })),
  };
}
