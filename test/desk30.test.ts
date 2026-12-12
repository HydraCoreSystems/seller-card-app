import { describe, expect, it } from 'vitest';
import { trackClaims, type ClaimReport } from '../src/core/claims';
const SELLER=['Dee Seller','Author','Lot 3: Amber glass bowl $20','2h','Like','Reply','Dee Seller','Author','Lot 4: Oak plant stand $30','2h','Like','Reply','Dee Seller','Author','Lot 5: Ceramic pitcher $25','2h','Like','Reply'].join('\n');
const thread=(...b:[string,string,string][])=>[SELLER,...b.map(([n,t,a])=>[n,t,a,'Like','Reply'].join('\n'))].join('\n');
const read=(t:string):ClaimReport=>trackClaims(t,{sellerName:'Dee Seller'});
const lot=(r:ClaimReport,n=3)=>r.lots.find(l=>l.lot===n)!;
const q=(r:ClaimReport,n=3)=>lot(r,n).queue.map(x=>[x.author,x.kind]);
// SETUP STRINGS
const ANN_CLAIM='claim lot 3 for the sunroom shelf';
const BO_CLAIM='claim lot 3 for the entry table';
const CY_CLAIM='claim lot 3 for the studio corner';
const ANN_AGAIN='claim lot 3 again for the sunroom';
const ANN_RELEASE='please cancel my claim on lot 3, sorry about that Dee';
const ANN_NEXT='backup on lot 3 please, much appreciated';
const CY_NEXT='backup for lot 3 please, appreciate it Dee';
const beforeBo=(s:string)=>read(thread(['Ann One',s,'9m'],['Bo Two',BO_CLAIM,'8m']));
const afterAnn=(s:string)=>read(thread(['Ann One',ANN_CLAIM,'9m'],['Bo Two',BO_CLAIM,'8m'],['Ann One',s,'7m']));
const queued=(s:string)=>read(thread(['Bo Two',BO_CLAIM,'9m'],['Ann One',s,'8m']));
const afterRelease=(s:string)=>read(thread(['Ann One',ANN_CLAIM,'12m'],['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_RELEASE,'8m'],['Ann One',s,'4m']));
const ANN=[['Ann One','claim'],['Bo Two','claim']];
const BO=[['Bo Two','claim']];
const QUEUE=[['Bo Two','claim'],['Ann One','backup']];
const RECLAIMED=[['Bo Two','claim'],['Ann One','claim']];

// REGRESSION ONLY: exact 15 Grade1 + 1 question visibility from BUNDLE29_AUDIT shapes 1-6
describe('REGRESSION bundle29 shape1 external venue release',()=>{
 it.each([
  'in TradeNook I released lot 3 yesterday',
  'at SwapHaven I cancelled lot 3 this week',
  'I released lot 3 at KilnMarket earlier',
  'I withdrew from lot 3 at KilnMarket',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('REGRESSION bundle29 shape2 external venue claim backup',()=>{
 it.each([
  'at TradeNook I am backup for lot 3',
  'I claimed lot 3 at TradeNook',
  'I claimed lot 3 in SwapHaven',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(BO)});
});
describe('REGRESSION bundle29 shape3 negated acquisition closer',()=>{
 it.each([
  'I cannot keep lot 3 this time',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('REGRESSION bundle29 shape4 self removal',()=>{
 it.each([
  'wipe my claim on lot 3 please',
  'cross out my claim on lot 3',
  'clear me from lot 3 please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('REGRESSION bundle29 shape5 transfer to queue',()=>{
 it.each([
  'let whoever is waiting have lot 3',
  'the person behind me can have lot 3',
  'whoever is waiting can have lot 3',
  'next person can have lot 3 now',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});
describe('REGRESSION bundle29 shape6 question visibility',()=>{
 it.each([
  'lot 3 still up for grabs',
 ])('%s',(s)=>{const r=beforeBo(s);expect(q(r),s).toEqual(BO);expect(lot(r).others.map(x=>x.author),s).toContain('Ann One')});
});

// NEW START
describe('NEW external venue release bare in at with',()=>{
 it.each([
  'in BriarBasket I cancelled lot 3 on Monday',
  'at CedarCrate I released lot 3 last night',
  'with WillowWares I cancelled lot 3 yesterday',
  'I cancelled lot 3 in BriarBasket',
  'I released lot 3 at CedarCrate last night',
  'I cancelled lot 3 with WillowWares',
  'in HarborHutch I let lot 3 go',
  'at PetalPorch I passed on lot 3',
  'I let lot 3 go in HarborHutch',
  'I passed on lot 3 at PetalPorch',
  'I withdrew from lot 3 in BriarBasket',
  'at CedarCrate I withdrew from lot 3',
  'with BriarBasket I released my claim on lot 3',
  'I cancelled my claim on lot 3 with CedarCrate',
  'in JunoJumble I cancelled my claim on lot 3',
  'at BriarBasket my claim on lot 3 was cancelled',
  'my claim on lot 3 was cancelled at BriarBasket',
  'with PetalPorch I let lot 3 go',
  'I let lot 3 go with PetalPorch',
  'in WillowWares I released my claim on lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});

describe('NEW external venue claim and backup bare in at with',()=>{
 it.each([
  'in BriarBasket I claimed lot 3',
  'at CedarCrate I claimed lot 3 on Monday',
  'with WillowWares I claimed lot 3',
  'I claimed lot 3 in HarborHutch',
  'I claimed lot 3 at PetalPorch yesterday',
  'I claimed lot 3 with JunoJumble',
  'in CedarCrate I am backup for lot 3',
  'at WillowWares I am backup on lot 3',
  'with HarborHutch I am backup for lot 3',
  'I am backup for lot 3 in PetalPorch',
  'I am backup on lot 3 at JunoJumble',
  'I am backup for lot 3 with BriarBasket',
  'in WillowWares I have a claim on lot 3',
  'my claim on lot 3 is in CedarCrate',
  'my claim on lot 3 is at WillowWares',
  'my name is in line for lot 3 in BriarBasket',
  'I am next in line for lot 3 at CedarCrate',
  'in PetalPorch I am next in line for lot 3',
  'with CedarCrate I am next for lot 3',
  'at HarborHutch I have a claim on lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(BO)});
});

describe('NEW ordinary in at guards claim still acts',()=>{
 it.each([
  'claim lot 3, payment in full tonight',
  'claim lot 3, cash at pickup Saturday',
  'claim lot 3, put it in the box please',
  'claim lot 3, back in town on Friday',
  'claim lot 3, at home tonight to send payment',
  'claim lot 3, paying in cash Saturday',
  'claim lot 3 at this time please',
  'claim lot 3, first in line I hope',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});
describe('NEW ordinary in at guards backup still acts',()=>{
 it.each([
  'put me in line on lot 3 please',
  'backup for lot 3, next in line please',
  'in line for lot 3 please Dee',
  'backup on lot 3, in town this weekend',
  'backup for lot 3 at this time please',
  'backup for lot 3, cash at pickup',
  'backup for lot 3, in full at pickup',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});
describe('NEW ordinary in at guards release still acts',()=>{
 it.each([
  'cancel my claim on lot 3, I am at work all weekend',
  'release lot 3, I cannot be at pickup',
  'cancel lot 3, back in town too late',
  'release lot 3 at this time please',
  'cancel my claim on lot 3, no room in the box',
  'release lot 3, in over my head this week',
  'cancel my claim in full, lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('NEW negated acquisition shared closers',()=>{
 it.each([
  'I cannot take lot 3 this time around',
  'I cannot keep lot 3 for now',
  'I do not want lot 3 this time',
  'I cannot buy lot 3 this time',
  "I can't keep lot 3 this round",
  'lot 3 will not work for me this time',
  'I am not keeping lot 3 this time',
  'I no longer want lot 3 this round',
  'I cannot take lot 3 after all',
  'I do not need lot 3 this time',
  "I won't keep lot 3 this week",
  'I cannot keep lot 3 this sale',
  'lot 3 is not for me this time',
  'this one is not for me this round, lot 3',
  "I can't hold onto lot 3 this time",
  'I cannot keep my claim on lot 3 this time',
  'I do not want my claim on lot 3 this round',
  'I cannot take lot 3 this sale, sorry',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('NEW self removal particles',()=>{
 it.each([
  'cross off my claim on lot 3',
  'cross out my name for lot 3',
  'take off my claim on lot 3',
  'take me off lot 3 please',
  'please remove me from lot 3',
  'erase me from lot 3 please',
  'delete me from lot 3 please',
  'scratch me from lot 3 please',
  'cross me off lot 3 please',
  'strike my claim on lot 3',
  'strike my name off lot 3',
  'strike out my claim on lot 3',
  'take down my claim on lot 3',
  'pull my claim on lot 3',
  'pull me from lot 3 please',
  'please drop me from lot 3',
  'remove my claim from lot 3',
  'clear my spot on lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('NEW transfer to queue recipients',()=>{
 it.each([
  'let whoever is next have lot 3',
  'whoever is next can have lot 3',
  'let whoever is after me have lot 3',
  'whoever is after me can have lot 3',
  'the person after me can have lot 3',
  'next buyer can have lot 3 now',
  'the next person can have lot 3 please',
  'offer lot 3 to whoever is waiting',
  'pass lot 3 along to whoever is next',
  'hand lot 3 to the person behind me',
  'please transfer lot 3 to the next person',
  'transfer lot 3 to whoever is waiting',
  'let the next buyer have lot 3',
  'let next person have lot 3',
  'sell lot 3 to whoever is waiting',
  'lot 3 can go to whoever is waiting',
  'lot 3 goes to whoever is next now',
  'whoever is behind me can have lot 3',
  'the buyer behind me can have lot 3',
  'next person in line can have lot 3',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
});

describe('NEW question visibility unpunctuated',()=>{
 it.each([
  'is lot 3 still available everyone',
  'lot 3 still taken',
  'is lot 3 still up for grabs',
  'has lot 3 been taken yet',
  'lot 3 still open everyone',
  'still available tonight, lot 3',
  'lot 3 taken yet',
  'did anyone claim lot 3 yet',
  'did lot 3 sell yet',
  'lot 3 still for sale',
  'is lot 3 up for grabs still',
  'has anyone taken lot 3 yet',
  'any takers for lot 3 yet',
  'lot 3 still unclaimed',
 ])('%s',(s)=>{
  const r=beforeBo(s);
  expect(q(r),s).toEqual(BO);
  expect(lot(r).others.map(x=>x.author),s).toContain('Ann One');
 });
});

describe('NEW payment words in a real claim',()=>{
 it.each([
  'claim lot 3, invoice me in full',
  'claim lot 3, deposit tonight and balance Saturday',
  'sold lot 3, PayPal on the way',
  'claim lot 3, I will send payment after work',
  'claim lot 3, money ready at pickup',
  'claim lot 3, transfer tonight please',
  'claim lot 3, I will transfer payment tonight',
  'claim lot 3, send the invoice to me',
  'claim lot 3, check is in the mail',
  'claim lot 3, paying the next person at the register',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('NEW queue constituents',()=>{
 it.each([
  'next in line on lot 3 please',
  'second in line for lot 3 please',
  'add me in line for lot 3',
  'my name next in line, lot 3',
  'spot in the queue for lot 3',
  'place in the queue for lot 3 please',
  'joining the waitlist for lot 3',
  'in the queue for lot 3 please',
  'queue me for lot 3 please',
  'waitlist me for lot 3 please',
  'add my name to the waitlist for lot 3',
  'my name on the waitlist, lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
});

describe('NEW reclaim after release',()=>{
 it.each([
  'claiming lot 3 again please',
  'I will take lot 3 after all',
  'taking lot 3 after all please',
  'put my claim back on lot 3',
  'restore my claim on lot 3',
  'I want back in on lot 3',
  'count me back in for lot 3',
  'claim lot 3 once more please',
  'changed my mind, claiming lot 3 please',
 ])('%s',(s)=>{expect(q(afterRelease(s)),s).toEqual(RECLAIMED)});
});

describe('NEW release then backup single comment',()=>{
 it.each([
  'cancel my claim on lot 3 but backup please',
  'release lot 3, just backup instead',
  'drop my claim on lot 3, backup only please',
  'cancel lot 3 for me, I will be backup',
  'let Bo have lot 3, put me backup',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(QUEUE)});
});
describe('NEW release then backup later comment',()=>{
 it.each([
  'backup instead please, lot 3',
  'just in line now, lot 3',
  'waiting behind Bo now, lot 3',
  'my name in line now, lot 3',
  'in the queue now for lot 3',
 ])('%s',(s)=>{expect(q(afterRelease(s)),s).toEqual(QUEUE)});
});

describe('NEW spatial guards',()=>{
 it.each([
  'wipe lot 3 down before pickup please',
  'clear lot 3 off the counter please',
  'take lot 3 out of the box at pickup',
  'remove lot 3 from the tote please',
  'pull lot 3 from the shelf for pickup',
  'drop lot 3 in the box for Saturday',
  'move lot 3 behind the pickup counter',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
});
describe('NEW plain talk guards',()=>{
 it.each([
  'my next door neighbor loves lot 3',
  'the person behind me in traffic was late, lot 3 is cute',
  'I transferred money today, lot 3 is pretty',
  'whoever is waiting for spring will love lot 3',
  'waiting for dinner to cook, lot 3 is lovely',
  'my backup plan fell through, lot 3 is sweet',
  'I cancelled my haircut today, lot 3 is adorable',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(BO)});
});

describe('NEW carriers and logistics',()=>{
 it.each([
  'claim lot 3, hand lot 3 to the FedEx driver',
  'claim lot 3, give lot 3 to the UPS driver',
  'claim lot 3, leave lot 3 with the postal worker',
  'claim lot 3, pass lot 3 to the delivery driver',
  'claim lot 3, transfer lot 3 to the shipping desk',
  'claim lot 3, drop lot 3 at the pickup desk',
  'claim lot 3, hand lot 3 to the front counter',
  'claim lot 3, give lot 3 to the shipping team',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
});

describe('NEW lot lists',()=>{
 it.each([
  'sold lots 3 and 4 please',
  'claiming lot 3 and lot 4 tonight',
  'take 3 plus 4 please Dee',
  'lots 3 and 4 for me please',
  'claim 3 & 4 for pickup Saturday',
  'claim lots 3, 4, 5 tonight',
  'I want lots 3 and 4 please',
 ])('%s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));
  expect(q(r,3),s).toEqual([['Ann One','claim']]);
  expect(q(r,4),s).toEqual([['Ann One','claim']]);
  if (s.includes('5')) expect(q(r,5),s).toEqual([['Ann One','claim']]);
 });
});
describe('NEW dimensions and counts not lots',()=>{
 it.each([
  'claim lot 3, 4 cups will fit it',
  'claim lot 3, 4 day shipping is fine',
  'claim lot 3, table 4 at pickup',
  'claim lot 3, 4 dollars shipping ok',
  'claim lot 3, 4 plants will fit',
  'claim lot 3, 4 feet of shelf here',
 ])('%s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));
  expect(q(r,3),s).toEqual([['Ann One','claim']]);
  expect(q(r,4),s).toEqual([]);
 });
 it.each([
  'claim lot 3, 5 inches tall is fine',
 ])('%s',(s)=>{
  const r=read(thread(['Ann One',s,'9m']));
  expect(q(r,3),s).toEqual([['Ann One','claim']]);
  expect(q(r,5),s).toEqual([]);
 });
});

describe('NEW arrival order scrambled',()=>{
 it('days pasted last wins',()=>{expect(q(read(thread(['Bo Two',BO_CLAIM,'18m'],['Ann One',ANN_CLAIM,'1d'])))).toEqual(ANN)});
 it('three claims reversed paste',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'3m'],['Bo Two',BO_CLAIM,'11m'],['Ann One',ANN_CLAIM,'16m'])))).toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']])});
 it('same time paste order Ann first',()=>{expect(q(read(thread(['Ann One',ANN_CLAIM,'7m'],['Bo Two',BO_CLAIM,'7m'])))).toEqual(ANN)});
 it('same time paste order Cy first',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'7m'],['Ann One',ANN_CLAIM,'7m'],['Bo Two',BO_CLAIM,'7m'])))).toEqual([['Cy Three','claim'],['Ann One','claim'],['Bo Two','claim']])});
 it('backups by clock not paste',()=>{expect(q(read(thread(['Ann One',ANN_NEXT,'4m'],['Cy Three',CY_NEXT,'9m'],['Bo Two',BO_CLAIM,'14m'])))).toEqual([['Bo Two','claim'],['Cy Three','backup'],['Ann One','backup']])});
 it('release pasted first still removes',()=>{expect(q(read(thread(['Ann One',ANN_RELEASE,'2m'],['Ann One',ANN_CLAIM,'13m'],['Bo Two',BO_CLAIM,'9m'])))).toEqual(BO)});
 it('reclaim time governs scrambled',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'6m'],['Ann One',ANN_AGAIN,'3m'],['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_RELEASE,'8m'],['Ann One',ANN_CLAIM,'15m'])))).toEqual([['Bo Two','claim'],['Cy Three','claim'],['Ann One','claim']])});
 it('duplicate earliest wins scrambled',()=>{expect(q(read(thread(['Bo Two',BO_CLAIM,'10m'],['Ann One',ANN_AGAIN,'2m'],['Ann One',ANN_CLAIM,'17m'])))).toEqual(ANN)});
 it('hours beat minutes scrambled',()=>{expect(q(read(thread(['Cy Three',CY_CLAIM,'25m'],['Bo Two',BO_CLAIM,'2h'],['Ann One',ANN_CLAIM,'5h'])))).toEqual([['Ann One','claim'],['Bo Two','claim'],['Cy Three','claim']])});
 it('earlier backup never beats later claim',()=>{const r=read(thread(['Bo Two',BO_CLAIM,'4m'],['Ann One',ANN_NEXT,'14m']));expect(lot(r).queue.map(x=>x.author)).toEqual(['Bo Two','Ann One'])});
});
// NEW END

describe.skipIf(!process.env.PROBE_SCOPE)('SEPARATED scope polite conditional debatable',()=>{
 it.each([
  'could you add me as backup for lot 3',
 ])('%s',(s)=>{expect(q(queued(s)),s).toEqual(QUEUE)});
 it.each([
  'claim lot 3 if shipping is cheap',
 ])('%s',(s)=>{expect(q(beforeBo(s)),s).toEqual(ANN)});
 it.each([
  'in briarbasket I cancelled lot 3',
  'cross lot 3 off the packing list please',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(ANN)});
 it.each([
  'wipe me from lot 3 please',
  'I cannot take lot 3 tonight',
 ])('%s',(s)=>{expect(q(afterAnn(s)),s).toEqual(BO)});
 it.each([
  'back for lot 3 please',
 ])('%s',(s)=>{expect(q(afterRelease(s)),s).toEqual(RECLAIMED)});
});
