/*
 * Fresh adversarial probe, December 11, 2026 about 7:35 PM EST. New phrasings
 * checked for exact reuse against every existing tree test file (setup lines
 * excluded). Ambiguous and conditional claim behaviour excluded.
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

describe('governing claim beside payment logistics handling and delivery talk',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the evening shift delivery driver',
  'claim lot 3, pass lot 3 to the night shift warehouse packer',
  'claim lot 3, give lot 3 to the long haul truck driver',
  'claim lot 3, hand lot 3 to the parcel delivery team member',
  'sold lot 3, drop it inside a foam lined shipping carton',
  'mine lot 3, remove it from the display stand after the sale ends',
  'claim lot 3, cancel my subscription renewal tonight',
  'claim lot 3, withdraw a deposit from the credit union',
  'claim lot 3, I am out of bubble wrap at home',
  'claim lot 3, pass the packing tape over here',
  'claim lot 3, never mind the gift wrap',
  'claim lot 3, drop it off at the freight terminal',
  'claim lot 3, second cardboard layer would help',
  'claim lot 3, next delivery run is fine',
  'claim lot 3, payment via the banking app after supper',
  'claim lot 3, I can settle the invoice when wages post',
  'claim lot 3, backup mailer in the closet if needed',
  'claim lot 3, send the checkout link whenever ready',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'drop it beneath the covered porch, lot 3',
  'drop it atop the packing bench, lot 3',
  'drop it between the foam pads, lot 3',
  'drop it against the garage wall, lot 3',
  'remove it from within the display case, lot 3',
  'drop it below the work table, lot 3',
 ])('explicit delivery alone: %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('genuine releases with novel courtesy circumstance and reason tails',()=>{
 it.each([
  'backing out regretfully, lot 3',
  'backing out sadly today, lot 3',
  'never mind unfortunately, lot 3',
  'pass regretfully, lot 3',
  'I am out sadly, lot 3',
  'backing out after a layoff, lot 3',
  'backing out for family reasons, lot 3',
  'never mind for personal reasons, lot 3',
  'pass for financial reasons, lot 3',
  'backing out to pay the mortgage, lot 3',
  'never mind to cover rent, lot 3',
  'pass to keep the lights on, lot 3',
  'drop it following a layoff, lot 3',
  'cancel my order ahead of a big move, lot 3',
  'drop it in light of the layoffs, lot 3',
  'cancel my order thank you from the bottom of my heart, lot 3',
  'drop it sorry to do this, lot 3',
  'cancel my order much appreciated, lot 3',
  'backing out thank you from the bottom of my heart, lot 3',
  'never mind sorry for the change, lot 3',
  'drop it with my sincere apologies, lot 3',
  'cancel my order I appreciate you so very much, lot 3',
  'I am out for family reasons, lot 3',
  'backing out in light of a layoff, lot 3',
  'pass after thinking about rent, lot 3',
  'cancel my order thanks a million times, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('queue backup second and next with novel conditions courtesies and predicative forms',()=>{
 it.each([
  'next buyer here on lot 3 today please',
  'next person here on lot 3 today please',
  'next up here on lot 3 today please',
  'next spot in the queue on lot 3 please',
  'next place in line on lot 3 please',
  'make me the second buyer, lot 3',
  'make me the second, lot 3',
  'second thank you from the bottom of my heart, lot 3',
  'backup greatly appreciated on lot 3 today',
  'backup with my sincere thanks, lot 3',
  'next thank you from the bottom of my heart, lot 3',
  'backup thank you a million times, lot 3',
  'I will happily be second, lot 3',
  'slot me second behind Bo, lot 3',
  'add me second in line, lot 3',
  'second after whoever got it, lot 3',
  'next after whoever got it, lot 3',
  'backup when it becomes free again, lot 3',
  'next when it becomes free, lot 3',
  'second in the event that the winner cancels, lot 3',
  'backup provided that Bo cancels, lot 3',
  'second spot in the queue, lot 3',
  'put me as the second buyer, lot 3',
  'backup name on the list, lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});

describe('questions',()=>{
 it.each([
  'who got lot 3 in the end',
  'when does lot 3 leave your house',
  'are there cracks anywhere on lot 3',
  'does lot 3 come with its lid',
  'how much does lot 3 weigh',
  'was lot 3 claimed before supper',
  'could lot 3 ride along with my other parcel?',
  'any left besides lot 3',
 ])('%s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(BO);expect(lot(r).others.map(x=>x.author)).toContain('Ann One');});
 it('a claim beside a weight question still claims',()=>{
  expect(q(beforeBo('claim lot 3 at supper, how much does the parcel weigh?'))).toEqual(ANN);
 });
});

describe('lot lists',()=>{
 it.each([
  'claim lots 3 & 4 after supper',
  'claim #3 & #4 please',
  'claim 3 plus 4 please',
  '3 & 4 mine please',
 ])('both lots: %s',(s)=>{const r=read(thread(['Ann One',s,'9m']));expect(q(r),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each([
  'claim lot 3, 4 pounds is fine',
  'claim lot 3, 4 ounces of padding please',
  'claim lot 3, 4 miles is an easy drive',
  'claim lot 3, 4 photos sold me on it',
  'claim lot 3, 4 people were watching',
  'claim 3, 4 day shipping is fine',
 ])('lot 3 alone: %s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(ANN);expect(q(r,4),s).toEqual([]);});
});

describe('arrival order only',()=>{
 it('older claim wins in a shuffled paste with delivery talk',()=>{
  expect(q(read(thread(['Cy Three','sold lot 3 at dusk','4m'],['Ann One','claim lot 3, hand lot 3 to the evening shift delivery driver','12m'],['Bo Two','mine lot 3 at noon','6m']))))
   .toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('same shown minute falls to paste place, never a tie or a judgment',()=>{
  expect(q(read(thread(['Cy Three','mine lot 3 in this minute','8m'],['Ann One','sold lot 3 in this minute','8m']))))
   .toEqual([['Cy Three','claim'],['Ann One','claim']]);
 });
 it('reclaim after backing out regretfully goes behind standing claims',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Ann One','backing out regretfully, lot 3','8m'],['Ann One','claim lot 3 anew tonight','7m']))))
   .toEqual([['Bo Two','claim'],['Ann One','claim']]);
 });
 it('queue arrivals keep clock order',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3','10m'],['Cy Three','next buyer here on lot 3 today please','7m'],['Ann One','make me the second buyer, lot 3','9m']))))
   .toEqual([['Bo Two','claim'],['Ann One','backup'],['Cy Three','backup']]);
 });
 it('a named handoff recipient never jumps earlier claims',()=>{
  expect(q(read(thread(['Ann One','claim lot 3','10m'],['Bo Two','claim lot 3','9m'],['Cy Three','claim lot 3','8m'],['Ann One','give lot 3 to Cy sadly','7m']))))
   .toEqual([['Bo Two','claim'],['Cy Three','claim']]);
 });
 it('a later duplicate with payment talk never moves the earliest claim',()=>{
  expect(q(read(thread(['Bo Two','claim lot 3 before lunch','8m'],['Ann One','claim lot 3, payment via the banking app after supper','4m'],['Ann One','mine lot 3 at breakfast','11m'])))).toEqual(ANN);
 });
});

describe('holdout 1935',()=>{
 it.each(['claim lot 3, hand lot 3 to the early morning route courier','claim lot 3, I am out with friends tonight'])('claim %s',(s)=>{expect(q(beforeBo(s))).toEqual(ANN)});
 it.each(['drop it above the packing table, lot 3','drop it upon the counter, lot 3'])('delivery %s',(s)=>{expect(q(afterAnn(s))).toEqual(ANN)});
 it.each(['backing out reluctantly, lot 3','never mind after a job loss, lot 3','pass for health reasons, lot 3','backing out to cover the mortgage, lot 3','I am out after a layoff, lot 3','drop it between jobs, lot 3'])('release %s',(s)=>{expect(q(afterAnn(s))).toEqual(BO)});
 it.each(['next claimant here on lot 3 today please','make me the second person, lot 3','backup deeply appreciated on lot 3 today','second thanks from the bottom of my heart, lot 3'])('queue %s',(s)=>{expect(q(queued(s))).toEqual(QUEUE)});
 it('units and plus',()=>{const r=beforeBo('claim lot 3, 4 yards of wrap is plenty');expect(q(r)).toEqual(ANN);expect(q(r,4)).toEqual([]);
  const r2=read(thread(['Ann One','sold 3 plus 4 please','9m']));expect(q(r2)).toEqual([['Ann One','claim']]);expect(q(r2,4)).toEqual([['Ann One','claim']]);});
});
