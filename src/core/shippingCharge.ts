/**
 * The one answer to "what does shipping add for this buyer". Checkout, the invoice, the payment reminder, the
 * profit view, the season totals and the tax export all ask here, so they can never disagree.
 *
 * Pickup is always zero. Otherwise an amount the seller typed for that buyer wins, then the flat amount the sale
 * was closed with (kept on the sale), then the room's flat amount today. Null means the charge is still unknown.
 */
import { parsePrice } from './text';

export interface ChargeInputs {
  /** The buyer chose local pickup on the checkout form. */
  pickup: boolean;
  /** What the seller typed for this buyer. */
  typed?: number | null;
  /** The flat amount kept on the sale when it closed. Null there means the sale had tiered shipping. Undefined means not kept yet. */
  saleFlat?: number | null;
  /** The flat amount in the seller's shipping line today. */
  profileFlat: number | null;
}

export function resolveCharge({ pickup, typed, saleFlat, profileFlat }: ChargeInputs): number | null {
  if (pickup) return 0;
  if (typed !== undefined && typed !== null) return typed;
  if (saleFlat !== undefined) return saleFlat;
  return profileFlat;
}

/** What the seller typed into a shipping box: empty clears it, a good amount is kept, anything else is refused. */
export function typedCharge(text: string): { ok: true; value: number | null } | { ok: false } {
  if (!text.trim()) return { ok: true, value: null };
  const n = parsePrice(text);
  return n === null ? { ok: false } : { ok: true, value: n };
}
