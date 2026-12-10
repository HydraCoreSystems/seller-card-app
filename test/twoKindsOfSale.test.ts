import { describe, expect, it } from 'vitest';
import { trackClaims } from '../src/core/claims';
import { buildCheckoutRows, closeoutComment, deadlineState, matchResponses, winnerMessage } from '../src/core/checkout';
import { getFormat } from '../src/core/formats';
import { buildRundown } from '../src/core/rundown';
import { numberLots } from '../src/core/sale';
import { DASH_PATTERN } from '../src/core/text';
import type { FormatId, Plant, Profile, Sale } from '../src/core/types';

/**
 * One run of a whole sale in logic only: build the lots, write the announcement, read the claims in the pasted thread,
 * work out who won, and write the checkout message. Run once for a plant seller in the Commons format and once for
 * someone selling anything else, so neither can break while the other is fixed.
 */

function item(i: number, name: string, price: number): Plant {
  return { id: `p${i}`, name, noid: false, price, kind: 'sale', photoUri: null, notes: '', sold: false, createdAt: '2026-11-09' };
}

function profileFor(formatId: FormatId): Profile {
  return {
    sellerName: formatId === 'commons' ? 'Gathering Moss' : 'Dee Bradshaw',
    sellerNumber: '',
    shipping: 'USPS Ground Advantage, $9 flat',
    shippingDays: [1],
    payment: 'PayPal, Venmo',
    timeZone: 'Eastern',
    claimRules: 'First claim wins. Pay within 24 hours.',
    defaultFormat: formatId,
    growerNumber: formatId === 'commons' ? '12' : '',
  };
}

function saleFor(formatId: FormatId, goods: Plant[]): Sale {
  return {
    id: 's1', formatId, kind: 'sale', opens: { day: '2026-11-10', time: '19:00' }, closes: null, closeCall: '',
    claimRules: 'First claim wins. Pay within 24 hours.', crossListing: '', createdAt: '2026-11-09', lots: numberLots(goods),
  };
}

// The first claim in the thread by the clock is the oldest, and it is pasted LAST for lot 1, so paste order cannot be what wins.
const THREAD = (a: string, b: string, c: string) =>
  [
    'Seller', 'Author', 'Lot 1: ' + a + ' $20', '2h', 'Like', 'Reply',
    'Pat Moreno', 'claim', '3m', 'Like', 'Reply',
    'Casey Lindqvist', 'claim', '9m', 'Like', 'Reply',
    'Seller', 'Author', 'Lot 2: ' + b + ' $15', '2h', 'Like', 'Reply',
    'Casey Lindqvist', 'claim', '8m', 'Like', 'Reply',
    'Seller', 'Author', 'Lot 3: ' + c + ' $30', '2h', 'Like', 'Reply',
    'Pat Moreno', 'claim', '7m', 'Like', 'Reply',
  ].join('\n');

const CASES: { label: string; formatId: FormatId; goods: Plant[]; words: { one: string; many: string } }[] = [
  {
    label: 'a plant sale in the Commons format',
    formatId: 'commons',
    goods: [item(1, 'Hoya carnosa', 20), item(2, 'Hoya kerrii', 15), item(3, 'Hoya linearis', 30)],
    words: { one: 'plant', many: 'plants' },
  },
  {
    label: 'a sale of anything else, with no plants in it',
    formatId: 'generic',
    goods: [item(1, 'Blue Pyrex mixing bowl', 20), item(2, 'Hand knit wool scarf', 15), item(3, 'Brass candlestick pair', 30)],
    words: { one: 'item', many: 'items' },
  },
];

describe.each(CASES)('$label, start to finish in logic', ({ formatId, goods, words }) => {
  const profile = profileFor(formatId);
  const sale = saleFor(formatId, goods);
  const thread = THREAD(goods[0].name, goods[1].name, goods[2].name);

  it('writes an announcement with every lot, the shipping and the payment', () => {
    const text = getFormat(formatId).announcement({ profile, sale });
    expect(text).toContain(`${goods.length} `);
    for (const lot of sale.lots) expect(getFormat(formatId).listing({ profile, sale, lot })).toContain(lot.name);
    expect(text).toContain(profile.shipping);
    expect(text).toContain(profile.payment);
    expect(DASH_PATTERN.test(text)).toBe(false);
  });

  it('gives each lot to the claim that arrived first and keeps the rest as alternates, with no tie state', () => {
    const report = trackClaims(thread, { sellerName: profile.sellerName });
    const rundown = buildRundown({ sale, profile, report, records: [] });
    const byLot = Object.fromEntries(rundown.lots.map((l) => [l.number, l]));
    // Casey's claim on lot 1 is 9 minutes old, Pat's is 3: Casey arrived first although Pat is pasted first.
    expect(byLot[1].winner).toBe('Casey Lindqvist');
    expect(byLot[1].line).toEqual(['Pat Moreno']);
    expect(byLot[2].winner).toBe('Casey Lindqvist');
    expect(byLot[2].line).toEqual([]);
    expect(byLot[3].winner).toBe('Pat Moreno');
    expect(rundown.lotsClaimed).toBe(3);
    const owed = Object.fromEntries(rundown.buyers.map((b) => [b.name, b.total]));
    expect(owed).toEqual({ 'Casey Lindqvist': 35, 'Pat Moreno': 30 });
    // No lot is ever left open between two claims, and nothing waits on the seller to choose.
    expect(JSON.stringify(rundown)).not.toMatch(/tie|tied|seller.?(call|pick|choice|judg)/i);
  });

  it('writes the checkout messages in the words of the sale', () => {
    const report = trackClaims(thread, { sellerName: profile.sellerName });
    const rundown = buildRundown({ sale, profile, report, records: [] });
    const rows = buildCheckoutRows({
      buyers: rundown.buyers, match: matchResponses([], rundown.buyers.map((b) => b.name), 'x'), fulfillment: undefined, profile,
      deadline: deadlineState(sale, profile, 0),
    });
    const casey = rows.find((r) => r.buyer === 'Casey Lindqvist')!;
    const message = winnerMessage(casey, sale, profile, 'https://example.com/form', null);
    expect(message).toContain('Lot 1, ' + goods[0].name);
    expect(message).toContain(`you won in my ${formatId === 'commons' ? 'grower showcase' : 'sale'} on`);
    expect(message).toContain('Your total with shipping is $44.');
    const late = winnerMessage(casey, sale, profile, 'https://example.com/form', Date.parse('2026-11-12T12:00:00Z'));
    expect(late).toContain(`your ${words.many} go to the next in line`);
    const closeout = closeoutComment(sale, profile);
    expect(closeout).toContain(`the ${words.one} goes to the next in line`);
    const other = formatId === 'commons' ? 'item' : 'plant';
    for (const text of [message, late, closeout]) {
      expect(text).not.toMatch(new RegExp(`\\b${other}s?\\b`, 'i'));
      expect(DASH_PATTERN.test(text.replace('https://example.com/form', ''))).toBe(false);
    }
  });
});
