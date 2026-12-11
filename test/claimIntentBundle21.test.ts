import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 21 audit, December 11, 2026. A bound release stands unless the words after it are talk about the
 * thing (a day, a place, a delivery, another object, packing); courtesies and reasons are never listed. A placed
 * second and a backup share one set of followers. Claims resolve strictly by arrival order.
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
const behind = [['Bo Two', 'claim'], ['Ann One', 'backup']];
const letGo = [['Bo Two', 'claim']];



describe('a bound release stands behind any courtesy or reason', () => {
  it.each([
    'drop it thanks so much, lot 3',
    'remove it thank you so much, lot 3',
    'cancel my order sorry about that, lot 3',
    'remove it right away please, lot 3',
    'cancel my order right now, lot 3',
    'drop it to cover rent, lot 3',
    'cancel my order to fix my car, lot 3',
    'drop it so I can pay rent, lot 3',
    'cancel my order as money is tight, lot 3',
    'drop it unfortunately, lot 3',
    'cancel my order for financial reasons, lot 3',
    'cancel my order for lot 3 with a heavy heart',
    'drop it due to a vet bill, lot 3',
    'cancel my order since my hours were cut, lot 3',
    'drop it to pay rent, lot 3',
    'drop it sadly, lot 3',
    'remove it I am so sorry, lot 3',
    'cancel my order I lost my job, lot 3',
    'drop it for medical reasons, lot 3',
    'cancel my order my car died, lot 3',
    'drop it with regret, lot 3',
    'drop it please and thank you, lot 3',
    'remove it sorry for the trouble, lot 3',
    'drop it I am so sorry, lot 3',
    'cancel my order for personal reasons, lot 3',
  ])('"%s" releases lot 3 to arrival order', (said) => {
    expect(queue(afterAnn(said)), said).toEqual(letGo);
  });

  it.each([
    'claim lot 3, drop it Friday',
    'claim lot 3, drop it off Friday please',
    'claim lot 3, drop it on the porch Saturday',
    'claim lot 3, drop it at my door Monday',
    'claim lot 3, drop it by my office',
    'claim lot 3, drop it for pickup Saturday morning',
    'claim lot 3, drop it for 4 plates',
    'claim lot 3, drop it before packing',
    'claim lot 3, drop it after I wrap it',
    'claim lot 3, drop it to Cy',
    'claim lot 3, drop it in the mailbox',
    'claim lot 3, drop it with a note',
    'claim lot 3, drop it near the door',
    'claim lot 3, remove it when you can',
    'claim lot 3, drop it to my sister',
    'claim lot 3, drop it so my sister can see',
    'claim lot 3, remove it as I wrap it',
    'claim lot 3, remove it as soon as I get home',
    'claim lot 3, remove it from the cabinet',
    'claim lot 3, remove it carefully',
    'claim lot 3, drop them in one box',
    'claim lot 3, drop it tomorrow at 5 pm',
    'claim lot 3, drop it and I will pay',
    'claim lot 3, cancel my order at the auction house',
    'claim lot 3, cancel my purchase from the estate sale',
    'claim lot 3, cancel my order for 4 plates on the other app',
    'claim lot 3, cancel my order with eBay',
    'claim lot 3, cancel my order in that sale across town',
    'claim lot 3, cancel my order on that other site',
  ])('talk about the thing in "%s" keeps Ann first', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});

describe('a placed second and a backup share their followers', () => {
  it.each([
    'second behind Bo, lot 3',
    'second after Bo, lot 3',
    'second buyer, lot 3',
    'second here, lot 3',
    'second claim, lot 3',
    'second dibs, lot 3',
    'second claim lot 3',
    'second bidder please, lot 3',
    'second in line, lot 3',
    'backup behind Bo, lot 3',
    'backup claim lot 3',
    'backup buyer here, lot 3',
  ])('"%s" queues behind the winner', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(behind);
  });

  it.each([
    'claim lot 3, second claim I make this week',
    'claim lot 3, second bowl for my sister',
    'claim lot 3, one more second please',
    'claim lot 3, a second please',
    'claim lot 3, second hand shipping please',
  ])('"%s" keeps Ann first', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});
