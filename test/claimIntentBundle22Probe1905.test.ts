/*
 * Fresh adversarial probe, December 11, 2026 about 7:05 PM EST. New probe
 * phrasings checked for exact reuse against every existing tree test file
 * (setup lines such as the seller lots and a plain competing claim excluded).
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

describe('governing claim beside handling delivery and handoff talk',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the UPS driver',
  'claim lot 3, pass lot 3 to the FedEx driver please',
  'claim lot 3, give lot 3 to the postal worker',
  'claim lot 3, hand lot 3 to the shipping clerk',
  'claim lot 3, pass lot 3 to the warehouse packer',
  'claim lot 3, hand lot 3 to the delivery person',
  'claim lot 3, drop it in a padded mailer',
  'sold lot 3, remove it from the glass cabinet before wrapping',
  'mine lot 3, drop it beside the loading dock',
  'claim lot 3, cancel my order at the hardware store',
  'claim lot 3, drop it with the front desk clerk',
  'claim lot 3, give it to my neighbor when it arrives',
  'claim lot 3, withdraw funds from savings to cover it',
  'claim lot 3, cancel my dentist appointment tomorrow',
  'claim lot 3, remove the price sticker gently',
  'claim lot 3, I am out running errands until noon',
  'claim lot 3, backing out of the garage in a minute',
  'claim lot 3, never mind the coupon code',
  'claim lot 3, drop it at dawn if the truck is early',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it inside the storage locker, lot 3',
  'remove it from behind the service counter, lot 3',
  'drop it in a padded envelope, lot 3',
  'drop it under the loading dock, lot 3',
  'cancel my order through the resale site, lot 3',
 ])('explicit delivery or channel alone: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('genuine releases with circumstance reason and courtesy tails',()=>{
 it.each([
  'backing out with regret, lot 3',
  'backing out thank you for understanding, lot 3',
  'I am out thank you for understanding, lot 3',
  'never mind thank you for understanding, lot 3',
  'pass thank you for understanding, lot 3',
  'backing out with bills piling up, lot 3',
  'backing out during a rough month, lot 3',
  'never mind with regret, lot 3',
  'drop it under the circumstances, lot 3',
  'cancel my order in the middle of a move, lot 3',
  'drop it on the heels of a layoff, lot 3',
  'cancel my order in the face of rising rent, lot 3',
  'drop it through no fault of my own, lot 3',
  'take me off the list, lot 3',
  'drop it my landlord raised the rent on Tuesday, lot 3',
  'cancel my order the roof is leaking, lot 3',
  'drop it facing a big tax bill, lot 3',
  'cancel my order after a job loss, lot 3',
  'drop it with sincere apologies, lot 3',
  'cancel my order thank you so very much, lot 3',
  'cancel my order given a family move, lot 3',
  'drop it without a paycheck this month, lot 3',
  'withdraw my claim during a layoff, lot 3',
  'let it go thank you for understanding, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('queue backup and second conditions and courtesies',()=>{
 it.each([
  'second when Bo backs out, lot 3',
  'backup when the winner cancels, lot 3',
  'second assuming Bo backs out, lot 3',
  'backup assuming the winner cancels, lot 3',
  'next when Bo backs out, lot 3',
  'next in the event Bo passes, lot 3',
  'next assuming Bo passes, lot 3',
  'second thank you so very much, lot 3',
  'backup thanks ever so kindly, lot 3',
  'second with sincere thanks, lot 3',
  'backup with heartfelt gratitude, lot 3',
  'second please and thanks a whole lot, lot 3',
  'next please friend, lot 3',
  'next thank you Dee, lot 3',
  'second to claim if Bo passes, lot 3',
  'backup behind the winner with gratitude, lot 3',
  'count me second please, lot 3',
  'list me as second behind Bo, lot 3',
  'I want to be second if Bo passes, lot 3',
  'second on this item when Bo backs out, lot 3',
  'backup for that lot assuming she cancels, lot 3',
  'second in line when the winner backs out, lot 3',
  'next up when Bo backs out, lot 3',
  'second if she changes her mind, lot 3',
  'backup should payment fall through, lot 3',
  'second runner up please, lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});

describe('payment and time words in real claims',()=>{
 it.each([
  'claim lot 3, backup debit card is ready',
  'claim lot 3, next direct deposit covers it',
  'claim lot 3, second payment app is ready',
  'claim lot 3, pay by money order Thursday',
  'could not pass this one up, claim lot 3 tonight',
  'claim lot 3, backup if my debit card is refused',
  'sold lot 3, wages land at midnight',
  'claim lot 3, one brief second while I open the app',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('questions',()=>{
 it.each([
  'has anyone claimed lot 3',
  'where does lot 3 ship from',
  'would you hold lot 3 until Friday',
  'is the winner of lot 3 still paying',
  'how long is the line for lot 3',
  'did the buyer of lot 3 back out',
  'any chance a second one exists, lot 3',
  'what condition is lot 3 in',
 ])('%s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(BO);expect(lot(r).others.map(x=>x.author)).toContain('Ann One');});
 it('a claim beside a delivery question still claims',()=>{
  expect(q(beforeBo('claim lot 3 this evening, does the truck come Saturday?'))).toEqual(ANN);
 });
});

describe('lot lists',()=>{
 it.each([
  'claim lots 3 + 4, invoice Thursday',
  'claim #3, #4 please',
  '3 and 4 mine please',
  'claim 3 and 4, pay within a day',
 ])('both lots: %s',(s)=>{const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each([
  'claim 3, 4 leaves on it is lovely',
  'claim lot 3, a 4 inch rim is ideal',
  'claim 3, pay in 4 days',
  'claim lot 3 for 4 dollars shipping',
 ])('lot 3 alone: %s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(ANN);expect(q(r,4),s).toEqual([]);});
});

describe('arrival order only',()=>{
 it('older claim wins however the paste is shuffled',()=>{
  expect(q(read(thread(['Cy Three','sold lot 3 at supper','5m'],['Ann One','mine lot 3 at dawn','11m'],['Bo Two','claim lot 3 at lunch','7m']))))
   .toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('same shown minute falls to paste place, never a tie',()=>{
  expect(q(read(thread(['Bo Two','sold lot 3 first in paste','8m'],['Ann One','mine lot 3 second in paste','8m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('a later duplicate never moves the earliest claim',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3 after Ann','8m'],['Ann One','sold lot 3 once again','4m'],['Ann One','mine lot 3 originally','10m'])))).toEqual(ANN);
 });
 it('reclaim after backing out with regret goes behind standing claims',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Ann One','backing out with regret, lot 3','8m'],['Ann One','claim lot 3 afresh','7m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('a queue condition naming another buyer never releases the speaker',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3','10m'],['Ann One','second when Bo backs out, lot 3','9m'],['Cy Three','backup when the winner cancels, lot 3','8m']))))
   .toEqual([['Bo Two','claim'],['Ann One','backup'],['Cy Three','backup']]);
 });
 it('a named handoff recipient never jumps the clock',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Cy Three','claim lot 3','8m'],['Ann One','hand lot 3 to Cy with thanks','7m']))))
   .toEqual([['Bo Two','claim'],['Cy Three','claim']]);
 });
});

// Holdout variants the fix was not tuned on.
describe('holdout',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the DHL driver',
  'claim lot 3, give lot 3 to the parcel clerk',
  'claim lot 3, pass lot 3 to the night shift packer',
 ])('handoff %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'backing out amid layoffs, lot 3',
  'never mind during a rough month, lot 3',
  'cancel my order in the midst of a family move, lot 3',
  'pass with sincere apologies, lot 3',
 ])('release %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each([
  'drop it in the back of the truck, lot 3',
  'remove it from under the glass counter, lot 3',
 ])('delivery alone %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'second when the winner cancels, lot 3',
  'backup thanks truly very much, lot 3',
  'second with warm thanks, lot 3',
  'next assuming the winner backs out, lot 3',
 ])('queue %s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});
