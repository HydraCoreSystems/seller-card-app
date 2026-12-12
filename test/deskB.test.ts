import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
// Auditor B fresh probe. Expectations written before first run, 2026-12-12.
// Seller Ruth, lots 6/7/8, buyers Mara/Jon/Pia. Core only; separated scope at end.
const SELLER=['Ruth Vane','Author','Lot 6: Walnut side table $45','2h','Like','Reply','Ruth Vane','Author','Lot 7: Brass reading lamp $30','2h','Like','Reply','Ruth Vane','Author','Lot 8: Linen curtain pair $25','2h','Like','Reply'].join('\n');
const thread=(...b:[string,string,string][])=>[SELLER,...b.map(([n,t,a])=>[n,t,a,'Like','Reply'].join('\n'))].join('\n');
const read=(t:string):ClaimReport=>trackClaims(t,{sellerName:'Ruth Vane'});
const q=(r:ClaimReport,n=6)=>r.lots.find(l=>l.lot===n)!.queue.map(x=>[x.author,x.kind]);
const M='claim lot 6 for our hallway'; const J='claim lot 6 for the spare room'; const P='claim lot 6 for my studio corner';
const beforeJon=(s:string)=>read(thread(['Mara Holt',s,'9m'],['Jon Beck',J,'8m']));
const afterMara=(s:string)=>read(thread(['Mara Holt',M,'9m'],['Jon Beck',J,'8m'],['Mara Holt',s,'7m']));
const queued=(s:string)=>read(thread(['Jon Beck',J,'9m'],['Mara Holt',s,'8m']));
const afterRelease=(s:string)=>read(thread(['Mara Holt',M,'12m'],['Jon Beck',J,'10m'],['Mara Holt','please cancel my claim on lot 6, thanks Ruth','8m'],['Mara Holt',s,'4m']));
const MARA=[['Mara Holt','claim'],['Jon Beck','claim']]; const JON=[['Jon Beck','claim']];
const QUEUE=[['Jon Beck','claim'],['Mara Holt','backup']]; const RE=[['Jon Beck','claim'],['Mara Holt','claim']];

describe('B1 payment and pickup beside a real claim',()=>{it.each([
 'claim lot 6, Zelle after supper tonight',
 'claim lot 6, money order goes out Monday',
 'claim lot 6, I settle up at pickup Saturday',
 'claim lot 6, next paycheck lands Thursday and I will pay then',
 'do not skip me, claim lot 6, card payment tonight',
 'claim lot 6, deposit now and the rest Friday',
 'claim lot 6, I never miss a payment deadline',
 'claim lot 6, invoice me whenever you are ready',
])('%s',s=>{expect(q(beforeJon(s)),s).toEqual(MARA)})});

describe('B2 logistics and recipients beside a claim',()=>{it.each([
 'claim lot 6, hand lot 6 to the courier on Tuesday',
 'claim lot 6, send lot 6 to the upholstery shop',
 'claim lot 6, leave lot 6 with the front desk clerk',
 'claim lot 6, put lot 6 in the heated storage unit',
 'claim lot 6, take lot 6 to the freight office please',
 'claim lot 6, drop lot 6 at the loading dock',
 'claim lot 6, pass lot 6 to the delivery crew',
 'claim lot 6, keep lot 6 behind the counter until noon',
])('%s',s=>{expect(q(beforeJon(s)),s).toEqual(MARA)})});

describe('B3 packing talk alone keeps winner',()=>{it.each([
 'wrap lot 6 in the moving blanket please',
 'stand lot 6 beside the cellar stairs',
 'tuck lot 6 under the workbench for now',
 'wheel lot 6 into the back room please',
 'lot 6 goes on the truck Thursday',
 'set lot 6 near the garage door',
 'cover lot 6 with the dust sheet',
 'move lot 6 downstairs when you can',
])('%s',s=>{expect(q(afterMara(s)),s).toEqual(MARA)})});

describe('B4 other venue talk keeps winner',()=>{it.each([
 'on RehomeBay I cancelled lot 6 this morning',
 'in a different auction I released lot 6 yesterday',
 'another seller took me off lot 6',
 'I cancelled my lot 6 claim through YardList',
 'at the estate sale I passed on lot 6',
 'the other group removed my claim on lot 6',
 'with a different seller I let lot 6 go',
 'in YardList I released lot 6 earlier',
])('%s',s=>{expect(q(afterMara(s)),s).toEqual(MARA)})});

describe('B5 other venue claim and backup claim nothing here',()=>{it.each([
 'I am backup for lot 6 in another group',
 'my claim on lot 6 is over on YardList',
 'I claimed lot 6 with a different seller',
 'another seller has me as backup on lot 6',
 'on RehomeBay I am second for lot 6',
 'in another auction I claimed lot 6',
])('%s',s=>{expect(q(queued(s)),s).toEqual(JON)})});

describe('B6 genuine releases plain and with reasons',()=>{it.each([
 'cancel my claim on lot 6 please',
 'release lot 6, the car repair ate my budget',
 'I need to back out of lot 6, sorry Ruth',
 'take my name off lot 6 please, thank you so much',
 'withdraw my claim on lot 6, we are moving house',
 'let lot 6 go, my hours got cut this week',
 'pass on lot 6 after all, apologies',
 'remove me from lot 6 please Ruth',
 'I changed my mind on lot 6',
 'scratch my claim on lot 6 please',
 'drop my claim on lot 6, the furnace bill came',
 'I will not be taking lot 6',
 'lot 6 will not work for me now',
 'I do not want lot 6 anymore',
 'clear my name from lot 6 please',
 'undo my claim on lot 6 please',
])('%s',s=>{expect(q(afterMara(s)),s).toEqual(JON)})});

describe('B7 transfer to queue releases',()=>{it.each([
 'give lot 6 to the next person please',
 'let the next buyer have lot 6',
 'offer lot 6 to whoever is behind me',
 'lot 6 can go to the person after me',
 'sell lot 6 to the next in line',
 'pass my spot on lot 6 to Jon',
])('%s',s=>{expect(q(afterMara(s)),s).toEqual(JON)})});

describe('B8 queue forms',()=>{it.each([
 'backup on lot 6 please',
 'second in line for lot 6 please',
 'put me next for lot 6',
 'I would like to be backup on lot 6',
 'next in line please, lot 6',
 'add me as alternate for lot 6',
 'my name in line for lot 6 please',
 'backup thank you so very much, lot 6',
 'waiting list for lot 6 please',
])('%s',s=>{expect(q(queued(s)),s).toEqual(QUEUE)})});

describe('B9 questions claim nothing',()=>{it.each([
 'is lot 6 still available',
 'what are the measurements of lot 6',
 'does lot 6 wobble at all',
 'how tall is lot 6 please',
 'can lot 6 fit in a hatchback',
 'is the finish original on lot 6',
])('%s',s=>{expect(q(queued(s)),s).toEqual(JON)})});

describe('B10 negation keeps winner',()=>{it.each([
 'do not cancel my claim on lot 6',
 'never mind the question, my claim on lot 6 stands',
 'I am not backing out of lot 6',
 'please do not release lot 6, I still want it',
])('%s',s=>{expect(q(afterMara(s)),s).toEqual(MARA)})});

describe('B11 reclaim after release counts from reclaim time',()=>{it.each([
 'claim lot 6 again please',
 'back in for lot 6 please',
 'I want lot 6 after all please',
 'reclaiming lot 6 please Ruth',
 'claim lot 6 once more, sorry for the flip',
])('%s',s=>{expect(q(afterRelease(s)),s).toEqual(RE)})});

describe('B12 release then backup',()=>{it.each([
 'backup on lot 6 instead please',
 'put me behind Jon now, lot 6',
 'second in line instead, lot 6',
 'I will wait in line instead, lot 6',
])('%s',s=>{expect(q(afterRelease(s)),s).toEqual(QUEUE)})});

describe('B13 lot lists and counted nouns',()=>{
 it('list 6 and 7',()=>{const r=read(thread(['Mara Holt','claim lots 6 and 7 please','9m']));expect(q(r,6)).toEqual([['Mara Holt','claim']]);expect(q(r,7)).toEqual([['Mara Holt','claim']])});
 it('list 6 7 8 commas',()=>{const r=read(thread(['Mara Holt','claim lot 6, 7 and 8 please','9m']));expect(q(r,8)).toEqual([['Mara Holt','claim']])});
 it('measurement not lot',()=>{const r=read(thread(['Mara Holt','claim lot 6, it is 7 inches too wide for the nook but I love it','9m']));expect(q(r,6)).toEqual([['Mara Holt','claim']]);expect(q(r,7)).toEqual([])});
 it('count not lot',()=>{const r=read(thread(['Mara Holt','claim lot 6, I already own 8 chairs like it','9m']));expect(q(r,8)).toEqual([])});
 it('price not lot',()=>{const r=read(thread(['Mara Holt','claim lot 6 for 45 dollars please','9m']));expect(q(r,6)).toEqual([['Mara Holt','claim']])});
 it('plus list',()=>{const r=read(thread(['Mara Holt','claim lot 6 plus lot 8 please','9m']));expect(q(r,8)).toEqual([['Mara Holt','claim']])});
});

describe('B14 arrival order strict clock',()=>{
 it('shuffled paste earliest wins',()=>{const r=read(thread(['Pia Ruiz',P,'5m'],['Mara Holt',M,'12m'],['Jon Beck',J,'8m']));expect(q(r)).toEqual([['Mara Holt','claim'],['Jon Beck','claim'],['Pia Ruiz','claim']])});
 it('hours beat minutes',()=>{const r=read(thread(['Jon Beck',J,'30m'],['Mara Holt',M,'1h']));expect(q(r)).toEqual(MARA)});
 it('duplicate claim keeps first spot once',()=>{const r=read(thread(['Mara Holt',M,'12m'],['Jon Beck',J,'10m'],['Mara Holt','claim lot 6 again just in case','4m']));expect(q(r)).toEqual(MARA)});
 it('release promotes next by clock not judgment',()=>{const r=read(thread(['Mara Holt',M,'12m'],['Pia Ruiz',P,'6m'],['Jon Beck',J,'10m'],['Mara Holt','cancel my claim on lot 6 please','4m']));expect(q(r)).toEqual([['Jon Beck','claim'],['Pia Ruiz','claim']])});
 it('same comment reversal',()=>{expect(q(beforeJon('claim lot 6, on second thought cancel that'))).toEqual(JON)});
 it('seller comment claims nothing',()=>{const r=read(thread(['Jon Beck',J,'9m'],['Ruth Vane','claim lot 6 is spoken for everyone','8m']));expect(q(r)).toEqual(JON)});
});

describe.skipIf(!process.env.PROBE_SCOPE)('SEPARATED scope ambiguous',()=>{it.each([
 'maybe lot 6 if my sister says yes',
 'lot 6 is tempting, thinking it over',
])('%s',s=>{expect(q(queued(s)),s).toEqual(JON)})});

it.skipIf(!process.env.PROBE_SCOPE).each([
 'reserve spot for lot 6 please',
 'if Jon passes I want lot 6',
 'can I be second for lot 6 please',
])('%s',s=>expect(q(queued(s)),s).toEqual(QUEUE));
