import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 19 audit, December 11, 2026. The act is bound structurally, not by longer word lists:
 * "second" is a place in line only when it opens its clause or a person is put there; "drop it" and
 * "remove it" let go only bare or with the lot, claim or spot named; an order or purchase counts only bare
 * or with the lot, sale or item named in full. Claims resolve strictly by arrival order.
 */
const SELLER = ['Dee Seller', 'Author', 'Lot 3: Blue Pyrex bowl $20', '2h', 'Like', 'Reply'].join('\n');
const thread = (...buyers: [string, string, string][]) =>
  [SELLER, ...buyers.map(([n, t, a]) => [n, t, a, 'Like', 'Reply'].join('\n'))].join('\n');
const read = (t: string): ClaimReport => trackClaims(t, { sellerName: 'Dee Seller' });
const queue = (r: ClaimReport) => r.lots.find((l) => l.lot === 3)!.queue.map((q) => [q.author, q.kind]);
const afterAnn = (said: string) =>
  read(thread(['Ann One', 'claim lot 3', '9m'], ['Bo Two', 'claim lot 3', '8m'], ['Ann One', said, '7m']));
const beforeBo = (said: string) => read(thread(['Ann One', said, '9m'], ['Bo Two', 'claim lot 3', '8m']));
const keeps = [['Ann One', 'claim'], ['Bo Two', 'claim']];

describe('talk beside a real claim never moves it', () => {
  it.each([
    'claim lot 3, just one more second please',
    'claim lot 3, give me a quick second please',
    'sold lot 3, one little second please',
    'claim lot 3, one more second please',
    'claim lot 3, a tiny second please',
    'claim lot 3, hold on just one second please',
    'claim lot 3, the second I am done I will pay',
    'claim lot 3, any second now I will send it',
    'claim lot 3, drop it Friday please',
    'claim lot 3, drop it tomorrow please',
    'claim lot 3, drop it please Friday',
    'claim lot 3, drop it when you come by',
    'claim lot 3, remove it carefully from the shelf',
    'claim lot 3, remove it gently please',
    'claim lot 3, drop it at noon',
    'claim lot 3, drop it in the box first',
    'claim lot 3, remove it from the window before you ship',
    'claim lot 3, cancel my order on that other site',
    'claim lot 3, cancel my purchase in that other group',
    'claim lot 3, cancel my order for 2 chairs from the other shop',
    'claim lot 3, cancel my order for this weekend with the other shop',
    'claim lot 3, cancel my order on this other app',
    'claim lot 3, cancel my purchase for 3 candles',
    'claim lot 3, cancel my order for that vase',
    'claim lot 3, give me one second please',
    'sold lot 3, just a second please',
    'claim lot 3, drop it off Friday please',
    'claim lot 3, cancel my order with the other shop first',
  ])('"%s" keeps Ann first', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});

describe('the genuine forms still act', () => {
  it.each([
    'put me second on lot 3',
    'second in line, lot 3',
    'second for lot 3',
    'second please, lot 3',
    'I am second on lot 3',
    "I'm second, lot 3",
    'ok second please, lot 3',
    'put me as second on lot 3',
    'count me second on lot 3',
  ])('being second in "%s" queues behind the winner', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([['Bo Two', 'claim'], ['Ann One', 'backup']]);
  });

  it.each([
    'drop my claim on lot 3',
    'drop my spot on lot 3',
    'drop lot 3 please',
    'drop it, lot 3',
    'drop it please, lot 3',
    'drop it sorry',
    'drop it from lot 3',
    'remove my claim on lot 3',
    'remove me from lot 3',
    'remove it from lot 3',
    'remove it please, lot 3',
    'cancel my claim on lot 3',
    'cancel my order for lot 3',
    'cancel my order on lot 3',
    'cancel my purchase of lot 3',
    'cancel my order for the lot',
    'cancel my order, lot 3',
    'cancel my order please',
    'actually never mind lot 3',
  ])('"%s" releases lot 3 to arrival order', (said) => {
    expect(queue(afterAnn(said)), said).toEqual([['Bo Two', 'claim']]);
  });

  it('next, sold lot 3 still queues behind the first claim', () => {
    expect(queue(read(thread(['Bo Two', 'claim lot 3', '9m'], ['Ann One', 'next, sold lot 3', '8m'])))).toEqual([['Bo Two', 'claim'], ['Ann One', 'backup']]);
  });
});
