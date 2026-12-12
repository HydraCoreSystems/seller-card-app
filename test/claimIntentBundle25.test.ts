/*
 * Bundle 25 audit, December 11, 2026. Every blocking case from the independent probe plus fresh variants.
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

describe('bundle 25 audit: talk beside or after a claim',()=>{
 it.each([
  'claim lot 3, pass my card through the reader at pickup','claim lot 3, drop lot 3 off with UPS tomorrow','claim lot 3, drop lot 3 at the post office on Monday','claim lot 3, hand lot 3 to reception tomorrow',
  'claim lot 3, give lot 3 to shipping on Monday','claim lot 3, pass lot 3 to front desk staff at pickup','claim lot 3, hand lot 3 to mail room staff in the morning','claim lot 3, give lot 3 to building management on Friday',
  'claim lot 3, drop lot 3 in a sturdy box please','claim lot 3, drop lot 3 into bubble wrap before shipping','claim lot 3, remove lot 3 from the shelf for shipping please',
  'claim lot 3, remove lot 3 from its wrapping and check it please','claim lot 3, drop lot 3 between foam pads please','claim lot 3, hand lot 3 to the maintenance crew','claim lot 3, give lot 3 to customer service tomorrow',
 ])('beside claim: %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop lot 3 in a sturdy box please, lot 3','drop lot 3 into bubble wrap before shipping','remove lot 3 from the shelf for shipping please','remove lot 3 from its wrapping and check it please','drop lot 3 between foam pads please',
  'cancel my order with a seller on eBay, lot 3','cancel my order with an eBay seller, lot 3','cancel my purchase with a different seller, lot 3','cancel my order with a Marketplace seller, lot 3','cancel my order with a second auction, lot 3','cancel my order with a seller on Etsy, lot 3',
  'cancel my order with a Poshmark seller, lot 3','cancel my order at a thrift store, lot 3',
 ])('alone: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 25 audit: genuine releases',()=>{
 it.each([
  'sorry Dee, remove me please, my car broke down, lot 3','take me out please, lot 3, thank you so much','drop me please, lot 3, work hours got cut','please take my name off, lot 3','take my claim back please, lot 3',
  'I want out, lot 3, sorry about that','let me out of this one, lot 3 please','backing out of buying lot 3, sorry Dee','I am out of buying this, lot 3, thank you','give this one back, lot 3, my hours got cut',
  'hand it back, lot 3, sorry for the trouble','put it back up for grabs, lot 3 please','someone else can have it, lot 3, thank you','return lot 3 to the queue please','no longer interested, lot 3, sorry Dee','I will have to skip this one, lot 3',
  'drop lot 3 please','remove lot 3 thank you, my hours got cut','drop lot 3, sorry','pull me out, lot 3','I need out, lot 3','anyone else can have it, lot 3','give lot 3 back please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['take me out to dinner, lot 3','I will skip the shipping insurance, lot 3','give me back my change, lot 3','return the box, lot 3 is wrapped'])('talk %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 25 audit: queue forms',()=>{
 it.each([
  'in line please, lot 3','behind Bo please, lot 3','after Bo please, lot 3','the backup spot please, lot 3','the second spot please, lot 3','I want the backup spot, lot 3','joining the waitlist, lot 3',
  'I want on the waitlist, lot 3','happy with second, lot 3','number two please, lot 3','in the queue please, lot 3','behind Bo thanks, lot 3','I would take the second spot, lot 3','get on the waitlist, lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['claim lot 3, after school pickup is fine','claim lot 3, behind the house works for pickup','claim lot 3, in line at the post office tomorrow','claim lot 3, the backup plan is Venmo'])('talk %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
describe('bundle 25 audit: lot lists and dimensions',()=>{
 it.each(['claim 3, 4 hooray','claim 3, 4 Dee','claim 3, 4 gorgeous','claim 3 4 hooray','claim 3,4 love them both','claim 3, 4 yay thank you','claim 3, 4 so happy'])('both: %s',(s)=>{
  const r=alone(s);expect(q(r),s).toEqual(ONLY);expect(q(r,4),s).toEqual(ONLY);});
 it.each(['claim lot 3, 4 by 5 inches is perfect for my shelf','claim lot 3, 4 by 6 inch bowl is just right','claim lot 3, 4 by 4 feet of shelf space waiting','claim lot 3, 4 x 6 rug goes under it','claim lot 3, 4 petal flower is gorgeous and big'])('dimension: %s',(s)=>{
  const r=alone(s);expect(q(r),s).toEqual(ONLY);expect(q(r,4),s).toEqual([]);});
});
describe('bundle 25 audit: questions without a mark',()=>{
 it.each([
  'am I too late to claim lot 3','lot 3 claimed or available','lot 3 sold or available','claimed or not, lot 3','sold or still available, lot 3','I was wondering if lot 3 is claimed','wanting to know if lot 3 is claimed',
  'hoping to find out if lot 3 is claimed','please advise if lot 3 is claimed','too late to claim lot 3','is it too late to claim lot 3','are we too late for lot 3',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO);});
 it.each(['hoping to claim lot 3','wanting lot 3, claim it','I was hoping to get lot 3, claim lot 3','claim lot 3, tell me the total'])('claim stays %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN);});
});

describe('bundle 25 builder probe: fresh variants',()=>{
 it.each(['claim lot 3, drop lot 3 off at the depot Friday','claim lot 3, give lot 3 to the mail carrier','claim lot 3, hand lot 3 to our shipping department','claim lot 3, pass my debit card at the counter'])('beside claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each(['remove lot 3 and wrap it in tissue please','drop lot 3 into the tote please','cancel my order with a local shop, lot 3','cancel my order from a different store, lot 3'])('alone talk %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each(['please remove me, lot 3','take me off, lot 3','I would like to withdraw, lot 3','scratch me from the list, lot 3','take my spot away, lot 3','I am no longer interested, lot 3','pass this one back, lot 3'])('release %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['please put me in line, lot 3','waitlist please, lot 3','I would like the second spot, lot 3','be glad to be second, lot 3'])('queue %s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['claim 3, 4 awesome','claim 3 4 please','claim 3, 4 6 inch pot'])('list %s',(s)=>{const r=alone(s);expect(q(r),s).toEqual(ONLY);});
 it.each(['curious whether lot 3 is claimed','am I late for lot 3','sold or available, lot 3','please tell me if lot 3 is open'])('question %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO)});
});
