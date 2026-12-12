/*
 * Bundle 23 audit, December 11, 2026. Every failed case from the independent probe plus fresh variants in the
 * same shapes. A bound act stands unless a positive competing slot is read by shape. Claims resolve strictly by
 * arrival order, first claim wins because the clock says so, never a tie and never seller judgment.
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
const behindBo=(s:string)=>read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUED=[['Bo Two','claim'],['Ann One','backup']];

describe('bundle 23 audit: logistics recipients beside a claim',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the mailman','claim lot 3, give lot 3 to the delivery man','claim lot 3, pass lot 3 to the UPS guy',
  'claim lot 3, hand lot 3 to the warehouse supervisor','claim lot 3, give lot 3 to the shipping manager','claim lot 3, hand lot 3 to the security guard',
  'claim lot 3, give lot 3 to the janitor','claim lot 3, pass lot 3 to the bellhop','claim lot 3, hand lot 3 to the postman','claim lot 3, give lot 3 to the front desk',
  'claim lot 3, give lot 3 to my neighbor','claim lot 3, hand lot 3 to the guy at the counter','claim lot 3, pass lot 3 to a coworker','claim lot 3, give lot 3 to the lady next door',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each(['give lot 3 to the next person','hand lot 3 to Bo','give lot 3 to the winner','pass lot 3 to the next buyer','give lot 3 to someone else','hand lot 3 to whoever is next'])('queue receiver releases: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 23 audit: packing and venue talk alone',()=>{
 it.each([
  'drop it onto bubble wrap, lot 3','drop it between foam sheets, lot 3','drop it under tissue paper, lot 3','drop it into shredded paper, lot 3','remove it from packing peanuts, lot 3',
  'cancel my order at Walmart, lot 3','cancel my order from Amazon, lot 3','cancel my order with Target, lot 3','cancel my purchase at Costco, lot 3','cancel my order on eBay, lot 3',
  'drop it onto a newspaper, lot 3','remove it from the cardboard, lot 3','cancel my order at Kroger, lot 3','cancel my order from Temu, lot 3','drop it between towels, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 23 audit: genuine releases with plain reasons and courtesies',()=>{
 it.each([
  'backing out funds are low, lot 3','never mind rent is due, lot 3','pass rent went up, lot 3','I am out funds are low, lot 3','backing out bills piled up, lot 3',
  'never mind money got tight, lot 3','pass work slowed down, lot 3','backing out this afternoon, lot 3','backing out just now, lot 3','backing out at this point, lot 3',
  'never mind at the moment, lot 3','backing out by necessity, lot 3','backing out completely, lot 3','never mind altogether, lot 3','backing out no hard feelings, lot 3',
  'backing out all the best, lot 3','never mind take care, lot 3','pass good luck everyone, lot 3','backing out knowing my budget, lot 3','backing out for good, lot 3',
  'pass the car needs work, lot 3','I am out the truck broke down, lot 3','never mind have a great day, lot 3','backing out best wishes, lot 3','I am out good luck to all, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['never mind my question, lot 3','never mind the shipping, lot 3','I am out of town, lot 3','I am out shopping, lot 3','I am out with friends, lot 3','backing out of the driveway, lot 3'])('talk stays: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 23 audit: genuine queue forms',()=>{
 it.each([
  'second on the waitlist, lot 3','backup on the waiting list, lot 3','second in the lineup, lot 3','next on the waitlist, lot 3','second waiting, lot 3',
  'second even if Bo keeps it, lot 3','backup whether Bo passes or not, lot 3','second for when Bo passes, lot 3','second hoping it opens, lot 3','backup take your time, lot 3',
  'second no rush, lot 3','mark me second, lot 3','note me second, lot 3','enter me second, lot 3','I call second, lot 3','dibs on second, lot 3','claiming second spot, lot 3',
  'log me second, lot 3','register me second, lot 3','backup no pressure, lot 3','second whenever it frees up, lot 3','calling second, lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it('queue clock order',()=>{
  const r=read(thread(['Bo Two','claim lot 3','12m'],['Ann One','second on the waitlist, lot 3','10m'],['Cy Three','backup standby, lot 3','8m']));
  expect(q(r)).toEqual([['Bo Two','claim'],['Ann One','backup'],['Cy Three','backup']]);
 });
});
describe('bundle 23 audit: lot lists',()=>{
 it.each(['claim 3, also 4 please','claim 3 also 4 please','claim 3 with 4 please','claim 3 then 4 please','claim lots 3-4 please','claim lots 3 through 4 please','claim lots 3 to 4 please','claim 3 in addition to 4 please','claim 3 and 4 please','claim lots 3, 4'])('both lots: %s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each([
  'claim lot 3, 4 quart bowl is the size I need','claim lot 3, 4 gallon pot would be huge','claim lot 3, 4 liter planter is plenty','claim lot 3, 4 bloom spike on it already',
  'claim lot 3, 4 stem cutting looks healthy','claim lot 3, 4 tier shelf is waiting at home','claim lot 3, 4 cup bowl is perfect','claim lot 3, 4 pint jar sits beside it',
  'claim lot 3, 4 pack would be great','claim lot 3, 4 tonight works for pickup','claim lot 3, 6 inch pot fits','claim lot 3, 2 foot trellis goes with it',
 ])('lot 3 only: %s',(s)=>{const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([]);});
});
describe('bundle 23 audit: questions without punctuation and backup talk',()=>{
 it.each(['anybody claim lot 3 yet','whose claim is lot 3','any dibs on lot 3 yet','can lot 3 be mine','could lot 3 be mine','what buyer claimed lot 3','who has lot 3','which buyer has lot 3 now'])('question %s',(s)=>{
  const r=beforeBo(s);expect(q(r),s).toEqual(BO);});
 it('backup talk beside a claim',()=>{expect(q(beforeBo('claim lot 3, I keep a spare backup here'))).toEqual(ANN);});
 it.each(['claim lot 3, I have a backup card','claim lot 3, my backup plan is Venmo','sold lot 3, backup charger is in the truck'])('talk %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN);});
});
describe('bundle 23 audit: arrival order built on intent',()=>{
 it('reclaim after release',()=>{
  const r=read(thread(['Ann One','claim lot 3','11m'],['Bo Two','claim lot 3','10m'],['Ann One','backing out funds are low, lot 3','9m'],['Ann One','claim lot 3 fresh again','8m']));
  expect(q(r)).toEqual([['Bo Two','claim'],['Ann One','claim']]);});
 it('release timed after claim, pasted before it',()=>{
  const r=read(thread(['Ann One','never mind rent is due, lot 3','7m'],['Ann One','claim lot 3','11m'],['Bo Two','claim lot 3','10m']));
  expect(q(r)).toEqual(BO);});
});

describe('bundle 23 fresh variants, builder probe',()=>{
 it.each([
  'claim lot 3, give lot 3 to the neighbor kid','claim lot 3, hand lot 3 to our mail carrier','claim lot 3, pass lot 3 to the guy who picks up',
  'claim lot 3, give lot 3 to my husband','claim lot 3, hand lot 3 to the courier at the door','claim lot 3, give lot 3 to the stockroom crew',
 ])('handoff beside claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it onto the cardboard sheet, lot 3','remove it from kraft paper, lot 3','cancel my order from Shein, lot 3','cancel my order at Home Depot, lot 3','drop it into corrugated wrap, lot 3',
 ])('packing or venue %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'backing out money is short, lot 3','pass the roof is leaking, lot 3','I am out my paycheck is late, lot 3','backing out too much going on, lot 3',
  'never mind sorry everyone, lot 3','pass best of luck, lot 3','backing out for now, lot 3','never mind after all, lot 3','backing out so sorry, lot 3',
 ])('genuine %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each([
  'second in the queue, lot 3','backup on the standby list, lot 3','second spot in line, lot 3','second if possible, lot 3','backup just in case, lot 3',
  'mark me as second, lot 3','add me as backup, lot 3','second as long as Bo does not pay, lot 3','backup hopefully, lot 3',
 ])('queue %s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each([
  'claim lot 3, second bowl is for my mom','claim lot 3, backup battery is in the car','claim lot 3, give me a second','claim lot 3, one second please','claim lot 3, backup plan is Zelle',
 ])('queue talk beside claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each(['claim 3, 5 inch tall please','claim lot 3, 8 oz jar goes with it','claim lot 3, 2 hour drive tomorrow','claim lot 3, 12 pack of ties on the way'])('measure %s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([]);});
 it.each(['claim 3 and 4 pay Friday','claim lots 3, 4','claim 3 plus 4','claim lots 3 thru 4'])('lists %s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each(['who claimed lot 3','which lot is mine','what is the price on lot 3','anyone claim lot 3','whom do I pay for lot 3','will lot 3 ship Monday'])('question %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO);});
 it.each(['can pay tonight claim lot 3','will pay Friday, claim lot 3','what a deal, claim lot 3','mine lot 3, any chance of shipping Monday'])('claim not question %s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(ANN);});
});

describe('bundle 23 builder probe: ordinary talk keeps the winner under the inverted defaults',()=>{
 it.each([
  'pass me the plate, lot 3','my boarding pass is ready, lot 3','I pass by there daily, lot 3','never mind the weather, lot 3',
  'I am out of milk, lot 3','I am out at the store, lot 3','backing out of my driveway now, lot 3','I am out on the porch, lot 3','I am out working until six, lot 3',
  'never mind about the shipping, lot 3','backing out onto the road, lot 3',
 ])('talk %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'claim lot 3, pass me the invoice','claim lot 3, I will pass by Friday to pick up','sold lot 3, pass the venmo handle','claim lot 3, going to pass the info along',
  'claim lot 3, I am out of town until Friday','claim lot 3, never mind the shipping question','claim lot 3, backing out of the lot now to get my car',
 ])('beside claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
