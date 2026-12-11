/**
 * The money chase. After a showcase closes, each buyer still waiting to pay gets a polite
 * reminder the seller copies or sends in one tap, with their lots, their total, the shipping
 * and the seller's payment handles filled in.
 */
import { itemWords, showcaseWord } from './brand';
import { firstName } from './buyers';
import { formatDeadline } from './secondChance';
import { formatDay, formatPrice, joinLines, parsePrice } from './text';
import type { Profile } from './types';
import type { RundownBuyer } from './rundown';

/**
 * The shipping charge when the seller's shipping text names one plain amount, like "$8 flat" or "$1,200 freight".
 * Null when it names none, names more than one, or names an amount that cannot be read for certain
 * (like "$8.999" or "$1 200"), so the seller is asked instead of the app guessing.
 */
export function flatShipping(text: string): number | null {
  const amounts = [...text.matchAll(/\$\s?\d[\d,]*(?:\.\d+)?(?:[ \u00a0]\d{3}(?!\d))?/g)].map((m) => m[0]);
  if (amounts.length !== 1) return null;
  return parsePrice(amounts[0]);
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
