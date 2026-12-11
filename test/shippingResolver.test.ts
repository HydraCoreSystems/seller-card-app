import { describe, expect, it } from 'vitest';
import { flatShipping } from '../src/core/chase';
import { reminderMessage } from '../src/core/chase';
import { buildCheckoutRows, deadlineState, matchResponses, profileForReminder, saleName } from '../src/core/checkout';
import { invoiceContent } from '../src/core/invoice';
import { saleMoney } from '../src/core/profit';
import { hasUncountedShipping, seasonCsv, seasonTotals } from '../src/core/season';
import { resolveCharge, typedCharge } from '../src/core/shippingCharge';
import type { CheckoutResponse, Profile, Sale, SaleRecord } from '../src/core/types';
import type { RundownBuyer } from '../src/core/rundown';

/**
 * Grade 1, item 6: one answer to "what does shipping add for this buyer", used the same way by checkout, the
 * invoice, the reminder, the profit view, the season totals and the tax export.
 */

const room = (shipping: string): Profile => ({
  sellerName: 'Dee Seller', sellerNumber: '', shipping, shippingDays: [], payment: 'PayPal', timeZone: 'Eastern', claimRules: '', defaultFormat: 'generic',
});
const closed = (over: Partial<Sale> = {}): Sale => ({
  id: 's1', formatId: 'generic', kind: 'sale', opens: null, closes: null, closeCall: '', claimRules: '', crossListing: '',
  lots: [], createdAt: '2026-11-01', closedAt: '2026-11-01', name: 'Dee November 1', ...over,
});
const form = (row: number, name: string, pickup: boolean): CheckoutResponse => ({
  row, timestamp: '', saleName: 'Dee November 1', facebookName: name, email: '', shipToName: name, street: '', city: '', state: '', zip: '',
  pickup, paymentMethod: 'Venmo', note: '',
});
const rec = (buyer: string, price: number, over: Partial<SaleRecord> = {}): SaleRecord => ({
  id: `r${buyer}${price}`, saleId: 's1', lotNumber: 1, plantName: 'Bowl', buyer, price, date: '2026-11-01', payment: 'paid', paidDate: '2026-11-02', ...over,
});

describe('the resolver itself', () => {
  it('pickup is zero, a typed amount beats the kept flat, the kept flat beats today, null stays unknown', () => {
    expect(resolveCharge({ pickup: true, typed: 9, saleFlat: 10, profileFlat: 10 })).toBe(0);
    expect(resolveCharge({ pickup: false, typed: 9, saleFlat: 10, profileFlat: 12 })).toBe(9);
    expect(resolveCharge({ pickup: false, typed: null, saleFlat: 10, profileFlat: 12 })).toBe(10);
    expect(resolveCharge({ pickup: false, saleFlat: undefined, profileFlat: 12 })).toBe(12);
    expect(resolveCharge({ pickup: false, saleFlat: null, profileFlat: 12 })).toBeNull();
    expect(resolveCharge({ pickup: false, saleFlat: undefined, profileFlat: null })).toBeNull();
  });
  it('a typed amount that cannot be read is refused, not turned into something else', () => {
    expect(typedCharge('8.50')).toEqual({ ok: true, value: 8.5 });
    expect(typedCharge('')).toEqual({ ok: true, value: null });
    for (const bad of ['8.999', '1 200', 'abc', '-3', '1e3', '99999999']) expect(typedCharge(bad)).toEqual({ ok: false });
  });
});

describe('a $20 pickup lot is $20 on every screen and in the tax file', () => {
  const sale = closed({ shippingCharge: 10, checkout: { importedMs: 0, responses: [form(2, 'Pat Moreno', true), form(3, 'Bo Two', false)] } });
  const records = [rec('Pat Moreno', 20), rec('Bo Two', 30)];
  const buyers: RundownBuyer[] = [
    { name: 'Pat Moreno', lots: [{ number: 1, name: 'Bowl', price: 20 }], total: 20, history: null, payment: 'paid' },
    { name: 'Bo Two', lots: [{ number: 2, name: 'Scarf', price: 30 }], total: 30, history: null, payment: 'paid' },
  ];
  const p = room('$10 flat');
  const match = matchResponses(sale.checkout!.responses, ['Pat Moreno', 'Bo Two'], saleName(sale, p));
  const rows = buildCheckoutRows({ buyers, match, fulfillment: sale.fulfillment, profile: p, deadline: deadlineState(sale, p, 0), saleFlat: sale.shippingCharge });

  it('checkout and the invoice show pickup as no shipping and a total of $20', () => {
    const pat = rows.find((r) => r.buyer === 'Pat Moreno')!;
    expect(pat.shippingCharge).toBe(0);
    expect(pat.totalOwed).toBe(20);
    const inv = invoiceContent(pat, p, '2026-11-01');
    expect(inv.totals.find((t) => t.strong)?.value).toBe('$20');
    expect(rows.find((r) => r.buyer === 'Bo Two')!.totalOwed).toBe(40);
  });

  it('the reminder carries no shipping for pickup', () => {
    const pat = rows.find((r) => r.buyer === 'Pat Moreno')!;
    const text = reminderMessage({ name: pat.buyer, lots: pat.lots, total: pat.plantsTotal }, profileForReminder(pat, p), '2026-11-01', null, 'generic');
    expect(text).not.toMatch(/shipping/i);
    expect(text).toContain('$20');
  });

  it('the profit view charges the one shipped buyer $10, not $20', () => {
    const m = saleMoney(sale, records, [], { profileFlat: flatShipping(p.shipping), venueName: '' });
    expect(m.shippingCharged).toBe(10);
    expect(m.takenIn).toBe(60);
  });

  it('the season totals and the tax export count shipping once, for the buyer who shipped', () => {
    const t = seasonTotals(records, [sale], 'season', 10)[0];
    expect(t).toMatchObject({ gross: 50, shipping: 10 });
    const csv = seasonCsv(records, [sale], '2026', 10).split('\r\n');
    expect(csv[csv.length - 2]).toBe('2026 total,2,50.00,10.00,60.00,0.00');
  });
});

describe('a charge typed for one buyer counts in the season and the export', () => {
  const sale = closed({ shippingCharge: null, fulfillment: { patmoreno: { shippingCharge: 7.5 } } });
  const records = [rec('Pat Moreno', 20), rec('Bo Two', 30)];

  it('adds the typed amount and leaves out only the buyer still unknown', () => {
    expect(seasonTotals(records, [sale], 'season', null)[0].shipping).toBe(7.5);
    expect(saleMoney(sale, records, [], {}).shippingCharged).toBe(7.5);
  });

  it('shows the totals note only while a charge is still unknown', () => {
    expect(hasUncountedShipping(records, [sale])).toBe(true);
    const typedBoth = closed({ shippingCharge: null, fulfillment: { patmoreno: { shippingCharge: 7.5 }, botwo: { shippingCharge: 9 } } });
    expect(hasUncountedShipping(records, [typedBoth])).toBe(false);
    expect(seasonTotals(records, [typedBoth], 'season', null)[0].shipping).toBe(16.5);
  });

  it('a pickup buyer is never unknown, even in a tiered sale', () => {
    const tiered = closed({ shippingCharge: null, checkout: { importedMs: 0, responses: [form(2, 'Pat Moreno', true), form(3, 'Bo Two', true)] } });
    expect(hasUncountedShipping(records, [tiered])).toBe(false);
    expect(seasonTotals(records, [tiered], 'season', null)[0].shipping).toBe(0);
  });
});

describe('the flat amount in the shipping line is read for certain or not at all', () => {
  it.each([
    ['$8 flat', 8],
    ['$8.50 flat', 8.5],
    ['Ground $1,200 freight', 1200],
    ['$12,50', 12.5],
  ])('"%s" is %s', (text, want) => expect(flatShipping(text)).toBe(want));
  it.each(['$8.999 flat', '$1 200 freight', '$5 first, $1 each more', 'free shipping', '', '$8,5'])('"%s" is not one certain amount', (text) =>
    expect(flatShipping(text)).toBeNull(),
  );
});

describe('two different names stay two buyers in shipping and every total', () => {
  it('counts shipping once for each of two Chinese names', () => {
    const sale = closed({ shippingCharge: 8 });
    const records = [rec('李雷', 20), rec('韩梅梅', 30), rec('李雷', 5)];
    expect(seasonTotals(records, [sale], 'season', null)[0]).toMatchObject({ gross: 55, shipping: 16 });
    expect(saleMoney(sale, records, [], {}).shippingCharged).toBe(16);
  });
});

describe('a name that has something in it never keys to nothing', () => {
  it('keeps marks and symbols rather than folding to an empty key', async () => {
    const { buyerKey } = await import('../src/core/buyers');
    expect(buyerKey('!!!')).not.toBe('');
    expect(buyerKey('!!!')).not.toBe(buyerKey('???'));
    expect(buyerKey('李雷')).not.toBe(buyerKey('韩梅梅'));
    expect(buyerKey('  ')).toBe('');
    expect(buyerKey('Dee  BRADSHAW')).toBe(buyerKey('dee bradshaw'));
  });
});
