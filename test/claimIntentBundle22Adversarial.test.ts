/*
 * Fresh adversarial probe of the bundle 22 takeover tree, December 11, 2026.
 * New phrasings only, none copied from the shipped or takeover tests. Plain seller
 * meaning only: no borderline case is counted. Claims resolve strictly by arrival
 * order, first claim wins because the clock says so, never a tie and never seller
 * judgment.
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

describe('governing claim beside handling or delivery talk',()=>{
 it.each([
  'claim lot 3, drop it off at my office Monday',
  'sold lot 3, remove it from the display case and wrap it well',
  'mine lot 3, drop it behind the gate please',
  'claim lot 3, drop it on the porch with the rest',
  'claim lot 3, cancel my purchase at the other store',
  'drop it in the tote for me, claim lot 3',
  'claim lot 3, remove it before the others so it does not chip',
  'claim lot 3, drop it FedEx ground please',
  'claim lot 3, drop it inside double boxing',
  'claim lot 3, remove it gently from the crate',
  'claim lot 3, drop it by courier tomorrow',
  'claim lot 3, cancel my order on Marketplace',
  'claim lot 3, drop it under the awning',
  'claim lot 3, drop it with my other packages',
  'claim lot 3, hand lot 3 to the delivery driver',
  'claim lot 3, pass lot 3 to the packer',
  'claim lot 3, give it to my daughter for her birthday',
  'claim lot 3, withdraw cash to pay you',
  'claim lot 3, cancel my other plans Friday',
  'claim lot 3, remove the tag from it before shipping',
  'claim lot 3, I am out of town until Monday',
  'claim lot 3, never mind the shipping question',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it under the awning, lot 3',
  'remove it from the crate, lot 3',
  'drop it in a sturdy box, lot 3',
  'drop it at my office Monday, lot 3',
 ])('explicit delivery alone still refuses a release: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('genuine releases with reasons days and courtesies',()=>{
 it.each([
  'drop it with bills piling up, lot 3',
  'cancel my order with rent due Wednesday, lot 3',
  'drop it under financial strain, lot 3',
  'cancel my order over a family emergency, lot 3',
  'drop it on a fixed income, lot 3',
  'cancel my order with a sick kid at home, lot 3',
  "cancel my order on my doctor's advice, lot 3",
  'drop it amid layoffs at work, lot 3',
  'cancel my order with work slowing down, lot 3',
  'drop it with apologies to everyone, lot 3',
  'drop it thank you for understanding, lot 3',
  'cancel my order please I am so sorry, lot 3',
  'drop it my paycheck shrank on Wednesday, lot 3',
  'remove it since tuition is due in March, lot 3',
  'cancel my order the vet bill hit this afternoon, lot 3',
  'drop it taxes are due in April, lot 3',
  'remove it I already own two, lot 3',
  'cancel my order bought too much this week, lot 3',
  'cancel my order sorry to do this, lot 3',
  'drop it for family reasons, lot 3',
  'pass lot 3, my transmission died Thursday',
  'release my claim on lot 3, furnace bill arrived',
  'remove it from my list thank you for understanding, lot 3',
  'cancel my order in full, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('queue second and backup conditions and courtesies',()=>{
 it.each([
  'second thank you for understanding, lot 3',
  'backup thanks for considering me, lot 3',
  'second in the event Bo passes, lot 3',
  'backup in the event it falls through, lot 3',
  'put me down as second, lot 3',
  'count me in as second, lot 3',
  'pencil me in for second, lot 3',
  'I would love to be second, lot 3',
  'happy to be second, lot 3',
  'second for this lot if Bo passes, lot 3',
  'backup spot thank you for your time, lot 3',
  'second with gratitude, lot 3',
  'backup much appreciated, lot 3',
  'second please friend, lot 3',
  'backup thank you Dee, lot 3',
  'second should the first buyer pass, lot 3',
  'backup if Bo does not pay, lot 3',
  'second if payment falls through, lot 3',
  'next up if Bo passes, lot 3',
  'second dibs if it comes free, lot 3',
  'backup buyer here please, lot 3',
  'second after Bo Two thanks, lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
 it.each([
  'claim lot 3, second bowl for the shelf',
  'claim lot 3, wait a little second',
  'claim lot 3, my second card is ready',
 ])('queue lookalike beside a claim: %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('payment words in real claims',()=>{
 it.each([
  'claim lot 3, backup plan if Venmo is down',
  'claim lot 3, second card if the first declines',
  'claim lot 3, backup account if needed',
  'sold lot 3, pay next week after payday',
  'claim lot 3, I do not want to miss this',
  'mine lot 3, invoice me and I will send the money tonight',
  'claim lot 3, next payment goes out Monday',
  'claim lot 3, cash in hand at pickup Saturday',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('questions',()=>{
 it.each([
  'is anyone second on lot 3?',
  'can I claim lot 3 if Bo passes?',
  'who won lot 3?',
  'do you ship lot 3 to Ohio?',
  'is lot 3 available',
  'how much shipping for lot 3',
  'any chance lot 3 is open',
  'what is lot 3 made of',
 ])('%s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(BO);expect(lot(r).others.map(x=>x.author)).toContain('Ann One');});
 it('a claim beside a question still claims',()=>{
  expect(q(beforeBo('claim lot 3, do you ship on Fridays?'))).toEqual(ANN);
 });
});

describe('lot lists',()=>{
 it.each([
  'claim lots 3 & 4, pay tonight',
  'claim #3 and #4',
  'claim 3 + 4 please',
  '3, 4 sold',
 ])('both lots: %s',(s)=>{const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each([
  'claim lot 3, 4 days to pay please',
  'claim 3, a 4 quart bowl is perfect for soup',
  'claim lot 3 for $4 shipping',
 ])('lot 3 alone: %s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(ANN);expect(q(r,4),s).toEqual([]);});
});

describe('arrival order and reclaim',()=>{
 it('paste order never beats the clock',()=>{
  expect(q(read(thread(['Cy Three','claim lot 3','6m'],['Bo Two','claim lot 3','8m'],['Ann One','claim lot 3','9m']))))
   .toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('a duplicate keeps the earliest arrival',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','7m'],['Bo Two','claim lot 3','8m'],['Ann One','claim lot 3','9m'])))).toEqual(ANN);
 });
 it('a release that arrived before the claim takes nothing back',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','8m'],['Bo Two','claim lot 3','7m'],['Ann One','pass lot 3','9m'])))).toEqual(ANN);
 });
 it('a backup who then claims counts from the claim time',()=>{
  expect(q(read(thread(['Ann One','backup spot here, lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One','claim lot 3','7m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('reclaim after a reasoned release goes behind the standing claim',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One','drop it with bills piling up, lot 3','7m'],['Ann One','claim lot 3 once more','6m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('the next winner is arrival, never the person named in a release',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Cy Three','claim lot 3','7m'],['Ann One','pass lot 3 along to Cy','6m']))))
   .toEqual([['Bo Two','claim'],['Cy Three','claim']]);
 });
});

describe('holdout variants the fix was not tuned on',()=>{
 it.each([
  'drop it with the holidays coming, lot 3',
  'cancel my order without income this month, lot 3',
  'drop it during a rough patch, lot 3',
  'cancel my order given the layoffs, lot 3',
  "drop it on my accountant's advice, lot 3",
 ])('release %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each([
  'drop it over the fence, lot 3',
  'drop it in a carton, lot 3',
  "drop it at my sister's house, lot 3",
 ])('delivery alone %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'second provided Bo backs out, lot 3',
  'put me in as second, lot 3',
  'glad to be second, lot 3',
  'backup thank you for the chance, lot 3',
 ])('queue %s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
 it('logistics handoff beside a claim',()=>{
  expect(q(beforeBo('claim lot 3, hand lot 3 to the carrier'))).toEqual(ANN);
 });
});
