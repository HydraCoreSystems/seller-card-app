/* Bundle 28 audit, December 12, 2026: every blocking case from the independent probe plus fresh variants. */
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
const afterRelease=(s:string)=>read(thread(['Ann One','claim lot 3','12m'],['Bo Two','claim lot 3','10m'],['Ann One','cancel lot 3','8m'],['Ann One',s,'4m']));
const CLAIMED=[['Bo Two','claim'],['Ann One','claim']];
const t=(name:string,cases:string[],run:(s:string)=>ClaimReport,want:string[][])=>describe(name,()=>{it.each(cases)('%s',(s)=>{expect(q(run(s)),s).toEqual(want)});});
t('bundle 28: venue gate, release talk about another sale',[
 'on Etsy I cancelled lot 3 yesterday','in another sale I released lot 3 earlier','I released lot 3 through BidBarn today','I let lot 3 go in a different sale','the other group removed me from lot 3',
 'over on Whatnot I dropped lot 3','in a separate sale I gave up lot 3','I withdrew lot 3 via ShopNest','at another auction I let lot 3 go','their group removed me from lot 3 yesterday',
],afterAnn,ANN);
t('bundle 28: negated acquisition in fresh frames',[
 'I can\'t hold onto my claim on lot 3','lot 3 simply will not suit me now','this one is not right for me, lot 3','I do not need lot 3 any longer','lot 3 is no longer for me, sorry',
 'I really cannot keep lot 3','lot 3 just does not work for me anymore','this one is not a good fit for me now, lot 3','I don\'t want lot 3 anymore','I can\'t hang on to lot 3',
],afterAnn,BO);
t('bundle 28: self removal',['clear my claim from lot 3 please','take my name down for lot 3','erase my claim on lot 3','take my name off for lot 3 please'],afterAnn,BO);
t('bundle 28: transfer to the queue',[
 'offer lot 3 to the person behind me','let the person behind me have lot 3','sell it to whoever is next, lot 3','lot 3 belongs to the next buyer now',
 'give lot 3 to the buyer after me','let the buyer behind me have it, lot 3','hand lot 3 to the next bidder today','move it to the next person please, lot 3',
],afterAnn,BO);
t('bundle 28: carriers stay a parcel',['offer lot 3 to the driver behind me','sell lot 3 to the delivery person now','move it to the post office, lot 3'],afterAnn,ANN);
t('bundle 28: queue constituents',[
 'my name in line please, lot 3','put me behind Bo now, lot 3','I will wait in line instead, lot 3','a spot behind Bo instead, lot 3','my name on the list behind Bo, lot 3','a place behind Bo then, lot 3',
],behindBo,QUEUED);
t('bundle 28: venue gate, claim and backup talk about another sale',[
 'I am backup for lot 3 in another group','another seller has me as backup on lot 3','I claimed lot 3 with a different seller','my claim on lot 3 is over on ShopNest',
 'I claimed lot 3 on Poshmark','second in line for lot 3 in the other group','dibs on lot 3 in another sale','I am backup on lot 3 through BidBarn',
],behindBo,ONLY);
t('bundle 28: reclaim in fresh words',['back in for lot 3 please','I want lot 3 after all please','reclaiming lot 3 please everyone','I am back in on lot 3','I would like lot 3 again please'],afterRelease,CLAIMED);
t('bundle 28: release then backup, closers',['put me behind Bo now, lot 3','I will wait in line instead, lot 3','a spot behind Bo instead, lot 3','behind Bo then please, lot 3'],afterRelease,[['Bo Two','claim'],['Ann One','backup']]);
t('bundle 28: real claims and talk that must not change',[
 'claim lot 3 on Facebook please','I claim lot 3 via Venmo','claim lot 3 on Friday','claim lot 3 through Messenger please','claim lot 3 on payday','I claim lot 3 in the other box',
],behindBo,CLAIMED);
t('bundle 28: genuine claims survive the gate and the new claim slot',[
 'claim lot 3 on Sunday','I claim lot 3 on this post','mine, lot 3, pay on pickup','claim lot 3 over on Facebook please','I want lot 3 please','I would like lot 3','I need lot 3 please','claim lot 3 and pay with PayPal','take lot 3 please',
],behindBo,CLAIMED);
t('bundle 28: talk about lots that is not a claim',[
 'I want lot 3 shipped to my sister','I need lot 3 to arrive before Friday','if you want lot 3 I can ship','you can take lot 3 if he drops it','I do not want lot 3 shipped on Monday',
],behindBo,ONLY);
