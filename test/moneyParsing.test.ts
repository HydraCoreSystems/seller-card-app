import { describe, expect, it } from 'vitest';
import { readSaleSheet, sheetRowsFromBytes } from '../src/core/saleSheet';
const parseSheet = (bytes: Uint8Array) => readSaleSheet(sheetRowsFromBytes(bytes));
import { MAX_PRICE, parsePrice } from '../src/core/text';

/** Grade 1, item 7: an amount in doubt is refused out loud, never guessed. */
describe('parsePrice', () => {
  it.each([
    ['25', 25], ['$25', 25], [' $ 25 ', 25], ['25.5', 25.5], ['25.50', 25.5], ['$1,200', 1200], ['1,200.50', 1200.5],
    ['12,50', 12.5], ['0', 0], ['1,000,000', 1000000],
  ])('reads %s as %s', (text, want) => expect(parsePrice(text)).toBe(want));

  it('never reads 12,50 as 1250', () => expect(parsePrice('12,50')).not.toBe(1250));

  it.each(['1 250', '1 2', '12 50', '2 5.00', '$1 200', '25.999', '25.001', '1,2', '12,5', '1.200,50', '1,20,000', '-5', 'abc', '', ' ', '$', '1e3', 'Infinity', 'NaN', '1000000.01', '99999999999999999999'])(
    'refuses %j',
    (text) => expect(parsePrice(text)).toBeNull(),
  );

  it('keeps every price finite and inside the range', () => {
    expect(MAX_PRICE).toBe(1_000_000);
    expect(parsePrice(String(MAX_PRICE))).toBe(MAX_PRICE);
  });
});

describe('prices in a sheet the seller loads', () => {
  const sheet = (price: string, delimiter = ';') => ['Item name', 'Price'].join(delimiter) + '\n' + ['Blue bowl', price].join(delimiter);

  it('a semicolon sheet price of 12,50 is 12.50, never 1250', () => {
    const r = parseSheet(new TextEncoder().encode(sheet('12,50')));
    expect(r.ok && r.lots.map((l) => l.price)).toEqual([12.5]);
  });

  it('spaced digits and three decimals are flagged rows, not guesses', () => {
    for (const bad of ['1 250', '12.999']) {
      const r = parseSheet(new TextEncoder().encode(sheet(bad)));
      expect(r.ok && r.lots).toEqual([]);
      expect(r.ok && r.problems.length).toBe(1);
    }
  });
});
