/*
 * Bundle 27 audit, December 12, 2026. Every blocking case from the independent probe plus fresh variants.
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
const afterAnn=(s:string)=>read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One',s,'7m']));
const behindBo=(s:string)=>read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUED=[['Bo Two','claim'],['Ann One','backup']];

describe('bundle 27 audit: negated acquisition',()=>{
 it.each([
  'I will not be buying lot 3 after all','I can\'t keep my claim on lot 3','sorry, I cannot go through with lot 3','this one will not work for me, lot 3',
  'I am not going to buy lot 3','I won\'t be taking lot 3 after all','I can no longer keep my spot on lot 3','I will not be able to follow through on lot 3','lot 3 does not work for me anymore','I\'m not buying lot 3 now',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 27 audit: self removal and plain releases',()=>{
 it.each([
  'bow out of lot 3, sorry','sit this one out, lot 3','undo my claim on lot 3 please','I need to step back from lot 3',
  'I will sit out lot 3','undo my spot, lot 3','I have to back away from lot 3','sit lot 3 out please','reverse my claim on lot 3','I am going to step down from lot 3','bow me out of lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 27 audit: transfer to the queue',()=>{
 it.each([
  'sell lot 3 to the next buyer please','move lot 3 to the next person please','lot 3 can go to the next buyer',
  'lot 3 may go to the next person','pass lot 3 along to the next buyer','release lot 3 to whoever is next','lot 3 should go to someone else','route lot 3 to the next bidder please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['sell lot 3 to the FedEx driver please','move lot 3 to the shipping department please','lot 3 can go to the post office','move lot 3 to the front desk please'])('carrier stays %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 27 audit: queue constituents',()=>{
 it.each([
  'put me behind Bo for lot 3','add my name behind Bo, lot 3','I follow Bo for lot 3','gladly behind Bo for lot 3','a spot in line please, lot 3',
  'place me behind Bo, lot 3','I will follow Bo on lot 3','happily after Bo for lot 3','a place in the queue please, lot 3','sign me up behind Bo, lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['put me behind the house for lot 3','I follow Bo on Instagram, lot 3'])('talk %s',(s)=>{expect(q(behindBo(s)),s).toEqual([['Bo Two','claim']])});
});
describe('bundle 27 audit: another sale names the lot',()=>{
 it.each([
  'I released lot 3 in another sale yesterday','I cancelled lot 3 with a different seller','I cancelled lot 3 on Poshmark','my Mercari seller cancelled lot 3','I backed out of lot 3 on Whatnot','I gave up lot 3 in another group',
  'I dropped lot 3 on Depop','I returned lot 3 with another seller','I cancelled lot 3 on Vinted','I backed out of lot 3 in their sale','I gave up lot 3 on Tiktok shop','I released lot 3 at a different auction','my other seller cancelled lot 3 on me',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each(['I cancel lot 3','I am backing out of lot 3','I gave up lot 3','release lot 3 please','I dropped lot 3, sorry'])('real release %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
