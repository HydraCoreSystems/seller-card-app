import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADD_PLANTS_COPY, addPlantsToSale, appendLot, nextLotNumber, numberLots, plantsToAdd } from '../src/core/sale';
import { announcementFor } from '../src/core/announce';
import { readClaims } from '../src/core/claimReport';
import { DASH_PATTERN } from '../src/core/text';
import type { Plant, Profile, Sale } from '../src/core/types';

const full: Profile = { sellerName: 'Me', sellerNumber: '', shipping: '$8 flat', shippingDays: [1], payment: 'Venmo', timeZone: 'Eastern', claimRules: '', defaultFormat: 'generic' };
const plant = (id: string, over: Partial<Plant> = {}): Plant => ({ id, name: `Plant ${id}`, noid: false, price: 10, kind: 'sale', photoUri: null, notes: '', sold: false, createdAt: '2026-11-01', ...over });
const base = (plants: Plant[]): Sale => ({
  id: 's1', formatId: 'generic', kind: 'sale', opens: null, closes: null, closeCall: '', claimRules: '', crossListing: '',
  lots: numberLots(plants), createdAt: '2026-11-01', claimText: 'Ann\nclaim lot 1\nLike\nReply\nBob\nclaim lot 2\nLike\nReply',
});

describe('add plants to an existing sale', () => {
  const a = plant('a'), b = plant('b'), c = plant('c'), d = plant('d', { sold: true }), e = plant('e');
  it('gives the next numbers in the order picked and leaves existing lots alone', () => {
    const sale = base([a, b]);
    const next = addPlantsToSale(sale, [e, c]);
    expect(next.lots.map((l) => [l.number, l.plantId])).toEqual([[1, 'a'], [2, 'b'], [3, 'e'], [4, 'c']]);
    expect(next.lots.slice(0, 2)).toEqual(sale.lots);
  });
  it('can be done again and again with no repeated number', () => {
    let sale = addPlantsToSale(base([a]), [b]);
    sale = addPlantsToSale(sale, [c]);
    sale = appendLot(sale, { plantId: null, name: 'Typed', noid: false, price: 5, description: '', photoUri: null });
    expect(sale.lots.map((l) => l.number)).toEqual([1, 2, 3, 4]);
  });
  it('never reuses a number even if the top lot is gone', () => {
    const sale = addPlantsToSale(base([a, b]), [c]);
    const trimmed = { ...sale, lots: sale.lots.filter((l) => l.number !== 3) };
    expect(nextLotNumber(trimmed)).toBe(4);
    expect(addPlantsToSale(trimmed, [e]).lots.at(-1)?.number).toBe(4);
  });
  it('offers only plants that are unsold and not already on the sale', () => {
    expect(plantsToAdd([a, b, c, d, e], base([a, b])).map((p) => p.id)).toEqual(['c', 'e']);
  });
  it('changes nothing but the lots: claims, note and times stay', () => {
    const sale = { ...base([a, b]), note: 'hello', opens: { day: '2026-12-01', time: '19:00' } };
    const next = addPlantsToSale(sale, [c]);
    const { lots: _l, lastLotNumber: _n, ...rest } = next;
    const { lots: _l2, ...before } = sale;
    expect(rest).toEqual(before);
  });
  it('keeps recorded claims on existing lots and leaves the new lot empty', () => {
    const profile = full;
    const sale = base([a, b]);
    const next = addPlantsToSale(sale, [c]);
    const before = readClaims(sale.claimText, sale, profile);
    const after = readClaims(next.claimText, next, profile);
    const winners = (r: typeof before) => r?.lots.filter((l) => l.queue.length).map((l) => [l.lot, l.queue[0].author]);
    expect(winners(after)).toEqual(winners(before));
    expect(after?.lots.find((l) => l.lot === 3)?.queue ?? []).toEqual([]);
  });
  it('puts the new lots in the announcement', () => {
    const profile = full;
    const sale = base([a]);
    const next = addPlantsToSale(sale, [b, c]);
    const text = announcementFor(profile, next, false);
    expect(text).toMatch(/3 [^\n]*numbered/);
    expect(announcementFor(profile, sale, false)).toMatch(/1 [^\n]*numbered/);
    expect(text).not.toBe(announcementFor(profile, sale, false));
  });
  it('is on the sale screen, closed sales are left alone, and the copy has no dashes', () => {
    const src = readFileSync('src/app/sale/[id]/index.tsx', 'utf8');
    expect(src).toContain('/add`');
    expect(readFileSync('src/app/sale/[id]/add.tsx', 'utf8')).toContain('sale.closedAt');
    for (const v of Object.values(ADD_PLANTS_COPY)) expect(typeof v === 'function' ? v(3, 5) : v).not.toMatch(DASH_PATTERN);
  });
});
