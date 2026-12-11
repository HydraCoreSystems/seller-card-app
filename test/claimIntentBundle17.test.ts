import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 17 audit, December 11, 2026: two Grade 1 wrong winners (backup followed by if, for or on with
 * nothing after checked, and withdraw bound to nothing), the same binding for cancel, a named person
 * handoff with no particle, plus fresh variants of every shape. The broader bundle 16 cases live in
 * claimIntentBundle16.test.ts and run beside these. Hard rule under every case: claims resolve strictly
 * by arrival order, the first claim wins because the clock says so, never a tie and never seller judgment.
 * Intent is by clause and act, not by a word anywhere.
 */

const SELLER = [
  'Dee Seller', 'Author', 'Lot 3: Blue Pyrex bowl $20', '2h', 'Like', 'Reply',
  'Dee Seller', 'Author', 'Lot 4: Brass candlestick pair $30', '2h', 'Like', 'Reply',
].join('\n');

const thread = (...buyers: [name: string, text: string, age: string][]) =>
  [SELLER, ...buyers.map(([n, t, a]) => [n, t, a, 'Like', 'Reply'].join('\n'))].join('\n');

const read = (text: string): ClaimReport => trackClaims(text, { sellerName: 'Dee Seller' });
const lot = (r: ClaimReport, n = 3) => r.lots.find((l) => l.lot === n)!;
const queue = (r: ClaimReport, n = 3) => lot(r, n).queue.map((q) => [q.author, q.kind]);

const afterAnn = (said: string) =>
  read(thread(['Ann One', 'claim lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', said, '7m']));
const beforeBo = (said: string) => read(thread(['Ann One', said, '9m'], ['Bo Two', 'claim lot 3', '8m']));

describe('Grade 1: backup if, for or on talk never demotes a real claim', () => {
  it.each([
    'claim lot 3, backup if Venmo fails',
    'claim lot 3, backup if my card declines',
    'claim lot 3, backup for payment is PayPal',
    'claim lot 3, backup on file',
    'claim lot 3, backup for shipping is my sister address',
    // Fresh variants: other conditions, other things kept, no comma, talk first.
    'claim lot 3, backup if it rains',
    'claim lot 3, backup if my car dies',
    'claim lot 3, backup in case PayPal is down',
    'claim lot 3, backup when the app glitches',
    'claim lot 3, backup for the party is my house',
    'claim lot 3, backup on my phone',
    'claim lot 3 backup if Venmo fails',
    'backup if my card declines, claim lot 3',
    'claim lot 3, next if it rains I will still pay',
    'sold lot 3, backup if Zelle is slow',
  ])('"%s" wins lot 3 as a claim', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Ann One', 'claim'],
      ['Bo Two', 'claim'],
    ]);
  });

  it.each([
    'backup lot 3',
    'put me as backup for lot 3',
    'backup on lot 3',
    'backup for lot 3',
    'backup if they cancel, lot 3',
    'backup if they cancel lot 3',
    'backup if she passes lot 3',
    'backup in case she passes, lot 3',
    'backup if Ann cancels lot 3',
    'backup if they do not pay lot 3',
    "backup if the winner doesn't pay lot 3",
    'backup if it falls through lot 3',
    'backup if the winner backs out lot 3',
    'backup if she releases it lot 3',
    'next if she releases lot 3',
    'second please, lot 3',
    'put me second for lot 3',
  ])('being the backup is still the act in "%s"', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Bo Two', 'claim'],
      ['Ann One', 'backup'],
    ]);
  });
});

describe('Grade 1: withdraw bound to the claim, never to cash', () => {
  it.each([
    'claim lot 3, will withdraw cash on Friday',
    'claim lot 3, withdrawing money tomorrow',
    'claim lot 3, withdraw from savings to pay',
    // Fresh cash talk.
    'claim lot 3, I withdrew cash today',
    'claim lot 3, withdraw my money first',
    'claim lot 3, withdraw the cash tomorrow',
    'claim lot 3, withdraw funds from the bank',
    'claim lot 3, withdrawing from my savings',
    'claim lot 3, withdraw 20 dollars on Friday',
    'claim lot 3, withdraw to pay on Friday',
    'claim lot 3, withdraw that cash tomorrow',
  ])('"%s" wins lot 3 as a claim', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Ann One', 'claim'],
      ['Bo Two', 'claim'],
    ]);
  });

  it.each([
    'withdraw my claim on lot 3',
    'withdrawing my claim, lot 3',
    'I withdrew my claim on lot 3',
    'withdraw lot 3 please',
    'withdraw from lot 3',
    'withdraw this one lot 3',
    'withdraw it, lot 3',
    'sorry, withdraw, lot 3',
    'withdraw to save money, lot 3',
  ])('"%s" releases lot 3 to Bo', (said) => {
    const r = afterAnn(said);
    expect(queue(r), said).toEqual([['Bo Two', 'claim']]);
    expect(lot(r).released.map((c) => c.author)).toEqual(['Ann One']);
  });
});

describe('the same binding for cancel, release, out and backing out', () => {
  it.each([
    'claim lot 3, cancel my other plans',
    'claim lot 3, my party was cancelled',
    'claim lot 3, cancel my subscription later',
    'claim lot 3, I cancelled my trip for this',
    'claim lot 3, cancel the appointment tomorrow',
    'claim lot 3, my flight was cancelled',
    'claim lot 3, the other sale was cancelled',
    'claim lot 3, love the new release',
    'claim lot 3, glad it was unclaimed',
    'claim lot 3, I am out shopping',
    'claim lot 3, I am out with friends',
    'claim lot 3, backing out of my driveway now',
    'claim lot 3, pass the bowl to Cy',
    'claim lot 3 pass the bowl to Cy',
    'claim lot 3, I will pass the box on to Dee',
    'claim lot 3, passing the bowl to my neighbor',
    'claim lot 3, I am out of cash until Friday',
    'claim lot 3, remove me from the mailing list',
    'claim lot 3, hope I pass the test',
    'claim lot 3, never mind my question',
    'claim lot 3, take me off the mailing list',
    'claim lot 3, backup battery is charged',
    'claim lot 3, cancelled dinner plans for this',
  ])('"%s" wins lot 3 as a claim', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Ann One', 'claim'],
      ['Bo Two', 'claim'],
    ]);
  });

  it.each([
    'cancel lot 3',
    'cancelled lot 3',
    'cancel my claim on lot 3',
    'cancel this one lot 3',
    'cancel it, lot 3',
    'cancel to save money, lot 3',
    'sorry, cancel, lot 3',
    'lot 3 was cancelled',
    'my claim was cancelled, lot 3',
    'release lot 3 please',
    'release my claim lot 3',
    'release it, lot 3',
    'unclaim lot 3',
    'sorry I am out on lot 3',
    "sorry, I'm out, lot 3",
    'backing out of lot 3',
    'let it go, lot 3',
    'pass lot 3 to Bo',
    'pass this to save money, lot 3',
    'pass it to save money, lot 3',
    'passing on this one to save money, lot 3',
    'pass on the bowl to save money, lot 3',
    'remove me from lot 3',
    'take me off lot 3',
    'never mind lot 3',
    'sorry, never mind, lot 3',
  ])('"%s" releases lot 3 to arrival order', (said) => {
    expect(queue(afterAnn(said)), said).toEqual([['Bo Two', 'claim']]);
  });

  it.each(['cancel lot 3', 'withdraw my claim on lot 3', 'let Cy have lot 3', 'hand lot 3 to Cy'])(
    '"%s" never chooses a winner: the earlier queue claim wins',
    (said) => {
      const r = read(
        thread(
          ['Ann One', 'claim lot 3', '9m'],
          ['Bo Two', 'claim lot 3', '8m'],
          ['Cy Three', 'claim lot 3', '7m'],
          ['Ann One', said, '6m'],
        ),
      );
      expect(queue(r), said).toEqual([
        ['Bo Two', 'claim'],
        ['Cy Three', 'claim'],
      ]);
    },
  );
});

describe('conditional claims keep their existing behaviour', () => {
  it.each(['claim lot 3 if Jane passes', 'claim lot 3 if shipping is free', 'Claim lot 3, I can pay next Friday'])(
    '"%s" still claims, pending a ruling on conditional claims',
    (said) => {
      expect(queue(beforeBo(said))[0], said).toEqual(['Ann One', 'claim']);
    },
  );
});
