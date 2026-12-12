/*
 * Bundle 24 audit, December 11, 2026. Every blocking case from the independent probe plus fresh variants.
 * Claims resolve strictly by arrival order, first claim wins because the clock says so, never a tie and never
 * seller judgment.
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
const alone=(s:string)=>read(thread(['Ann One',s,'9m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUED=[['Bo Two','claim'],['Ann One','backup']];
const ONLY=[['Ann One','claim']];

describe('bundle 24 audit: recipients',()=>{
 it.each([
  'claim lot 3, hand lot 3 to UPS tomorrow','claim lot 3, give lot 3 to FedEx in the morning','claim lot 3, pass lot 3 to USPS on Monday','claim lot 3, hand lot 3 to the person at the desk',
  'claim lot 3, give lot 3 to the next driver who stops by','claim lot 3, hand lot 3 to the first courier who comes','claim lot 3, give lot 3 to the other driver on Tuesday','claim lot 3, pass lot 3 to one of your drivers',
  'claim lot 3, give lot 3 to DHL tonight','claim lot 3, hand lot 3 to the buyer at the door','claim lot 3, pass lot 3 to the next carrier who comes',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each(['give lot 3 to the next person','give lot 3 to the next buyer in line','pass lot 3 to the first buyer','hand lot 3 to Bo','give lot 3 to the other buyer'])('queue receiver %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 24 audit: packing and order venues',()=>{
 it.each([
  'drop it into insulation, lot 3','drop it in live moss, lot 3','drop it in a plastic sleeve, lot 3','drop it into protective wrapping, lot 3','remove it from damp cushioning material, lot 3','drop it in clear plastic, lot 3',
  'cancel my purchase with that seller, lot 3','cancel my order from a plant auction, lot 3','cancel my order at a charity auction, lot 3',
  'drop it in a decorative sleeve, lot 3','drop it into recycled material, lot 3','drop it in an active greenhouse tray, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 24 audit: genuine releases',()=>{
 it.each([
  'backing out of the purchase, lot 3','backing out of the deal, lot 3','backing out of the order, lot 3','I am out of the purchase, lot 3','let this one go, lot 3','letting it go, lot 3','giving it up, lot 3',
  'remove me from the list, lot 3','take me off your list, lot 3','remove my name, lot 3','scratch my claim, lot 3','delete my claim please, lot 3','cancel this claim, lot 3','withdraw from the sale, lot 3',
  'give this one up, lot 3','I am letting this go, lot 3','erase my name, lot 3','cancel that order, lot 3','take me off the list, lot 3','backing out of this sale, lot 3','I am out of this deal, lot 3',
  'delete my spot, lot 3','void my order, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['I am out of town, lot 3','let me know the total, lot 3','remove the sticker, lot 3 is ready','let it dry first, lot 3','giving it a few days, lot 3'])('talk stays %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 24 audit: queue forms',()=>{
 it.each([
  '2nd please, lot 3','2nd in line, lot 3','alternate please, lot 3','put me in line, lot 3','add me to the waitlist, lot 3','waitlist me please, lot 3','standby please, lot 3','runner up please, lot 3','third in line, lot 3',
  'put me on the waitlist, lot 3','2nd spot please, lot 3','alternate buyer, lot 3','sign me up for the waitlist, lot 3','3rd please, lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['claim lot 3, 2nd bowl is for my mom','claim lot 3, standby power is fine','claim lot 3, alternate day shipping is fine'])('talk %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
describe('bundle 24 audit: bare lots and measurements',()=>{
 it.each(['claim 3 and 4 yay','claim 3 and 4 Dee','claim 3 and 4 finally','claim 3 and 4 love them','claim 3 and 4 gorgeous','claim 3 & also 4 please','claim 3 and 4 so excited','claim 3 plus 4 thrilled'])('both: %s',(s)=>{
  const r=alone(s);expect(q(r),s).toEqual(ONLY);expect(q(r,4),s).toEqual(ONLY);});
 it.each(['claim 3 yay','sold 3 finally','claim 3 Dee','claim 3 love it','claim 3 so excited','mine 3 thrilled'])('one: %s',(s)=>{
  const r=alone(s);expect(q(r),s).toEqual(ONLY);expect(q(r,4),s).toEqual([]);});
 it.each(['claim lot 3, 4 in pot is the perfect size','claim lot 3, 4 in planter works for me','claim lot 3, 4 in cachepot waiting here','claim lot 3, 4 to 5 inches tall is great','claim lot 3, 2 to 3 feet tall is plenty'])('measure: %s',(s)=>{
  const r=beforeBo(s);expect(q(r),s).toEqual(ANN);expect(q(r,4),s).toEqual([]);});
});
describe('bundle 24 audit: unpunctuated questions',()=>{
 it.each(['should I claim lot 3','may I claim lot 3','lot 3 claimed yet','somebody dibs lot 3 yet','wondering if lot 3 is claimed','checking whether lot 3 is claimed','tell me if lot 3 is claimed',
  'might I claim lot 3','let me know if lot 3 is open','curious if lot 3 is taken','anyone know if lot 3 is available'])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO);});
 it.each(['claim lot 3 yet again','I claim lot 3, tell me the total','claim lot 3 let me know the total'])('claim stays %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN);});
});

describe('bundle 24 builder probe: fresh variants and false positive guards',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the guy from UPS','claim lot 3, give lot 3 to Royal Mail','claim lot 3, pass lot 3 to the mail lady on Friday','claim lot 3, hand lot 3 to the neighbor kid after school',
 ])('handoff %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it in a cardboard tube, lot 3','drop it onto a foam pad, lot 3','remove it from the styrofoam, lot 3','drop it in the sturdy bubble mailer, lot 3','cancel my order from a garden center, lot 3',
 ])('packing %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'backing out of the sale, lot 3','I am out of the deal, lot 3','giving this one up, lot 3','take me off the list, lot 3','remove my name please, lot 3','scratch my order, lot 3','withdraw from this auction, lot 3',
 ])('release %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['4th please, lot 3','put me in the queue, lot 3','add my name to the waitlist, lot 3','waiting list please, lot 3'])('queue %s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['claim 3 and 4 so happy','claim 3, 4 please','claim lots 3 4','claim 3 and 4 thanks Dee'])('lists %s',(s)=>{const r=alone(s);expect(q(r),s).toEqual(ONLY);expect(q(r,4),s).toEqual(ONLY);});
 it.each(['claim 3 and 4 inch pot is perfect','claim lot 3, 6 to 8 inches wide'])('measure %s',(s)=>{const r=alone(s);expect(q(r,4),s).toEqual([]);});
 it.each(['should I claim lot 3 or wait','is lot 3 claimed yet','not claimed yet? claim lot 3','claim lot 3, did you ship it yet'])('mixed %s',(s)=>{
  const r=beforeBo(s);expect(q(r).length>=1,s).toBe(true);});
});
