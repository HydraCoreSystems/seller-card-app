// Auditor A fresh adversarial probe, Freebuff Apple Skrybix v3, December 12 2026.
// Expectations written before running. Core describes are plain ordinary seller talk.
// SEPARATED describe holds polite/conditional scope cases, never counted as core Grade 1.
import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
const SELLER=['Mara Voss','Author','Lot 3: Walnut table radio $40','2h','Like','Reply','Mara Voss','Author','Lot 4: Cast iron skillet $18','2h','Like','Reply','Mara Voss','Author','Lot 5: Quilted denim jacket $32','2h','Like','Reply'].join('\n');
const thread=(...b:[string,string,string][])=>[SELLER,...b.map(([n,t,a])=>[n,t,a,'Like','Reply'].join('\n'))].join('\n');
const read=(t:string):ClaimReport=>trackClaims(t,{sellerName:'Mara Voss'});
const lot=(r:ClaimReport,n=3)=>r.lots.find(l=>l.lot===n)!;
const q=(r:ClaimReport,n=3)=>lot(r,n).queue.map(x=>[x.author,x.kind]);
const ANN_CLAIM='claim lot 3 for my father in law';
const BO_CLAIM='claim lot 3 for the workshop bench';
const CY_CLAIM='claim lot 3 for our cabin porch';
const ANN_AGAIN='claim lot 3 once more for dad';
const ANN_RELEASE='please take me off lot 3, thanks Mara';
const ANN_NEXT='backup on lot 3 if anyone drops';
const CY_NEXT='backup for lot 3 behind the others';
const beforeBo=(s:string)=>read(thread(['Ann One',s,'9m'],['Bo Two',BO_CLAIM,'8m']));
const afterAnn=(s:string)=>read(thread(['Ann One',ANN_CLAIM,'9m'],['Bo Two',BO_CLAIM,'8m'],['Ann One',s,'7m']));
const queued=(s:string)=>read(thread(['Bo Two',BO_CLAIM,'9m'],['Ann One',s,'8m']));
const afterRelease=(s:string)=>read(thread(['Ann One',ANN_CLAIM,'12m'],['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_RELEASE,'8m'],['Ann One',s,'4m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUE=[['Bo Two','claim'],['Ann One','backup']];

describe('FRESH payment words inside a real claim',()=>{
 it.each([
  'claim lot 3, my second bank card can cover it',
  'claim lot 3, I will cancel the money order and pay cash',
  'claim lot 3, please remove the delivery fee, I drive over',
  'claim lot 3, I can transfer the funds after supper',
  'claim lot 3, next Friday is payday for me',
  'claim lot 3, I will drop the envelope at your door',
  'claim lot 3, withdraw the bills from savings tonight',
  'claim lot 3, my backup wallet has the cash',
  'claim lot 3, I will pass the payment over at pickup',
  'sold lot 3, release the invoice when ready',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('FRESH carrier and staff recipients beside a claim',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the parcel driver',
  'claim lot 3, give lot 3 to the lady at receiving',
  'claim lot 3, pass lot 3 to your warehouse crew',
  'claim lot 3, leave lot 3 with the night clerk',
  'claim lot 3, drop lot 3 with the depot staff',
  'claim lot 3, hand lot 3 to the route courier',
  'claim lot 3, give lot 3 to the counter clerk',
  'claim lot 3, pass lot 3 to the loading dock team',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('FRESH packing and spatial talk naming the lot',()=>{
 it.each([
  'drop lot 3 onto a folded quilt please',
  'remove lot 3 from the high shelf please',
  'drop lot 3 inside a wooden crate please',
  'put lot 3 under the work table please',
  'remove lot 3 from behind the register please',
  'drop lot 3 between the foam pads please',
  'set lot 3 beside the tape gun please',
  'take lot 3 off the display stand please',
  'drop lot 3 in a sturdy carton please',
  'move lot 3 to the pickup shelf please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('FRESH external venue release talk never releases here',()=>{
 it.each([
  'I cancelled lot 3 in ThriftLoop this morning',
  'I dropped lot 3 at BidCorner yesterday',
  'in ThriftLoop I released lot 3 earlier',
  'at BidCorner I cancelled lot 3 today',
  'I gave up lot 3 in the vintage auction',
  'another seller removed me from lot 3',
  'I passed on lot 3 in a collectors group',
  'I withdrew from lot 3 at the estate sale',
  'on Mercari I let lot 3 go',
  'I scratched lot 3 in SaleNest this week',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('FRESH external venue claim and backup talk claims nothing here',()=>{
 it.each([
  'I claimed lot 3 in ThriftLoop already',
  'I won lot 3 at BidCorner last night',
  'in SaleNest I claimed lot 3 yesterday',
  'at the estate auction I bought lot 3',
  'I am backup on lot 3 in another group',
  'backup for lot 3 in ThriftLoop, not here',
  'another seller sold me lot 3 on Tuesday',
  'I got lot 3 in the vintage auction',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(BO)});
});

describe('FRESH negated acquisition releases',()=>{
 it.each([
  'I am not taking lot 3 after all',
  'lot 3 will not work for us now',
  'I cannot use lot 3 anymore, sorry',
  'this radio is not for me, lot 3',
  'I do not want lot 3 now, thank you',
  'we will not be buying lot 3',
  'lot 3 no longer fits our plans',
  'I can no longer take lot 3',
  'not buying lot 3, sorry Mara',
  'lot 3 is not right for our house',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('FRESH self removal releases',()=>{
 it.each([
  'scratch my name off lot 3 Mara',
  'cross me off lot 3 please Mara',
  'erase me from lot 3 please Mara',
  'pull my name from lot 3 please',
  'strike my claim on lot 3 please',
  'take down my claim for lot 3',
  'clear me off lot 3 please',
  'remove my name from lot 3 please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('FRESH transfer to the queue releases',()=>{
 it.each([
  'let the next buyer have lot 3',
  'whoever is next can take lot 3',
  'give lot 3 to the buyer waiting',
  'the lady after me can have lot 3',
  'pass lot 3 to the next in line',
  'lot 3 can go to the person waiting',
  'hand lot 3 to the next buyer please',
  'whoever queued behind me gets lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('FRESH queue forms',()=>{
 it.each([
  'second in line for lot 3 please',
  'slot me second on lot 3',
  'I can wait behind Bo on lot 3',
  'next up for lot 3 please Mara',
  'waitlist me for lot 3 please',
  'backup buyer for lot 3 here',
  'in line behind the winner for lot 3',
  'runner up on lot 3 please',
  'queue me for lot 3 please',
  'second spot on lot 3 please',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});

describe('FRESH plain talk claims nobody',()=>{
 it.each([
  'my backup radio died, lot 3 is handsome',
  'we cancelled our trip, lot 3 looks lovely',
  'the next street over, lot 3 is pretty',
  'waiting for supper, lot 3 is charming',
  'second cup of coffee, lot 3 is sweet',
  'I released the parking brake, lot 3 is neat',
  'following the weather, lot 3 is grand',
  'our line at the bakery, lot 3 is cute',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(BO)});
});

describe('FRESH reclaim after release counts from the reclaim',()=>{
 it.each([
  'claim lot 3 again, changed my mind',
  'I will take lot 3 after all',
  'back in for lot 3 please Mara',
  'sold lot 3 to me again please',
  'claiming lot 3 once more tonight',
  'I do want lot 3 again Mara',
 ])('%s',(s)=>{expect(q(afterRelease(s)),s).toEqual([['Bo Two','claim'],['Ann One','claim']])});
});

describe('FRESH release then backup in one comment',()=>{
 it.each([
  'cancel my claim on lot 3 but keep me as backup',
  'take me off lot 3, backup is fine',
  'I pass on lot 3, put me second please',
  'release lot 3, I will wait in line',
  'not taking lot 3, backup spot please',
  'drop my claim on lot 3 and queue me',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(QUEUE)});
});

describe('FRESH lot lists and numbers that are not lots',()=>{
 it.each([
  'claim lots 3 and 4 for the cabin',
  'claim 3 plus 4 tonight Mara',
  'taking lot 3 and lot 4 please',
  'claim 3, 4, 5 for pickup',
  'lots 3 and 4 sold to me',
  'claim lot 3 with lot 4',
 ])('%s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));
  expect(q(r,3),s).toEqual([['Ann One','claim']]);
  expect(q(r,4),s).toEqual([['Ann One','claim']]);
  if (s.includes('5')) expect(q(r,5),s).toEqual([['Ann One','claim']]);
 });
 it.each([
  'claim lot 3, 4 inches deep fits well',
  'claim lot 3, pickup at 4 works',
  'claim lot 3, 4 dollar postage suits me',
  'claim lot 3, unit 4 by the door',
  'claim lot 3, 4 of us will come',
  'claim lot 3, page 4 has my address',
 ])('%s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));
  expect(q(r,3),s).toEqual([['Ann One','claim']]);
  expect(q(r,4),s).toEqual([]);
 });
});

describe('FRESH unpunctuated questions never claim and stay visible',()=>{
 it.each([
  'is lot 3 spoken for',
  'did anyone claim lot 3 tonight',
  'has lot 3 sold yet',
  'who is first on lot 3',
  'lot 3 still available tonight',
  'is anyone ahead on lot 3',
  'wondering if lot 3 is taken',
  'what became of lot 3',
 ])('%s',(s)=>{
  const r=beforeBo(s);
  expect(q(r),s).toEqual(BO);
  expect(lot(r).others.map(x=>x.author),s).toContain('Ann One');
 });
});

describe('FRESH arrival order comparator scrambled',()=>{
 it('days pasted last still wins',()=>{expect(q(read(thread(['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_CLAIM,'1d'])))).toEqual(ANN)});
 it('three claims by clock not paste',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'3m'],['Ann One',ANN_CLAIM,'16m'],['Bo Two',BO_CLAIM,'8m'])))).toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']])});
 it('same clock keeps paste order, no tie',()=>{expect(q(read(thread(['Ann One',ANN_CLAIM,'6m'],['Bo Two',BO_CLAIM,'6m'])))).toEqual(ANN)});
 it('backups by clock',()=>{expect(q(read(thread(['Cy Three',CY_NEXT,'2m'],['Ann One',ANN_NEXT,'7m'],['Bo Two',BO_CLAIM,'11m'])))).toEqual([['Bo Two','claim'],['Ann One','backup'],['Cy Three','backup']])});
 it('release pasted first still removes',()=>{expect(q(read(thread(['Ann One',ANN_RELEASE,'2m'],['Bo Two',BO_CLAIM,'9m'],['Ann One',ANN_CLAIM,'13m'])))).toEqual(BO)});
 it('duplicate keeps earliest',()=>{expect(q(read(thread(['Ann One',ANN_AGAIN,'1m'],['Bo Two',BO_CLAIM,'8m'],['Ann One',ANN_CLAIM,'14m'])))).toEqual(ANN)});
 it('hours beat minutes',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'30m'],['Bo Two',BO_CLAIM,'2h'],['Ann One',ANN_CLAIM,'5h'])))).toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']])});
 it('reclaim goes behind later claim',()=>{expect(q(read(thread(['Ann One',ANN_AGAIN,'2m'],['Cy Three',CY_CLAIM,'6m'],['Ann One',ANN_RELEASE,'8m'],['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_CLAIM,'13m'])))).toEqual([['Bo Two','claim'],['Cy Three','claim'],['Ann One','claim']])});
});

describe.skipIf(!process.env.PROBE_SCOPE)('SEPARATED polite and conditional scope',()=>{
 it.each([
  'could you add me as backup for lot 3',
  'may I wait in line for lot 3',
  'would you queue me for lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
 it.each([
  'claim lot 3 if Sunday pickup works',
  'claim lot 3 if the dial lights up',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
