/*
 * Bundle 26 audit, December 12, 2026. Every blocking case from the independent probe plus fresh variants.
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
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUED=[['Bo Two','claim'],['Ann One','backup']];

describe('bundle 26 audit: spatial destination frames',()=>{
 it.each(['drop lot 3 on top of foam please','drop lot 3 on top of the newspaper please','remove lot 3 from on top of the crate','drop lot 3 on the side of the box please','drop lot 3 at the bottom of the tote please','drop lot 3 in the middle of the packing paper','drop lot 3 at the front of the shelf'])('alone talk %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each(['drop lot 3 in the middle of a move','drop lot 3 in light of the layoff','drop lot 3 on the heels of a layoff','drop lot 3 in the face of rising rent'])('circumstance %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('bundle 26 audit: genuine releases',()=>{
 it.each([
  'cross me off please, lot 3','cross my name off, lot 3','I will step aside, lot 3','offer lot 3 to the next person please','I cannot take this one after all, lot 3','I cannot buy this after all, lot 3','not for me after all, lot 3',
  'scratch me off, lot 3','strike my name out, lot 3','I will stand aside, lot 3','send lot 3 to the next person, sorry','I can not afford this one anymore, lot 3','I am not able to take it now, lot 3','this is not for me, lot 3','I won\'t be able to buy this after all, lot 3',
  'yield lot 3 to the next buyer','forward lot 3 to the next person in line','get me out of this, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each(['I cannot wait to take it home, lot 3','I can\'t take lot 3 home until Friday, claim lot 3','not for me to say, lot 3 ships Friday','keep me off the spam list, lot 3','send lot 3 to my sister in Ohio'])('talk %s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each(['claim lot 3, I cannot take lot 3 home until Friday','claim lot 3, I can\'t buy it Friday so I will pay Monday'])('beside claim %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
describe('bundle 26 audit: queue slot with clause material in front',()=>{
 it.each([
  'I will wait in line, lot 3','waiting in line, lot 3','joining the line, lot 3','the next spot please, lot 3','following Bo please, lot 3','right behind Bo, lot 3',
  'I will be right behind Bo, lot 3','I want the next spot, lot 3','just after Bo please, lot 3','I will stand in line, lot 3','get me in the queue, lot 3','I am joining the queue, lot 3',
 ])('%s',(s)=>{expect(q(behindBo(s)),s).toEqual(QUEUED)});
 it.each(['claim lot 3, waiting in line at the post office','claim lot 3, I will stand in line at the bank tomorrow','claim lot 3, the next spot on the shelf is empty','claim lot 3, right behind the house'])('talk %s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
