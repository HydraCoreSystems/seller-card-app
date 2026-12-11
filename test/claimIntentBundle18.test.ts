import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 18 audit, December 11, 2026: a second of time, delivery talk with "drop" and "remove", and an order
 * somewhere else, each beside a real claim. The take back or queue words count only when they are the act.
 * Claims resolve strictly by arrival order: the first claim wins because the clock says so.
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
    'claim lot 3, give me one second please',
    'sold lot 3, just a second please',
    'claim lot 3, hold on a second please',
    'claim lot 3, wait a second please',
    'claim lot 3, one second please',
    'claim lot 3, gimme a second please',
    'claim lot 3, a second please',
    'claim lot 3, hang on one second please',
    'claim lot 3, drop it off Friday please',
    'claim lot 3, I can drop it off Friday',
    'claim lot 3, dropping it by on Friday',
    'claim lot 3, drop this off at your porch',
    'claim lot 3, drop it at the post office',
    'claim lot 3, remove it from the shelf',
    'claim lot 3, remove it from my cart',
    'claim lot 3, remove it please from the cart',
    'claim lot 3, I will drop it off at your door',
    'claim lot 3, cancel my order from etsy',
    'claim lot 3, one second I am paying',
    'claim lot 3, remove this from the box',
    'claim lot 3, cancel my order with the other shop first',
    'claim lot 3, cancel my order with another seller',
    'claim lot 3, cancel my purchase from the other store',
    'claim lot 3, cancel my order at the other shop',
    'actually never mind the shipping, claim lot 3',
  ])('"%s" keeps Ann first', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});

describe('the genuine forms still act', () => {
  it.each([
    'put me second on lot 3',
    'second please, lot 3',
    'second on lot 3',
    'put me second for lot 3',
    'second in line, lot 3',
  ])('being second in "%s" queues behind the winner', (said) => {
    expect(queue(beforeBo(said)), said).toEqual([['Bo Two', 'claim'], ['Ann One', 'backup']]);
  });

  it.each([
    'drop my claim on lot 3',
    'drop my claim',
    'drop it, lot 3',
    'drop it please, lot 3',
    'drop lot 3',
    'remove my claim on lot 3',
    'remove me from lot 3',
    'remove it from lot 3',
    'cancel my claim on lot 3',
    'cancel lot 3',
    'cancel this one lot 3',
    'cancel my order for lot 3',
    'cancel my order on lot 3',
    'cancel my purchase of lot 3',
    'cancel my order, lot 3',
    'cancel my order please',
  ])('"%s" releases lot 3 to arrival order', (said) => {
    expect(queue(afterAnn(said)), said).toEqual([['Bo Two', 'claim']]);
  });

  it('actually never mind and next sold lot 3 still read as before', () => {
    expect(queue(afterAnn('actually never mind lot 3'))).toEqual([['Bo Two', 'claim']]);
    expect(queue(read(thread(['Bo Two', 'claim lot 3', '9m'], ['Ann One', 'next, sold lot 3', '8m'])))).toEqual([['Bo Two', 'claim'], ['Ann One', 'backup']]);
  });
});
