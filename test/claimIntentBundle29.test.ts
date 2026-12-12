/* Bundle 29 audit, December 12, 2026: every blocking case from the independent probe plus fresh variants. */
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
const ONLY=[['Bo Two','claim']];
const t=(name:string,cases:string[],run:(s:string)=>ClaimReport,want:string[][])=>describe(name,()=>{it.each(cases)('%s',(s)=>{expect(q(run(s)),s).toEqual(want)});});
const CLAIMED=[['Bo Two','claim'],['Ann One','claim']];
t('bundle 29: venue slot behind in and at, release',[
 'in TradeNook I released lot 3 yesterday','at SwapHaven I cancelled lot 3 this week','I released lot 3 at KilnMarket earlier','I withdrew from lot 3 at KilnMarket',
 'in BidBarn I dropped lot 3','I gave up lot 3 in ShopNest','at CraftHaven I backed out of lot 3','I cancelled lot 3 in SwapHaven last night',
],afterAnn,ANN);
t('bundle 29: venue slot behind in and at, claim and backup',[
 'at TradeNook I am backup for lot 3','I claimed lot 3 at TradeNook','I claimed lot 3 in SwapHaven','in KilnMarket I claimed lot 3','backup on lot 3 at BidBarn',
],behindBo,CLAIMED.slice(0,1).concat([]));
t('bundle 29: in and at that are not a venue',[
 'claim lot 3 in advance','claim lot 3 at pickup','claim lot 3 in full','claim lot 3 at noon',
],afterAnn,ANN);
t('bundle 29: a release in a plain place word is still a release',['I release lot 3 at checkout please','release lot 3 in general','I release lot 3 in advance'],afterAnn,BO);
t('bundle 29: shared closer slot',['I cannot keep lot 3 this time','I cannot take lot 3 this round','I can no longer buy lot 3 for now','I will not be buying lot 3 today, sorry','I cannot keep lot 3 this once'],afterAnn,BO);
t('bundle 29: removal verb, particle and owned object',[
 'wipe my claim on lot 3 please','cross out my claim on lot 3','clear me from lot 3 please','strike out my name on lot 3','scratch out my claim, lot 3','take me off of lot 3','wipe me from lot 3','erase me from lot 3','bump me off lot 3 please',
],afterAnn,BO);
t('bundle 29: queue recipient read once',[
 'let whoever is waiting have lot 3','the person behind me can have lot 3','whoever is waiting can have lot 3','next person can have lot 3 now','whoever is next can have it, lot 3','the buyer after me can have lot 3','let the next person have lot 3','anyone else can have lot 3','the person behind me may have lot 3 today','let someone else have it, lot 3',
],afterAnn,BO);
t('bundle 29: recipient that is a carrier stays a parcel',['the driver behind me can have lot 3 tomorrow','let the mailman have lot 3 on the porch'],afterAnn,ANN);
describe('bundle 29: question visibility',()=>{
 it.each(['lot 3 still up for grabs','is lot 3 still available','lot 3 still open','lot 3 yet available'])('%s',(s)=>{const r=read(thread(['Ann One',s,'9m'],['Bo Two','claim lot 3','8m']));expect(q(r),s).toEqual(ONLY);expect(JSON.stringify(r.lots.find(l=>l.lot===3)),s).toContain('Ann One');});
});
