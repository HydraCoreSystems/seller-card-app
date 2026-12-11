/**
 * What one buyer is charged for shipping, answered in one place. Checkout, the invoice,
 * the payment reminder, profit, season totals and the season file all read this resolver,
 * so a buyer can never be free on the invoice and charged in the tax file.
 *
 * Knowing the charge means knowing whether the buyer picked local pickup, and that answer
 * lives on their checkout response. Matching responses to winners therefore lives here
 * too, beside the resolver that needs it; checkout.ts passes both back out under their
 * old names.
 */
import { SHOWCASE } from './brand';
import { buyerKey } from './buyers';
import { MONTHS, isValidPrice, parseDay } from './text';
import type { CheckoutResponse, Profile, Sale } from './types';

/** What the form calls this sale, so responses arrive tagged by sale. */
export function saleName(sale: Pick<Sale, 'name' | 'opens' | 'createdAt'>, profile: Pick<Profile, 'venueName'>): string {
  const typed = sale.name?.trim();
  if (typed) return typed;
  const day = sale.opens?.day ?? sale.createdAt;
  const { m, d } = parseDay(day);
  return `${profile.venueName?.trim() || SHOWCASE} ${MONTHS[m - 1]} ${d}`;
}

export interface MatchResult {
  /** The response that counts for each winner, by buyerKey. The latest one wins when a buyer sent two. */
  matched: Map<string, CheckoutResponse>;
  /** Responses whose Facebook name matches no winner. Never merged, never guessed at. */
  unmatched: CheckoutResponse[];
  /** Responses tagged for a different sale. */
  otherSale: CheckoutResponse[];
  /** Earlier responses from a buyer who sent the form again. */
  superseded: CheckoutResponse[];
}

const nameKey = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Matches each response to a winner by Facebook name, the way claims are matched: case, spacing and
 * punctuation set aside, nothing else. A name that matches no winner is set aside for the seller. A
 * seller can pair one by hand (links: response row to buyer key); that is the seller's call, not ours.
 */
export function matchResponses(
  responses: CheckoutResponse[],
  winners: string[],
  thisSale: string,
  links: Record<number, string> = {},
): MatchResult {
  const winnerKeys = new Set(winners.map(buyerKey).filter(Boolean));
  const out: MatchResult = { matched: new Map(), unmatched: [], otherSale: [], superseded: [] };
  for (const r of responses) {
    if (r.saleName.trim() && nameKey(r.saleName) !== nameKey(thisSale)) {
      out.otherSale.push(r);
      continue;
    }
    const linked = links[r.row];
    const key = linked && winnerKeys.has(linked) ? linked : buyerKey(r.facebookName);
    if (!key || !winnerKeys.has(key)) {
      out.unmatched.push(r);
      continue;
    }
    const earlier = out.matched.get(key);
    if (earlier) out.superseded.push(earlier);
    out.matched.set(key, r);
  }
  return out;
}

/**
 * One buyer's shipping charge, or null while it is still unknown. In order:
 *
 * 1. Local pickup on the buyer's matched checkout response is zero, everywhere, whatever
 *    anyone typed.
 * 2. A charge the seller typed for this buyer counts as typed, over any flat amount.
 * 3. The flat charge kept on the sale when it closed. Null there means the sale ran with
 *    tiered shipping, so the charge stays unknown until the seller types one; a profile
 *    changed to a flat line later never rewrites a closed sale.
 * 4. Only a sale with no charge kept on it at all (still open, or closed before the charge
 *    was kept) falls back to the profile's flat amount today.
 *
 * A stored amount that is not a usable amount of money resolves to unknown rather than
 * to some other number, and every known charge is settled to the cent here, so checkout,
 * invoice, reminder, profit, season and export add up the same cents.
 */
export function resolveShippingCharge({
  pickup,
  typed,
  saleCharge,
  fallback,
}: {
  pickup?: boolean;
  /** The per buyer charge the seller typed, when there is one. */
  typed?: number | null;
  /** The sale's own kept charge: a flat amount, null for tiered, undefined when none was kept. */
  saleCharge?: number | null;
  /** The profile's flat amount today, for a sale that kept no charge of its own. */
  fallback?: number | null;
}): number | null {
  if (pickup) return 0;
  const chosen = typed !== null && typed !== undefined ? typed : saleCharge !== undefined ? saleCharge : fallback ?? null;
  if (chosen === null || !isValidPrice(chosen)) return null;
  return Math.round(chosen * 100) / 100;
}

/**
 * The resolved charge for every buyer of one sale, by buyerKey: the sale's checkout
 * responses matched to those buyers exactly as the checkout screen matches them (this
 * sale's tag, the seller's hand pairings, the latest response counting), each buyer's
 * typed charge, the sale's kept charge, then the fallback. Pass every buyer the sale's
 * records name, paid or not, so the matching sees the same winners the rundown does;
 * which of them count is the caller's own question. The venue name is what an unnamed
 * sale was tagged with on the form, so a caller that has the profile passes it.
 */
export function shippingChargesForSale(
  sale: Sale,
  buyerNames: string[],
  { fallback = null, venueName }: { fallback?: number | null; venueName?: string } = {},
): Map<string, number | null> {
  const match = matchResponses(sale.checkout?.responses ?? [], buyerNames, saleName(sale, { venueName }), sale.checkout?.links);
  const out = new Map<string, number | null>();
  for (const name of buyerNames) {
    const key = buyerKey(name);
    if (out.has(key)) continue;
    out.set(
      key,
      resolveShippingCharge({
        pickup: match.matched.get(key)?.pickup ?? false,
        typed: sale.fulfillment?.[key]?.shippingCharge,
        saleCharge: sale.shippingCharge,
        fallback,
      }),
    );
  }
  return out;
}
