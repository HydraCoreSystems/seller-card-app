/* Bundle 30 audit, December 12, 2026: every blocking case from the independent probe plus fresh variants. */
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
const t=(name:string,cases:string[],run:(s:string)=>ClaimReport,want:string[][])=>describe(name,()=>{it.each(cases)('%s',(s)=>{expect(q(run(s)),s).toEqual(want)});});
const afterRelease=(s:string)=>read(thread(['Ann One','claim lot 3','12m'],['Bo Two','claim lot 3','10m'],['Ann One','cancel lot 3','8m'],['Ann One',s,'4m']));
const BACKUP=[['Bo Two','claim'],['Ann One','backup']];
const alone=(s:string)=>read(thread(['Ann One',s,'9m']));
t('bundle 30: venue slot behind with, release',[
 'with WillowWares I cancelled lot 3 yesterday','I cancelled lot 3 with WillowWares','with BriarBasket I released my claim on lot 3','I cancelled my claim on lot 3 with CedarCrate','with PetalPorch I let lot 3 go','I let lot 3 go with PetalPorch',
 'I dropped lot 3 with HarborHutch','with JunoJumble I gave up lot 3',
],afterAnn,ANN);
t('bundle 30: venue slot behind with, claim and backup',[
 'with WillowWares I claimed lot 3','I claimed lot 3 with JunoJumble','with HarborHutch I am backup for lot 3','I am backup for lot 3 with BriarBasket','with CedarCrate I am next for lot 3','I am second for lot 3 with PetalPorch',
],behindBo,[['Bo Two','claim']]);
t('bundle 30: with that is not a venue',['cancel lot 3 with regret please','I release lot 3 with sadness','release lot 3 with my apologies','I cancel lot 3 with thanks'],afterAnn,BO);
t('bundle 30: closer names this sale',['I cannot keep lot 3 this sale','I cannot take lot 3 this sale, sorry','I will not be buying lot 3 this auction','I can no longer afford lot 3 this round','I cannot keep lot 3 this weekend'],afterAnn,BO);
t('bundle 30: recipient behind or after me',['let whoever is after me have lot 3','whoever is after me can have lot 3','whoever is behind me can have lot 3','anyone behind me can have lot 3','let anyone behind me have it, lot 3','let somebody after me have lot 3'],afterAnn,BO);
t('bundle 30: release then backup in one comment',[
 'cancel my claim on lot 3 but backup please','release lot 3, just backup instead','drop my claim on lot 3, backup only please','cancel lot 3 for me, I will be backup','let Bo have lot 3, put me backup',
 'release lot 3 and put me as backup','take my claim off lot 3 but keep me as backup','cancel lot 3 but I will wait in line','withdraw my claim on lot 3, put me second',
],afterAnn,[['Bo Two','claim'],['Ann One','backup']]);
t('bundle 30: release then backup keeps the first arrival',['cancel my claim on lot 3 but backup please'],(s)=>read(thread(['Bo Two','claim lot 3','9m'],['Ann One','claim lot 3','8m'],['Ann One',s,'7m'])),BACKUP);
t('bundle 30: backup then claim and claim then release stay as said',['backup please, actually claim lot 3'],afterRelease,[['Bo Two','claim'],['Ann One','claim']]);
t('bundle 30: release then backup in a later comment',['just in line now, lot 3','only in line, lot 3','actually in line please, lot 3'],afterRelease,BACKUP);
describe('bundle 30: lot lists given to the speaker',()=>{
 it.each(['take 3 plus 4 please Dee','lots 3 and 4 for me please','take 3 and 4'])('%s',(s)=>{const r=alone(s);expect(q(r,3),s).toEqual([['Ann One','claim']]);expect(q(r,4),s).toEqual([['Ann One','claim']]);});
 it.each(['take 3 days to pay lot 3','take 3 hours to decide on lot 3 please'])('%s',(s)=>{const r=alone(s);expect(q(r,4),s).toEqual([]);});
});
