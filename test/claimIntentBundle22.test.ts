/*
 * Bundle 22 audit, December 11, 2026. Every failed case from the independent probe, every passed talk
 * and genuine form in that probe, and fresh variants in the same shapes. Governing context and semantic
 * slots decide, not the word a tail opens with. Claims resolve strictly by arrival order, first claim
 * wins because the clock says so, never a tie and never seller judgment.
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
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
describe('talk beside a real claim keeps winner',()=>{
 it.each([
  'claim lot 3, drop it off Friday',
  'claim lot 3, drop it at the post office',
  'claim lot 3, remove it from the shelf',
  'claim lot 3, cancel my order with the other shop',
  'claim lot 3, drop it in the box',
  'claim lot 3, drop it right in the box please',
  'claim lot 3, drop it straight in the mail please',
  'claim lot 3, drop it somewhere safe please',
  'claim lot 3, drop it whenever you ship please',
  'claim lot 3, drop it sometime this week please',
  'claim lot 3, drop it this week please',
  'claim lot 3, drop it next week please',
  'claim lot 3, remove it completely from the shelf before packing',
  'claim lot 3, drop it flat in the box please',
  'claim lot 3, drop it face down in the box please',
  'claim lot 3, drop it priority mail please',
  'claim lot 3, drop it USPS please',
  'claim lot 3, drop it local pickup please',
  'claim lot 3, drop it curbside please',
  'claim lot 3, drop it wherever is easiest',
  'claim lot 3, cancel my order somewhere else',
  'claim lot 3, cancel my order elsewhere please',
  'claim lot 3, cancel my order via eBay',
  'claim lot 3, cancel my order using the other app',
  'claim lot 3, one second please',
  'claim lot 3, give me a second',
  'claim lot 3, one more second please',
  'claim lot 3, hang on one second',
  'claim lot 3, just a second please',
  'claim lot 3, next paycheck covers it',
  'claim lot 3, next payday I will send payment',
  'claim lot 3, next bonus covers it',
  'claim lot 3, next deposit lands soon',
  'claim lot 3, next transfer covers it',
  'claim lot 3, next payout covers it',
  'claim lot 3, I can pay next Friday',
  'claim lot 3, payment Friday by Venmo',
  'sold lot 3, backup card is ready if Venmo fails',
  'claim lot 3, I will pay in 24 hours',
  'claim lot 3, backup payment method is PayPal',
  'claim lot 3, backup card is on file',
  'claim lot 3, backup funds cover it',
  'claim lot 3, backup battery is in the truck',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
describe('genuine releases still act',()=>{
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
  'drop it on second thought, lot 3',
  'cancel my order before it ships, lot 3',
  'drop it if you can, lot 3',
  'cancel my order after thinking it over, lot 3',
  'drop it and sorry about that, lot 3',
  'cancel my order too please, lot 3',
  'remove it from my order, lot 3',
  'cancel my order from this sale, lot 3',
  'drop it I got laid off Friday, lot 3',
  'cancel my order my hours got cut this morning, lot 3',
  'drop it to make rent in January, lot 3',
  'cancel my order but thank you, lot 3',
  'remove it when you get a chance, lot 3',
  'drop it with much regret, lot 3',
  'cancel my order also please, lot 3',
  'drop it for me please, lot 3',
  'cancel my order for now, lot 3',
  'drop it reluctantly, lot 3',
  'cancel my order I overspent, lot 3',
  'drop it budget is blown, lot 3',
  'pass lot 3 to save money',
  'pass lot 3 because rent is due',
  'pass on lot 3 my car died',
  'withdraw my claim on lot 3, rent comes first',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('genuine queue forms',()=>{
 it.each([
  'second behind Bo, lot 3',
  'second after Bo, lot 3',
  'second buyer, lot 3',
  'second here, lot 3',
  'second claim, lot 3',
  'second dibs, lot 3',
  'second up please, lot 3',
  'second person, lot 3',
  'second to Bo, lot 3',
  'second if Bo passes, lot 3',
  'second in case Bo passes, lot 3',
  'backup person, lot 3',
  'backup to Bo, lot 3',
  'backup thanks so much, lot 3',
  'second thanks so much, lot 3',
  'second please and thank you, lot 3',
  'backup please and thank you, lot 3',
  'second spot thanks so much, lot 3',
  'backup buyer thanks so much, lot 3',
  'backup if Bo passes, lot 3',
  'next in line, lot 3',
  'next person please, lot 3',
 ])('%s',(s)=>{const r=read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));expect(q(r),s).toEqual([['Bo Two','claim'],['Ann One','backup']])});
});
describe('questions lists arrival unicode reclaim',()=>{
 it.each(['is lot 3 still open?','how much is shipping on lot 3?','did anyone claim lot 3?','can I be second on lot 3?','should I claim lot 3?'])('question %s',(s)=>{
   const r=beforeBo(s); expect(q(r)).toEqual(BO); expect(lot(r).others.map(x=>x.author)).toContain('Ann One');});
 it('lists',()=>{
   let r=beforeBo('claim 3, will pay in 48 hours'); expect(q(r)).toEqual(ANN); expect(q(r,4)).toEqual([]);
   r=beforeBo('claim 3, a 4 quart bowl is perfect'); expect(q(r,4)).toEqual([]);
   r=read(thread(['Ann One','claim lots 3 and 4, pay Thursday','9m'])); expect(q(r)).toEqual([['Ann One','claim']]); expect(q(r,4)).toEqual([['Ann One','claim']]);
 });
 it('clock reclaim unicode',()=>{
   expect(q(read(thread(['Bo Two','claim lot 3','7m'],['Ann One','claim lot 3','9m'])))).toEqual(ANN);
   expect(q(read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One','pass lot 3','7m'],['Ann One','claim lot 3 again','6m'])))).toEqual([['Bo Two','claim'],['Ann One','claim']]);
   expect(q(read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One','drop it thanks so much, lot 3','7m'],['Ann One','claim lot 3 again','6m'])))).toEqual([['Bo Two','claim'],['Ann One','claim']]);
   expect(q(read(thread(['王小明','claim lot 3','9m'],['李小红','claim lot 3','8m'])))).toEqual([['王小明','claim'],['李小红','claim']]);
 });
});

describe('fresh variants in the same shapes',()=>{
 it.each([
  'claim lot 3, drop it gently underneath the packing paper please',
  'sold lot 3, remove it slowly from the display before wrapping',
  'claim lot 3, drop it early next Tuesday if convenient',
  'claim lot 3, drop it however you normally ship',
  'claim lot 3, drop it bundled with the others',
  'claim lot 3, cancel my purchase through the auction site',
  'claim lot 3, drop it sealed in a padded envelope',
  'claim lot 3, remove it upright from its stand',
  'claim lot 3, drop it sometime after the holidays',
  'claim lot 3 drop it whenever the truck comes',
  'mine lot 3, drop it later this month',
  'claim lot 3, cancel my order for the chairs',
  'claim lot 3, drop it downstairs please',
  'claim lot 3, drop it porch side please',
  'claim lot 3, second vase for my sister',
  'claim lot 3, backup charger is in the truck',
  'claim lot 3, second thought on shipping',
  'claim lot 3, one quick second please',
  'claim lot 3, drop it gently because it is fragile',
  'claim lot 3, remove it carefully to keep it safe',
 ])('talk %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'claim lot 3, changed my mind',
  'claim lot 3, cancel my claim',
  'claim lot 3, drop my spot',
  'claim lot 3, release lot 3',
  'claim lot 3, drop it because rent is due',
  'claim lot 3, cancel my order for lot 3',
 ])('strong release beside a claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO)});
 it.each([
  'drop it after sleeping on it, lot 3',
  'cancel my order my furnace died on Tuesday, lot 3',
  'remove it to keep the lights on in February, lot 3',
  'drop it work dried up this month, lot 3',
  'cancel my order with deep regret, lot 3',
  'drop it many thanks, lot 3',
  'remove it from my order thank you kindly, lot 3',
  'drop it since the car bill landed Monday, lot 3',
  'cancel my order before anything ships, lot 3',
  'drop it I overspent at the grocery store Friday, lot 3',
  'remove it budget is gone this morning, lot 3',
  'cancel my order for health reasons, lot 3',
  'drop it reluctantly thank you a bunch, lot 3',
  'cancel my order at this point, lot 3',
  'drop it with everything going on, lot 3',
 ])('genuine %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each([
  'drop it right in the box please, lot 3',
  'cancel my order via eBay, lot 3',
  'cancel my order for the chairs, lot 3',
  'remove it completely from the shelf, lot 3',
  'drop it to my sister, lot 3',
  'cancel my order elsewhere, lot 3',
 ])('explicit talk slot alone %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'second alternate thanks a bunch, lot 3',
  'backup name thank you kindly, lot 3',
  'second in the running, lot 3',
  'backup position if the winner backs out, lot 3',
  'second should Bo back out, lot 3',
  'second when Bo passes, lot 3',
  'backup to Bo Two, lot 3',
  'second spot behind Bo, lot 3',
  'backup interested many thanks, lot 3',
  'second runner please and thanks so much, lot 3',
  'sign me up second, lot 3',
  'backup for this one thank you a lot, lot 3',
  'next thanks so much, lot 3',
  'second on the list, lot 3',
  'second thank you ever so much, lot 3',
  'backup thanks a million, lot 3',
  'second in case the winner backs out, lot 3',
  'second after the winner, lot 3',
  'backup behind the first buyer, lot 3',
 ])('queue %s',(s)=>{const r=read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));expect(q(r),s).toEqual([['Bo Two','claim'],['Ann One','backup']])});
});
