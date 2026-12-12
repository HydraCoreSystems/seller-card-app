/*
 * Fresh adversarial probe, December 11, 2026 about 8:35 PM EST. New phrasings
 * checked for exact reuse against existing tree and prior probe tests.
 * Claims resolve strictly by arrival order, first claim wins because the
 * clock says so, never a tie and never seller judgment.
 */
import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
const SELLER=['Dee Seller','Author','Lot 3: Blue Pyrex bowl $20','2h','Like','Reply','Dee Seller','Author','Lot 4: Brass candlestick pair $30','2h','Like','Reply'].join('\n');
const thread=(...b:[string,string,string][])=>[SELLER,...b.map(([n,t,a])=>[n,t,a,'Like','Reply'].join('\n'))].join('\n');
const read=(t:string):ClaimReport=>trackClaims(t,{sellerName:'Dee Seller'});
const lot=(r:ClaimReport,n=3)=>r.lots.find(l=>l.lot===n)!;
const q=(r:ClaimReport,n=3)=>lot(r,n).queue.map(x=>[x.author,x.kind]);
const beforeBo=(s:string)=>read(thread(['Ann One',s,'9m'],['Bo Two','claim lot 3','8m']));
const afterAnn=(s:string)=>read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One',s,'7m']));
const queued=(s:string)=>read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUE=[['Bo Two','claim'],['Ann One','backup']];

describe('governing claim beside logistics handling and delivery talk',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the weekend evening parcel delivery route driver',
  'claim lot 3, pass lot 3 to the freight handler',
  'claim lot 3, give lot 3 to the building concierge',
  'claim lot 3, hand lot 3 to the front desk clerk',
  'claim lot 3, pass lot 3 to the loading dock worker',
  'claim lot 3, give lot 3 to the route dispatcher',
  'claim lot 3, hand lot 3 to the forklift operator',
  'claim lot 3, pass lot 3 to the night porter',
  'claim lot 3, give lot 3 to the reception attendant',
  'sold lot 3, drop it into a heavily padded protective envelope',
  'mine lot 3, cancel my gym membership this evening',
  'claim lot 3, withdraw savings for the postage',
  'claim lot 3, I am out to lunch until one',
  'claim lot 3, remove my old card from the banking app',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it downstairs, lot 3',
  'drop it upstairs, lot 3',
  'drop it indoors, lot 3',
  'drop it outside, lot 3',
  'drop it past the garden gate, lot 3',
  'remove it out of the locked glass display cabinet, lot 3',
  'drop it into a heavily padded protective envelope, lot 3',
  'drop it in a sturdy double walled cardboard carton, lot 3',
  'drop it with the building doorman, lot 3',
  'remove it from a locked glass display cabinet, lot 3',
 ])('explicit delivery alone: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('genuine releases with varied reason courtesy and circumstance tails',()=>{
 it.each([
  'backing out very reluctantly, lot 3',
  'never mind quite sadly, lot 3',
  'pass most regretfully, lot 3',
  'I am out truly sadly, lot 3',
  'backing out sadly enough, lot 3',
  'backing out with great reluctance, lot 3',
  'backing out much obliged, lot 3',
  'never mind excuse me, lot 3',
  'backing out pardon me, lot 3',
  'backing out so sorry everyone, lot 3',
  'backing out for health and family reasons, lot 3',
  'never mind for personal and financial reasons, lot 3',
  'backing out for unexpected medical expenses, lot 3',
  'never mind for a family emergency, lot 3',
  'backing out in the middle of a move, lot 3',
  'never mind on the heels of a layoff, lot 3',
  'pass in the face of rising rent, lot 3',
  'backing out under financial strain, lot 3',
  'never mind over a family emergency, lot 3',
  'I am out in the middle of a move, lot 3',
  'backing out before a big move, lot 3',
  'backing out now that rent went up, lot 3',
  'never mind as money is tight, lot 3',
  'backing out once I saw my bank balance, lot 3',
  'backing out to replace the water heater, lot 3',
  'never mind to repair the furnace, lot 3',
  'pass to settle a hospital bill, lot 3',
  'backing out to care for my mother, lot 3',
  'backing out this week, lot 3',
  'never mind tonight, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('queue second backup and next with conditions and courtesies',()=>{
 it.each([
  'backup whenever it opens up, lot 3',
  'next whenever Bo cancels, lot 3',
  'backup once Bo cancels, lot 3',
  'second once Bo backs out, lot 3',
  'backup for me, lot 3',
  'second for me please, lot 3',
  'next for me, lot 3',
  'backup over here, lot 3',
  'second right here, lot 3',
  'next right here, lot 3',
  'backup in reserve, lot 3',
  'second in reserve, lot 3',
  'next in succession, lot 3',
  'backup much obliged, lot 3',
  'second many thanks indeed, lot 3',
  'backup I appreciate it greatly, lot 3',
  'backup appreciated greatly on lot 3',
  'keep me second, lot 3',
  'hold me second, lot 3',
  'reserve me second spot, lot 3',
  'put my name second, lot 3',
  'add my name second in line, lot 3',
  'save me second, lot 3',
  'backup in the wings, lot 3',
  'next runner up here, lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});

describe('payment words in real claims',()=>{
 it.each([
  'claim lot 3, pass my payment through the app tonight',
  'claim lot 3, second check arrives Friday',
  'claim lot 3, backup checkbook is at home',
  'claim lot 3, next paycheck covers the invoice',
  'claim lot 3, release payment on Friday morning',
  'claim lot 3, withdraw funds to pay the seller',
  'claim lot 3, I am out of cash until wages post',
  'claim lot 3, drop a money order in the mailbox',
  'claim lot 3, cancel my payment app and use a card',
  'claim lot 3, backup card stays in my wallet',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('lot lists and measurement and time talk',()=>{
 it.each([
  'claim lots 3 and also 4 please',
  'claim lot 3 as well as 4 please',
  'claim 3 along with 4 please',
  'claim 3 together with 4 please',
  'claim 3 / 4 please',
  'claim 3 plus also 4 please',
 ])('both lots: %s',(s)=>{const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each([
  'claim lot 3, 4 gallons would be too much',
  'claim lot 3, 4 liters is plenty of room',
  'claim lot 3, 4 nights on the road is fine',
  'claim lot 3, 4 weekends from now suits me',
  'claim lot 3, 4 blooms on it already',
  'claim lot 3, 4 stems in the pot',
  'claim lot 3, 4 cents over is nothing',
  'claim lot 3, 4 degrees colder tonight',
  "claim lot 3, 4 o'clock works for pickup",
  'claim lot 3, 4 shelves are already full',
 ])('lot 3 alone: %s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(ANN);expect(q(r,4),s).toEqual([]);});
});

describe('arrival order reclaim and duplicates',()=>{
 it('older logistics claim wins a shuffled paste',()=>{
  expect(q(read(thread(['Cy Three','sold lot 3 after supper','4m'],['Ann One','claim lot 3, hand lot 3 to the front desk clerk','12m'],['Bo Two','mine lot 3 this afternoon','6m']))))
   .toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('same shown minute falls to paste place again',()=>{
  expect(q(read(thread(['Ann One','dibs lot 3 right now','8m'],['Cy Three','claim lot 3 right now','8m']))))
   .toEqual([['Ann One','claim'],['Cy Three','claim']]);
 });
 it('reclaim after a circumstance release goes behind standing claims',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Ann One','backing out in the middle of a move, lot 3','8m'],['Ann One','claim lot 3 fresh tonight','7m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('queue arrivals keep clock order with new forms',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3','10m'],['Cy Three','backup in reserve, lot 3','7m'],['Ann One','keep me second, lot 3','9m']))))
   .toEqual([['Bo Two','claim'],['Ann One','backup'],['Cy Three','backup']]);
 });
 it('a named handoff recipient never jumps earlier claims here',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Cy Three','claim lot 3','8m'],['Ann One','give lot 3 to Cy this week','7m']))))
   .toEqual([['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('earliest duplicate governs however the paste is shuffled',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3 at midday','8m'],['Ann One','claim lot 3, 4 gallons would be too much','4m'],['Ann One','mine lot 3 early today','11m'])))).toEqual(ANN);
 });
 it('a later next from the winner never demotes the claim',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Ann One','next in succession, lot 3','8m'])))).toEqual(ANN);
 });
});

describe('holdout 2035',()=>{
 it.each(['claim lot 3, hand lot 3 to the early morning freight dispatcher','claim lot 3, I am out tonight with friends','claim lot 3, pass the check through the app'])('claim %s',(s)=>{expect(q(beforeBo(s))).toEqual(ANN)});
 it.each(['drop it outdoors, lot 3','remove it out of a tall locked glass cabinet, lot 3'])('delivery %s',(s)=>{expect(q(afterAnn(s))).toEqual(ANN)});
 it.each(['backing out quite reluctantly, lot 3','never mind for medical and family reasons, lot 3','backing out in the thick of a move, lot 3','pass to repair the roof, lot 3','I am out under real financial strain, lot 3','never mind this evening, lot 3'])('release %s',(s)=>{expect(q(afterAnn(s))).toEqual(BO)});
 it.each(['second whenever Bo cancels, lot 3','keep my name second, lot 3','second thanks indeed, lot 3','backup once it opens up, lot 3'])('queue %s',(s)=>{expect(q(queued(s))).toEqual(QUEUE)});
 it('counted noun and connector',()=>{const r=beforeBo('claim lot 3, 4 acres is a lot of mowing');expect(q(r)).toEqual(ANN);expect(q(r,4)).toEqual([]);
  const r2=read(thread(['Ann One','sold 3 along with 4 tonight','9m']));expect(q(r2)).toEqual([['Ann One','claim']]);expect(q(r2,4)).toEqual([['Ann One','claim']]);});
});
