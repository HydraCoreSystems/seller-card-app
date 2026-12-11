/**
 * Grade 1 items 6 and 7 of the December 11, 2026 build 13 audit, as real assertions:
 * one shipping charge resolver for checkout, invoice, reminder, profit, season and
 * export, and money parsing that refuses doubt out loud. The fixtures are the audit's
 * own logged cases, with the seams around them.
 */
import { describe, expect, it } from 'vitest';
import { flatShipping, reminderMessage } from '../src/core/chase';
import { buildCheckoutRows, matchResponses, profileForReminder } from '../src/core/checkout';
import { invoiceContent } from '../src/core/invoice';
import { saleMoney } from '../src/core/profit';
import { priceIn, type RundownBuyer } from '../src/core/rundown';
import { parseCsv, readSaleSheet } from '../src/core/saleSheet';
import { hasUncountedShipping, seasonCsv, seasonTotals } from '../src/core/season';
import { resolveShippingCharge } from '../src/core/shipping';
import { MAX_PRICE, parsePrice } from '../src/core/text';
import type { CheckoutResponse, Profile, Sale, SaleRecord } from '../src/core/types';

const profile = (over: Partial<Profile> = {}): Profile => ({
  sellerName: 'Seller', sellerNumber: '', shipping: '$10 flat', shippingDays: [], payment: 'PayPal',
  timeZone: '', claimRules: '', defaultFormat: 'generic', ...over,
});
const response = (over: Partial<CheckoutResponse> = {}): CheckoutResponse => ({
  row: 2, timestamp: '', saleName: '', facebookName: 'Ann A', email: '', shipToName: '', street: '',
  city: '', state: '', zip: '', pickup: false, paymentMethod: '', note: '', ...over,
});
const sale = (over: Partial<Sale> = {}): Sale => ({
  id: 's1', formatId: 'generic', kind: 'sale', opens: null, closes: null, closeCall: '', claimRules: '',
  crossListing: '', createdAt: '2026-10-01', closedAt: '2026-10-10', shippingCharge: 10,
  lots: [1, 2, 3].map((n) => ({ number: n, plantId: null, name: `P${n}`, noid: false, price: 20, description: '', photoUri: null })),
  ...over,
});
const rec = (over: Partial<SaleRecord> = {}): SaleRecord => ({
  id: 'r1', saleId: 's1', lotNumber: 1, plantName: 'P1', buyer: 'Ann A', price: 20,
  date: '2026-10-10', payment: 'paid', paidDate: '2026-10-11', ...over,
});
const pickupSale = (over: Partial<Sale> = {}) =>
  sale({ checkout: { importedMs: 1, responses: [response({ pickup: true })] }, ...over });
const buyer = (name: string, total: number): RundownBuyer => ({
  name, lots: [{ number: 1, name: 'P1', price: total }], total, history: null, payment: null,
});
const rowsFor = (s: Sale, buyers: RundownBuyer[], responses: CheckoutResponse[], p = profile()) =>
  buildCheckoutRows({
    buyers,
    match: matchResponses(responses, buyers.map((b) => b.name), 'Sale October 1', s.checkout?.links),
    fulfillment: s.fulfillment,
    profile: p,
    deadline: { state: 'none' },
    sale: s,
  });

describe('item 6: local pickup is zero everywhere', () => {
  it('never shows a paid 20 dollar pickup lot as 30 in profit, season or the tax file', () => {
    const s = pickupSale();
    const recs = [rec()];
    expect(saleMoney(s, recs, [])).toMatchObject({ claimed: 20, shippingCharged: 0, takenIn: 20 });
    expect(seasonTotals(recs, [s], 'season', null)[0]).toMatchObject({ gross: 20, shipping: 0 });
    const csv = seasonCsv(recs, [s], '2026', null);
    expect(csv).toContain('2026 total,1,20.00,0.00,20.00,0.00');
    expect(csv).not.toContain('30.00');
    expect(hasUncountedShipping(recs, [s])).toBe(false);
  });

  it('charges the other buyer in the same sale, once, however many lots they paid for', () => {
    const s = pickupSale();
    const recs = [rec(), rec({ id: 'r2', lotNumber: 2, buyer: 'Bo B' }), rec({ id: 'r3', lotNumber: 3, buyer: 'Bo B' })];
    expect(saleMoney(s, recs, []).shippingCharged).toBe(10);
    expect(seasonTotals(recs, [s], 'season', null)[0].shipping).toBe(10);
  });

  it('builds the invoice and the reminder from the same resolved row', () => {
    const s = pickupSale();
    const [row] = rowsFor(s, [buyer('Ann A', 20)], s.checkout!.responses);
    expect(row).toMatchObject({ pickup: true, shippingCharge: 0, totalOwed: 20, totalKnown: true });
    expect(invoiceContent(row, profile(), '2026-10-11').totals).toEqual([
      { label: 'Items', value: '$20' },
      { label: 'Local pickup', value: 'No shipping' },
      { label: 'Total', value: '$20', strong: true },
    ]);
    const reminder = reminderMessage(buyer('Ann A', 20), profileForReminder(row, profile()), '2026-10-10', null);
    expect(reminder).toContain('Total: $20');
    expect(reminder).not.toContain('Shipping:');
  });

  it('reads pickup off the response this sale was tagged with, and no other sale', () => {
    const p = profile({ venueName: 'Hoya Swap' });
    const tagged = sale({ checkout: { importedMs: 1, responses: [response({ pickup: true, saleName: 'Hoya Swap October 1' })] } });
    expect(saleMoney(tagged, [rec()], [], p).shippingCharged).toBe(0);
    expect(seasonTotals([rec()], [tagged], 'season', null, p)[0].shipping).toBe(0);
    const other = sale({ checkout: { importedMs: 1, responses: [response({ pickup: true, saleName: 'Hoya Swap September 3' })] } });
    expect(saleMoney(other, [rec()], [], p).shippingCharged).toBe(10);
    expect(seasonTotals([rec()], [other], 'season', null, p)[0].shipping).toBe(10);
  });

  it('lets the latest response count, and a hand pairing count, exactly as checkout does', () => {
    const changed = sale({
      checkout: { importedMs: 1, responses: [response({ row: 2, pickup: true }), response({ row: 5, pickup: false })] },
    });
    expect(saleMoney(changed, [rec()], []).shippingCharged).toBe(10);
    const paired = sale({
      checkout: { importedMs: 1, responses: [response({ row: 2, facebookName: 'Ann A.', pickup: true })], links: { 2: 'anna' } },
    });
    // "Ann A." keys to the winner anyway; a name that matches nobody needs the pairing.
    const pairedByHand = sale({
      checkout: { importedMs: 1, responses: [response({ row: 2, facebookName: 'Annie', pickup: true })], links: { 2: 'anna' } },
    });
    expect(saleMoney(paired, [rec()], []).shippingCharged).toBe(0);
    expect(saleMoney(pairedByHand, [rec()], []).shippingCharged).toBe(0);
    const unpaired = sale({ checkout: { importedMs: 1, responses: [response({ facebookName: 'Annie', pickup: true })] } });
    expect(saleMoney(unpaired, [rec()], []).shippingCharged).toBe(10);
  });
});

describe('item 6: a typed tiered charge counts, and the note only while one is unknown', () => {
  const tiered = (over: Partial<Sale> = {}) => sale({ shippingCharge: null, ...over });
  const typed = () => tiered({ fulfillment: { anna: { shippingCharge: 25 } } });

  it('counts the typed 25 in profit, season and the export, with no note left', () => {
    expect(saleMoney(typed(), [rec()], [])).toMatchObject({ shippingCharged: 25, takenIn: 45 });
    expect(seasonTotals([rec()], [typed()], 'season', null)[0]).toMatchObject({ gross: 20, shipping: 25 });
    expect(seasonCsv([rec()], [typed()], '2026', null)).toContain('2026 total,1,20.00,25.00,45.00,0.00');
    expect(hasUncountedShipping([rec()], [typed()])).toBe(false);
  });

  it('raises the note only for a paying buyer whose charge is still unknown', () => {
    expect(hasUncountedShipping([rec()], [tiered()])).toBe(true);
    expect(hasUncountedShipping([rec({ payment: undefined, paidDate: undefined })], [tiered()])).toBe(false);
    expect(hasUncountedShipping([rec({ payment: 'never', paidDate: undefined })], [tiered()])).toBe(false);
    expect(hasUncountedShipping([rec()], [pickupSale({ shippingCharge: null })])).toBe(false);
    expect(hasUncountedShipping([], [tiered()])).toBe(false);
    // One typed, one still unknown: the note stays.
    const both = [rec(), rec({ id: 'r2', lotNumber: 2, buyer: 'Bo B' })];
    expect(hasUncountedShipping(both, [typed()])).toBe(true);
    expect(seasonTotals(both, [typed()], 'season', null)[0].shipping).toBe(25);
  });

  it('sends the typed charge through the invoice and the reminder, over a flat room too', () => {
    const s = sale({ fulfillment: { anna: { shippingCharge: 15 } } });
    const [row] = rowsFor(s, [buyer('Ann A', 20)], []);
    expect(row).toMatchObject({ shippingCharge: 15, totalOwed: 35, totalKnown: true });
    expect(invoiceContent(row, profile(), '2026-10-11').totals).toContainEqual({ label: 'Shipping', value: '$15' });
    expect(reminderMessage(buyer('Ann A', 20), profileForReminder(row, profile()), '2026-10-10', null)).toContain(
      'Items: $20\nShipping: $15\nTotal: $35',
    );
    expect(saleMoney(s, [rec()], []).shippingCharged).toBe(15);
    expect(seasonTotals([rec()], [s], 'season', null)[0].shipping).toBe(15);
  });

  it('keeps a closed sale on its own charge when the profile changes after', () => {
    const changed = profile({ shipping: '$12 flat' });
    const [flat] = rowsFor(sale(), [buyer('Ann A', 20)], [], changed);
    expect(flat.shippingCharge).toBe(10);
    expect(reminderMessage(buyer('Ann A', 20), profileForReminder(flat, changed), '2026-10-10', null)).toContain('Shipping: $10\nTotal: $30');
    const [unknown] = rowsFor(tiered(), [buyer('Ann A', 20)], [], changed);
    expect(unknown).toMatchObject({ shippingCharge: null, totalKnown: false, shippingNote: null });
    const reminder = reminderMessage(buyer('Ann A', 20), profileForReminder(unknown, changed), '2026-10-10', null);
    expect(reminder).toContain('Shipping: to be confirmed');
    expect(reminder).not.toContain('$12');
    expect(reminder).not.toContain('Total:');
    expect(invoiceContent(unknown, changed, '2026-10-11').totals).toContainEqual({ label: 'Shipping', value: 'To be confirmed' });
  });

  it('falls back to the profile flat line only for a sale that kept no charge, the same in profit and season', () => {
    const old = sale({ shippingCharge: undefined });
    delete old.shippingCharge;
    const p = profile({ shipping: '$6 flat' });
    expect(saleMoney(old, [rec()], [], p).shippingCharged).toBe(6);
    expect(seasonTotals([rec()], [old], 'season', 6, p)[0].shipping).toBe(6);
    expect(hasUncountedShipping([rec()], [old], 6, p)).toBe(false);
    expect(hasUncountedShipping([rec()], [old], null, p)).toBe(true);
    const [row] = rowsFor(old, [buyer('Ann A', 20)], [], p);
    expect(row.shippingCharge).toBe(6);
  });

  it('charges two buyers with Chinese names two shipping amounts, not one', () => {
    const recs = [rec({ buyer: '李雷' }), rec({ id: 'r2', lotNumber: 2, buyer: '韩梅梅' })];
    expect(saleMoney(sale(), recs, []).shippingCharged).toBe(20);
    expect(seasonTotals(recs, [sale()], 'season', null)[0].shipping).toBe(20);
    expect(seasonCsv(recs, [sale()], '2026', null)).toContain('2026 total,2,40.00,20.00,60.00,0.00');
  });

  it('resolves in one order, and an unusable stored amount is unknown, never another number', () => {
    expect(resolveShippingCharge({ pickup: true, typed: 25, saleCharge: 10, fallback: 6 })).toBe(0);
    expect(resolveShippingCharge({ typed: 25, saleCharge: 10, fallback: 6 })).toBe(25);
    expect(resolveShippingCharge({ typed: 0, saleCharge: 10 })).toBe(0);
    expect(resolveShippingCharge({ saleCharge: 10, fallback: 6 })).toBe(10);
    expect(resolveShippingCharge({ saleCharge: null, fallback: 6 })).toBeNull();
    expect(resolveShippingCharge({ fallback: 6 })).toBe(6);
    expect(resolveShippingCharge({})).toBeNull();
    expect(resolveShippingCharge({ typed: Number.NaN, saleCharge: 10 })).toBeNull();
    expect(resolveShippingCharge({ typed: Number.POSITIVE_INFINITY })).toBeNull();
    expect(resolveShippingCharge({ typed: -5 })).toBeNull();
    expect(resolveShippingCharge({ typed: 12.345 })).toBe(12.35);
  });
});

describe('item 7: money parsing refuses doubt out loud', () => {
  it('reads plain, grouped and decimal comma amounts', () => {
    const cases: [string, number][] = [
      ['25', 25], ['$25', 25], ['$ 25', 25], [' 25.00 ', 25], ['25.5', 25.5], ['0', 0], ['0.00', 0],
      ['1,200', 1200], ['$1,200', 1200], ['$1,234,567.89', 1234567.89], ['12,345', 12345],
      ['12,50', 12.5], ['12,5', 12.5], ['1,20', 1.2], ['1.200,50', 1200.5], ['$12,50', 12.5],
      [String(MAX_PRICE), MAX_PRICE],
    ];
    for (const [text, want] of cases) expect(parsePrice(text), text).toBe(want);
  });

  it('refuses spaced digits, three decimals, broken groups, words and runaway digits', () => {
    const refused = [
      '12 34', '1 200', '$12 34', '10.999', '$10.999', '1.200', '12,3456', '1234,567', '1,200,50',
      '12.5.2', '-25', '+25', '1e3', '25 dollars', 'abc', '', '$', '.50', '25.', '25,', '$$25',
      '9'.repeat(400), '9'.repeat(30), String(MAX_PRICE + 1), '1,000,000,001',
    ];
    for (const text of refused) expect(parsePrice(text), text).toBeNull();
  });

  it('reads grouped thousands in flat shipping, and refuses a cut or doubled amount', () => {
    expect(flatShipping('$1,200 flat')).toBe(1200);
    expect(flatShipping('$8 flat')).toBe(8);
    expect(flatShipping('USPS Priority $12.50 per box')).toBe(12.5);
    expect(flatShipping('Shipping is $8.')).toBe(8);
    expect(flatShipping('$12,50 flat')).toBe(12.5);
    expect(flatShipping('$10.999 flat')).toBeNull();
    expect(flatShipping('$8 first plant, $2 each after')).toBeNull();
    expect(flatShipping(`$${'9'.repeat(400)} flat`)).toBeNull();
    expect(flatShipping('Free shipping')).toBeNull();
  });

  it('reads a lot comment price by the same parser', () => {
    expect(priceIn('Hoya polyneura $15')).toBe(15);
    expect(priceIn('Rare fern $1,200')).toBe(1200);
    expect(priceIn('Rare fern $10.999')).toBeNull();
    expect(priceIn(`Rare fern $${'9'.repeat(400)}`)).toBeNull();
    expect(priceIn('Hoya polyneura')).toBeNull();
    expect(priceIn(null)).toBeNull();
  });

  it('imports a semicolon sheet price of 12,50 as 12.50, never 1250', () => {
    const read = readSaleSheet(parseCsv('Item name;Price\nFern;12,50'));
    expect(read).toMatchObject({ ok: true, problems: [] });
    if (read.ok) expect(read.lots).toEqual([{ row: 2, name: 'Fern', noid: false, price: 12.5, description: '' }]);
  });

  it('flags a doubtful sheet row by row instead of importing a changed amount', () => {
    for (const price of ['12 34', '10.999', '9'.repeat(400), '-25']) {
      const read = readSaleSheet(parseCsv(`Item name;Price\nFern;${price}`));
      expect(read.ok, price).toBe(true);
      if (read.ok) {
        expect(read.lots, price).toEqual([]);
        expect(read.problems, price).toHaveLength(1);
        expect(read.problems[0].row).toBe(2);
      }
    }
    const grouped = readSaleSheet(parseCsv('Item name,Price\nFern,"$1,200"'));
    if (grouped.ok) expect(grouped.lots[0].price).toBe(1200);
    // A workbook cell arrives as its raw number text, so it takes the same road.
    const xlsxShaped = readSaleSheet([['Item name', 'Price'], ['Fern', '10.999'], ['Moss', '12.5']]);
    if (xlsxShaped.ok) {
      expect(xlsxShaped.lots.map((l) => l.price)).toEqual([12.5]);
      expect(xlsxShaped.problems).toHaveLength(1);
    }
  });
});
