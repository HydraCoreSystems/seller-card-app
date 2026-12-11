/**
 * The money chase. After a showcase closes, each buyer still waiting to pay gets a polite
 * reminder the seller copies or sends in one tap, with their lots, their total, the shipping
 * and the seller's payment handles filled in.
 */
import { itemWords, showcaseWord } from './brand';
import { firstName } from './buyers';
import { formatDeadline } from './secondChance';
import { dollarAmounts, formatDay, formatPrice, joinLines } from './text';
import type { Profile } from './types';
import type { RundownBuyer } from './rundown';

/**
 * The shipping charge when the seller's shipping text names one plain amount, like "$8 flat".
 * The amount is read by the one money parser, so "$1,200 flat" is 1200 and "$10.999 flat"
 * is refused whole. Two amounts, or none, or a refused one, mean the text is not one flat
 * charge and the answer is null.
 */
export function flatShipping(text: string): number | null {
  const amounts = dollarAmounts(text);
  return amounts.length === 1 ? amounts[0] : null;
}

export function reminderMessage(
  buyer: Pick<RundownBuyer, 'name' | 'lots' | 'total'>,
  profile: Profile,
  day: string,
  payByMs: number | null,
  formatId?: string | null,
): string {
  const ship = profile.shipping.trim();
  const flat = flatShipping(ship);
  const totals =
    flat !== null
      ? [`${itemWords(formatId).Many}: ${formatPrice(buyer.total)}`, `Shipping: ${formatPrice(flat)}`, `Total: ${formatPrice(buyer.total + flat)}`]
      : ship
        ? [`${itemWords(formatId).Many}: ${formatPrice(buyer.total)}`, `Shipping: ${ship}`]
        : [`Total: ${formatPrice(buyer.total)}`];
  return joinLines([
    `Hi ${firstName(buyer.name)}! A friendly reminder about your lots from my ${showcaseWord(formatId).toLowerCase()} on ${formatDay(day)}.`,
    '',
    ...buyer.lots.map((l) => `Lot ${l.number}, ${l.name}${l.price !== null ? `, ${formatPrice(l.price)}` : ''}`),
    '',
    ...totals,
    '',
    profile.payment.trim() ? `Payment: ${profile.payment.trim()}` : null,
    payByMs !== null ? `Please send it by ${formatDeadline(payByMs, profile)}.` : null,
    'Thank you!',
  ]);
}
