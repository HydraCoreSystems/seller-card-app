/* Bundle 27 audit, second set: fresh variants of every shape plus talk guards that must stay talk. */
import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
const SELLER=['Dee Seller','Author','Lot 3: Blue Pyrex bowl $20','2h','Like','Reply','Dee Seller','Author','Lot 4: Brass candlestick pair $30','2h','Like','Reply'].join('\n');
const thread=(...b:[string,string,string][])=>[SELLER,...b.map(([n,t,a])=>[n,t,a,'Like','Reply'].join('\n'))].join('\n');
const read=(t:string):ClaimReport=>trackClaims(t,{sellerName:'Dee Seller'});
const q=(r:ClaimReport,n=3)=>r.lots.find(l=>l.lot===n)!.queue.map(x=>[x.author,x.kind]);
const afterAnn=(s:string)=>read(thread(['Ann One','claim lot 3','9m'],['Bo Two','claim lot 3','8m'],['Ann One',s,'7m']));
const behindBo=(s:string)=>read(thread(['Bo Two','claim lot 3','9m'],['Ann One',s,'8m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUED=[['Bo Two','claim'],['Ann One','backup']];
const ONLY=[['Bo Two','claim']];
describe('bundle 27 fresh: releases',()=>{
 it.each([
  'I won\'t be purchasing lot 3','I am not able to keep lot 3','we cannot afford lot 3 right now','I can no longer take my claim on lot 3','I\'m not going to be buying lot 3 anymore',
  'lot 3 is not going to work for me','this one doesn\'t suit me anymore, lot 3','I will be bowing out of lot 3','I\'m going to sit out lot 3','let me step back from lot 3','undo my bid on lot 3','please reverse my claim, lot 3',
  'give lot 3 to the next bidder','hand lot 3 to whoever is next','lot 3 goes to the next buyer','pass lot 3 on to someone else','transfer lot 3 to the next person in line',
  'I dropped lot 3','I removed my claim on lot 3','I cancelled lot 3 on this sale','I cancelled lot 3 on second thought',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 27 fresh: talk stays talk',()=>{
 it.each([
  'I cancelled lot 3 on Etsy','I cancelled lot 3 with another vendor','my Etsy seller cancelled lot 3','I returned lot 3 to another seller','I bailed on lot 3 at another sale','I dropped lot 3 on Whatnot yesterday','I backed out of lot 3 on Vinted','I released lot 3 on Facebook marketplace',
  'I will not be buying lot 4 on Whatnot','I can\'t keep up with lot 3 prices','sit this one out at the porch, lot 3','I need to step back from the counter, lot 3','I follow Bo on Instagram for lot 3','lot 3 can go to the post office','sell lot 3 to the FedEx driver please','move lot 3 to the back room please','ship lot 3 to someone in Ohio',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('bundle 27 fresh: queue',()=>{
 it.each([
  'put me behind Bo please, lot 3','pencil me in behind Bo for lot 3','I will happily follow Bo for lot 3','after Bo please, lot 3','I would like a spot in the queue please, lot 3','get me a place in line please, lot 3','I am following Bo for lot 3','just behind Bo for lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['put me behind the shelf for lot 3','I follow Bo home from work, lot 3','I will be behind schedule on lot 3','after lunch please, lot 3'])('talk %s',(s)=>{expect(q(behindBo(s)),s).toEqual(ONLY)});
});
