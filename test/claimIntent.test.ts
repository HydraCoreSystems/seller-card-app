import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
import { buildRundown } from '../src/core/rundown';
import type { Profile, Sale } from '../src/core/types';

/**
 * Grade 1 from the December 11 audit: what a comment DOES decides the claim, not any word anywhere in it.
 * Each case goes through the real reading, then the real rundown the seller sees.
 */

const SELLER = [
  'Dee Seller', 'Author', 'Lot 3: Blue Pyrex bowl $20', '2h', 'Like', 'Reply',
  'Dee Seller', 'Author', 'Lot 4: Brass candlestick pair $30', '2h', 'Like', 'Reply',
].join('\n');

/** One buyer comment under the sale, arriving at the age given. */
const thread = (...buyers: [name: string, text: string, age: string][]) =>
  [SELLER, ...buyers.map(([n, t, a]) => [n, t, a, 'Like', 'Reply'].join('\n'))].join('\n');

const read = (text: string): ClaimReport => trackClaims(text, { sellerName: 'Dee Seller' });
const lot = (r: ClaimReport, n: number) => r.lots.find((l) => l.lot === n)!;
const winners = (r: ClaimReport, n: number) => lot(r, n).queue.filter((q) => q.kind === 'claim').map((q) => q.author);
const backups = (r: ClaimReport, n: number) => lot(r, n).queue.filter((q) => q.kind === 'backup').map((q) => q.author);

describe('intent by clause, not by any word anywhere', () => {
  it.each([
    'Claim lot 3, I can pay next Friday',
    'I do not want to miss it, claim lot 3',
    'Claim lot 3, could not pass this up',
    'Claim lot 3 and next day shipping please',
    'claim lot 3, I can pay next week and I will not cancel',
  ])('"%s" wins lot 3 as a claim', (text) => {
    const r = read(thread(['Pat Moreno', text, '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(backups(r, 3)).toEqual([]);
    expect(lot(r, 3).released).toEqual([]);
  });

  it('still reads a real next, a real backup and a real release', () => {
    const r = read(
      thread(
        ['Ann One', 'claim lot 3', '9m'],
        ['Bo Two', "I'm next on lot 3", '8m'],
        ['Cy Three', 'backup lot 3 please', '7m'],
        ['Ann One', 'unclaim lot 3', '6m'],
      ),
    );
    expect(winners(r, 3)).toEqual([]);
    expect(backups(r, 3)).toEqual(['Bo Two', 'Cy Three']);
    expect(lot(r, 3).released.map((c) => c.author)).toEqual(['Ann One']);
  });

  it('a release needs to be the act: "I will pass it on to a friend" claims nothing and releases nothing', () => {
    const r = read(thread(['Pat Moreno', 'claim lot 3, I will pass the box on to a friend', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
  });

  it.each(['pass it on to my sister', 'I will pass the plant to a friend', 'pass the box on to a friend'])(
    'handing a thing onward keeps the claim: "%s"',
    (said) => {
      const r = read(thread(['Pat Moreno', `claim lot 3, ${said}`, '5m']));
      expect(winners(r, 3)).toEqual(['Pat Moreno']);
    },
  );

  it.each(['Sorry, I have to pass the bowl, lot 3', 'Sorry, pass my claim on lot 3', 'Sorry, pass my spot on lot 3', 'pass lot 3', 'pass on lot 3', 'pass this one lot 3'])(
    'a pass that names the lot with no one to receive it releases: "%s"',
    (said) => {
      const r = read(thread(['Ann One', 'claim lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', said, '7m']));
      expect(winners(r, 3)).toEqual(['Bo Two']);
    },
  );
  it.each([
    'Sorry, I have to pass lot 3 to save money',
    'Sorry, pass on lot 3 to be fair',
    'I need to pass lot 3 to pay rent',
    'pass the bowl to save my budget, lot 3',
    'I have to pass this one to keep to my budget, lot 3',
    'passing lot 3 to save money',
    'pass lot 3 to someone else please',
    'withdraw my claim on lot 3',
  ])('a release with a reason still releases: "%s"', (said) => {
    const r = read(thread(['Ann One', 'claim lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', said, '7m']));
    expect(winners(r, 3)).toEqual(['Bo Two']);
  });

  it.each([
    'claim lot 3, backup payment is Venmo',
    'claim lot 3, can pay in 24 hours, backup plan is PayPal',
    'claim lot 3, I have a backup address',
    'claim lot 3, I will pass the box on',
    'claim lot 3, will pass the box along',
    'claim lot 3, I will pass the bowl around at dinner',
  ])('talk beside a claim never demotes it: "%s"', (said) => {
    const r = read(thread(['Ann One', said, '9m'], ['Bo Two', 'claim lot 3', '8m']));
    expect(winners(r, 3)).toEqual(['Ann One', 'Bo Two']);
    expect(backups(r, 3)).toEqual([]);
  });

});

describe('questions never claim', () => {
  it.each(['Is lot 3 sold?', 'is lot 3 sold', 'Is it still available?', 'Can you ship lot 3 to Canada?', 'Mine?'])('"%s" is not a claim', (text) => {
    const r = read(thread(['Pat Moreno', text, '5m']));
    expect(winners(r, 3)).toEqual([]);
    expect(backups(r, 3)).toEqual([]);
  });

  it('goes to others under the lot and shows in the rundown as a question waiting', () => {
    const text = thread(['Pat Moreno', 'Is lot 3 sold?', '5m']);
    const r = read(text);
    expect(lot(r, 3).others.map((c) => c.body)).toEqual(['Is lot 3 sold?']);
    const sale: Sale = {
      id: 's', formatId: 'generic', kind: 'sale', opens: null, closes: null, closeCall: '', claimRules: '', crossListing: '', createdAt: '2026-12-01',
      lots: [3, 4].map((n) => ({ number: n, plantId: null, name: `Lot ${n}`, noid: false, price: 20, description: '', photoUri: null })),
    };
    const profile: Profile = { sellerName: 'Dee Seller', sellerNumber: '', shipping: '$8 flat', shippingDays: [], payment: 'PayPal', timeZone: 'Eastern', claimRules: '', defaultFormat: 'generic' };
    const rundown = buildRundown({ sale, profile, report: r, records: [] });
    expect(rundown.questions.map((q) => q.text)).toContain('Is lot 3 sold?');
    expect(rundown.lots.find((l) => l.number === 3)?.winner ?? null).toBeNull();
  });

  it('a claim that also asks something still claims', () => {
    const r = read(thread(['Pat Moreno', 'Claim lot 3, is the bowl chipped?', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
  });
});

describe('lot lists name only the lots the act names', () => {
  it('"Claim 3, will pay in 24 hours" is lot 3 alone', () => {
    const r = read(thread(['Pat Moreno', 'Claim 3, will pay in 24 hours', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(lot(r, 4).queue).toEqual([]);
  });

  it('"Claim 3, love a 2 inch pot" is lot 3 alone', () => {
    const r = read(thread(['Pat Moreno', 'Claim 3, love a 2 inch pot', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(r.lots.map((l) => l.lot)).not.toContain(2);
  });

  it('"Claim lot 3 and 4" returns both lots', () => {
    const r = read(thread(['Pat Moreno', 'Claim lot 3 and 4', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(winners(r, 4)).toEqual(['Pat Moreno']);
  });

  it('a bare list of lots still claims each', () => {
    const r = read(thread(['Pat Moreno', '3, 4', '5m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(winners(r, 4)).toEqual(['Pat Moreno']);
  });
});

describe('one event list per lot, in arrival order', () => {
  it('a claim taken back and made again counts again', () => {
    const r = read(thread(['Pat Moreno', 'claim lot 3', '9m'], ['Pat Moreno', 'unclaim lot 3', '8m'], ['Pat Moreno', 'claim lot 3', '7m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno']);
    expect(lot(r, 3).queue[0].timeHint).toBe('7m');
    expect(lot(r, 3).released).toHaveLength(1);
  });

  it('a backup who then claims counts as a claim from the claim time, ahead of a later claimant', () => {
    const r = read(thread(['Ann One', 'next lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', 'claim lot 3', '7m'], ['Cy Three', 'claim lot 3', '6m']));
    expect(winners(r, 3)).toEqual(['Bo Two', 'Ann One', 'Cy Three']);
    expect(backups(r, 3)).toEqual([]);
  });

  it('a duplicate keeps the earliest arrival, not the first place in the paste', () => {
    // Pat's later claim is pasted first. The earlier one (10m) is the arrival that counts, so Pat beats Bo.
    const r = read(thread(['Pat Moreno', 'claim lot 3', '5m'], ['Bo Two', 'claim lot 3', '8m'], ['Pat Moreno', 'claim lot 3', '10m']));
    expect(winners(r, 3)).toEqual(['Pat Moreno', 'Bo Two']);
    expect(lot(r, 3).queue[0].timeHint).toBe('10m');
  });

  it('a release compares arrival, not paste position', () => {
    // The release is pasted first but arrived (5m) after the claim (9m), so it still takes the claim back.
    const r = read(thread(['Pat Moreno', 'unclaim lot 3', '5m'], ['Pat Moreno', 'claim lot 3', '9m']));
    expect(winners(r, 3)).toEqual([]);
    expect(lot(r, 3).released.map((c) => c.author)).toEqual(['Pat Moreno']);
  });

  it('never leaves a tie: two claims in the same minute still fall in pasted order', () => {
    const r = read(thread(['Ann One', 'claim lot 3', '5m'], ['Bo Two', 'claim lot 3', '5m']));
    expect(winners(r, 3)).toEqual(['Ann One', 'Bo Two']);
  });
});

describe('name keys that are not only a to z', () => {
  it('two different Chinese names stay two buyers in the queue', () => {
    const r = read(thread(['李雷', 'claim lot 3', '9m'], ['韩梅梅', 'claim lot 3', '8m'], ['李雷', 'claim lot 4', '7m']));
    expect(winners(r, 3)).toEqual(['李雷', '韩梅梅']);
    expect(winners(r, 4)).toEqual(['李雷']);
  });
});
