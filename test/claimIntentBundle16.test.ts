import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 16 audit, December 11, 2026: two Grade 1 wrong winners in claim intake, plus the lesser readings
 * proved in the same probe, plus fresh variants of every shape so the guard cannot trade one wrong winner
 * for another. The hard rule under every case: claims resolve strictly by arrival order, the first claim
 * wins because the clock says so, never a tie, never seller judgment, and never a buyer chosen winner.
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

/** Ann claims first, Bo second, then Ann says the words under test. A release leaves Bo the winner. */
const afterAnn = (said: string) =>
  read(thread(['Ann One', 'claim lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', said, '7m']));
/** Ann says the words under test first, Bo claims after her. A claim leaves Ann the winner. */
const beforeBo = (said: string) => read(thread(['Ann One', said, '9m'], ['Bo Two', 'claim lot 3', '8m']));

describe('Grade 1: a release with a reason after "to" releases', () => {
  it.each([
    'Sorry, I have to pass lot 3 to save money',
    'Sorry, pass on lot 3 to be fair',
    'I need to pass lot 3 to pay rent',
    'pass the bowl to save my budget, lot 3',
    'I have to pass this one to keep to my budget, lot 3',
    'passing lot 3 to save money',
    'pass lot 3 to someone else please',
    // Fresh purpose verbs and shapes.
    'pass lot 3 to stay on budget',
    'pass lot 3 to make room on the shelf',
    'pass lot 3 to avoid overspending',
    'pass lot 3 to cut costs this month',
    'pass lot 3 to fix my car first',
    'pass lot 3 to cover the electric bill',
    'pass lot 3 to feed the kids',
    'I have to pass on this one to watch my spending, lot 3',
    'passing on lot 3 to stick to my budget',
    'pass my claim on lot 3 to save money',
    'pass my spot on lot 3 to be fair',
    'pass the bowl to pay rent, lot 3',
    'Sorry, pass lot 3, need to save money',
    'pass lot 3 to the next buyer',
    'sorry pass my spot to the next person, lot 3',
    'pass lot 3 to whoever is next',
    'pass lot 3 to another buyer',
    'pass on lot 3',
    'pass on the bowl, lot 3',
    'Sorry, I have to pass the bowl, lot 3',
    'Sorry, pass my claim on lot 3',
    'Sorry, pass my spot on lot 3',
    'sorry, pass lot 3',
    'sorry, pass this one lot 3',
    'unclaim lot 3',
    'release lot 3 please',
    'pass #3 to save money',
    'pass 3 to save money',
    'pass lot 3 along to Bo',
    'pass it up, lot 3',
    'I pass, lot 3',
    'let it go, lot 3',
    'transfer lot 3 to Bo',
    'retract my claim on lot 3',
    'remove me from lot 3',
    'changed my mind on lot 3',
  ])('"%s" gives lot 3 to Bo', (said) => {
    const r = afterAnn(said);
    expect(queue(r), said).toEqual([['Bo Two', 'claim']]);
    expect(lot(r).released.map((c) => c.author)).toEqual(['Ann One']);
  });
});

describe('Grade 1: a backup payment method never demotes a real claim', () => {
  it.each([
    'claim lot 3, backup payment is Venmo',
    'claim lot 3, can pay in 24 hours, backup plan is PayPal',
    'claim lot 3, I have a backup address',
    // Fresh things the word can modify.
    'claim lot 3, backup card on file',
    'claim lot 3, my backup account is funded',
    'claim lot 3, backup email is on my profile',
    'claim lot 3, backup phone number in my message',
    'claim lot 3, backup option is Cash App',
    'claim lot 3, backup method is Zelle',
    'claim lot 3, backup shipping address is my office',
    'claim lot 3, backup funds are ready',
    'claim lot 3, my backup is PayPal',
    'claim lot 3 backup payment is Venmo',
    'backup payment is Venmo, claim lot 3',
    'claim lot 3, backup if Venmo fails',
    'claim lot 3, backup in case the card declines',
    'claim lot 3, no backup needed',
    'Claim lot 3, I can pay next Friday',
    'claim lot 3, will withdraw cash on Friday',
    'claim lot 3, I am out of town this week',
    'claim lot 3, I will not back out',
    'claim lot 3, a second bowl for my sister',
    'changed my mind, claim lot 3',
  ])('"%s" wins lot 3 as a claim', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Ann One', 'claim'],
      ['Bo Two', 'claim'],
    ]);
  });

  it.each([
    'backup lot 3',
    'back up lot 3',
    'backup please, lot 3',
    'backup, lot 3',
    'put me as backup for lot 3',
    'put me down as backup, lot 3',
    'I will be backup on lot 3',
    "I'll be the backup, lot 3",
    'count me as backup lot 3',
    'backup buyer here, lot 3',
    'backup if they cancel lot 3',
    'backup in case she passes, lot 3',
    'backup claim lot 3',
    'as backup please, lot 3',
    'backup #3',
    'backup behind Ann, lot 3',
    'second please, lot 3',
    'put me second for lot 3',
  ])('being the backup is still the act in "%s"', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([
      ['Bo Two', 'claim'],
      ['Ann One', 'backup'],
    ]);
  });
});

describe('a thing handed onward beside a claim keeps the claim', () => {
  it.each([
    'claim lot 3, I will pass the box on',
    'claim lot 3, will pass the box along',
    'claim lot 3, I will pass the bowl around at dinner',
    'claim lot 3, I will pass the box on to a friend',
    'claim lot 3, I will pass the plant to my sister',
    'claim lot 3, pass it on to my sister',
    'claim lot 3, going to pass the bowl to my mom',
    'claim lot 3, I will give it to a friend',
    'claim lot 3, pass the word please',
    // Fresh handoffs.
    'claim lot 3, I will pass the vase to my cousin',
    'claim lot 3, pass it along to Dee',
    'claim lot 3, I will hand it over to my sister',
    'claim lot 3 and pass the box on to a friend',
    'sold lot 3, I will pass the bowl around at Thanksgiving',
    'claim lot 3, giving the bowl to my mother',
    'claim lot 3, I will pass this to my sister',
    'next lot 3, I will pass it to my sister',
  ])('"%s" keeps Ann in line', (said) => {
    const r = beforeBo(said);
    expect(lot(r).queue.map((q) => q.author), said).toContain('Ann One');
    expect(lot(r).released, said).toEqual([]);
    if (!said.startsWith('next')) expect(queue(r)[0], said).toEqual(['Ann One', 'claim']);
  });
});

describe('release talk with no pass word releases to arrival order only', () => {
  it.each([
    'withdraw my claim on lot 3',
    'let the next person have lot 3',
    'give lot 3 to the next person',
    'hand lot 3 to Bo',
    'sorry I am out on lot 3',
    'pass lot 3 to Bo',
    // Fresh shapes.
    'withdrawing my claim, lot 3',
    'withdraw lot 3 please',
    "sorry, I'm out, lot 3",
    'count me out on lot 3',
    'let someone else have lot 3',
    'let the next buyer have it, lot 3',
    'let Bo have lot 3',
    'give my spot to the next person, lot 3',
    'give up my claim on lot 3',
    'hand my spot to the next person, lot 3',
    'hand over lot 3',
    'pass my claim to Bo, lot 3',
    'backing out of lot 3',
    'drop my claim on lot 3',
    'cancel my claim on lot 3',
    'never mind lot 3',
  ])('"%s" gives lot 3 to Bo', (said) => {
    expect(queue(afterAnn(said)), said).toEqual([['Bo Two', 'claim']]);
  });

  it.each(['pass lot 3 to Cy', 'hand lot 3 to Cy', 'give lot 3 to Cy', 'let Cy have lot 3'])(
    '"%s" never chooses Cy: the earlier claim in the queue wins',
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

describe('the cases the earlier rounds fixed stay fixed', () => {
  it.each([
    'I do not want to miss it, claim lot 3',
    'claim lot 3, could not pass this up',
    'claim lot 3, next day shipping please',
    'claim lot 3, will not cancel',
    'claim lot 3, next Friday I can pay',
    'claim lot 3 if Jane passes',
  ])('"%s" still claims', (said) => {
    expect(queue(beforeBo(said))[0], said).toEqual(['Ann One', 'claim']);
  });

  it('a question still claims nothing, and a reclaim still counts from its own arrival', () => {
    expect(queue(beforeBo('Is lot 3 sold?'))).toEqual([['Bo Two', 'claim']]);
    const r = read(
      thread(
        ['Ann One', 'claim lot 3', '9m'],
        ['Ann One', 'pass lot 3 to save money', '8m'],
        ['Bo Two', 'claim lot 3', '7m'],
        ['Ann One', 'claim lot 3', '6m'],
      ),
    );
    expect(queue(r)).toEqual([
      ['Bo Two', 'claim'],
      ['Ann One', 'claim'],
    ]);
  });
});
