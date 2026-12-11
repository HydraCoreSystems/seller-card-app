import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';

/*
 * Bundle 20 audit, December 11, 2026. An opening "next" is read by what follows it; a bound act keeps a
 * courtesy or a reason behind it, and a lot named in full keeps any tail; a placed "second" accepts the queue
 * nouns and courtesy. Place and time tails still make "drop it" talk. Claims resolve strictly by arrival order.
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

describe('next payment talk beside a claim never moves it', () => {
  it.each([
    'claim lot 3, next paycheck covers it Friday',
    'claim lot 3, next payday I will send payment',
    'claim lot 3, next invoice can include shipping',
    'sold lot 3, next check lands Thursday',
    'claim lot 3, next deposit clears Monday',
    'claim lot 3, next pay period I can send it',
    'claim lot 3, next statement closes Friday',
    'claim lot 3, next bonus covers the shipping',
    'claim lot 3, next trip to town I will pick it up',
  ])('"%s" keeps Ann first', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });

  it.each([
    'next in line, lot 3',
    'next please, lot 3',
    'next sold lot 3',
    'next lot 3',
    'next on lot 3',
    'next for lot 3',
    'next in the queue, lot 3',
    'next after Ann, lot 3',
    'next if Ann cancels, lot 3',
    'next, lot 3',
    'backup if Ann cancels, lot 3',
  ])('"%s" queues behind the winner', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(behind);
  });
});

describe('a bound act keeps a courtesy or a reason behind it', () => {
  it.each([
    'cancel my order for lot 3 because my hours got cut',
    'cancel my order for lot 3 thanks',
    'cancel my purchase of lot 3 after all',
    'cancel my order on lot 3 to save money',
    'cancel my order because I lost my job, lot 3',
    'drop it because I cannot pay this week, lot 3',
    'drop it thanks, lot 3',
    'remove it today please, lot 3',
    'drop it for now, lot 3',
    'cancel my order for lot 3 from the other shop',
    'drop it from lot 3 thanks',
    'remove it from lot 3 because I am out of money',
    'cancel my order for the sale thanks',
    'cancel my order for the lot because the car broke',
    'drop my claim on lot 3 because the furnace died',
    'remove me from lot 3 thanks',
  ])('"%s" releases lot 3 to arrival order', (said) => {
    expect(queue(afterAnn(said)), said).toEqual(letGo);
  });

  it.each([
    'claim lot 3, drop it Friday',
    'claim lot 3, drop it on the porch',
    'claim lot 3, drop it by my office',
    'claim lot 3, drop it please Friday',
    'claim lot 3, remove it carefully from the shelf',
    'claim lot 3, cancel my order on that other site',
    'claim lot 3, cancel my order for 2 chairs from the other shop',
  ])('a place or a time tail stays talk in "%s"', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});

describe('a placed second accepts the queue nouns and courtesy', () => {
  it.each([
    'second in queue, lot 3',
    'second spot please, lot 3',
    'second thanks, lot 3',
    'I want second on lot 3',
    'second position, lot 3',
    'I need second on lot 3',
    "I'd like second, lot 3",
    'put me down second, lot 3',
    'me second please, lot 3',
    'second on lot 3 please',
  ])('"%s" queues behind the winner', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(behind);
  });

  it.each([
    'claim lot 3, just one more second please',
    'claim lot 3, give me a quick second please',
    'sold lot 3, one little second please',
    'claim lot 3, hold on second please',
    'claim lot 3, my second bowl is for my sister',
    'claim lot 3, every second counts',
    'claim lot 3, I want a second bowl too',
  ])('time or a second thing is talk in "%s"', (said) => {
    expect(queue(beforeBo(said)), said).toEqual(keeps);
  });
});
