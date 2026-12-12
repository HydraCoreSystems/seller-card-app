import { expect, it } from 'vitest';
import { trackClaims } from '../src/core/claims';

type Post = [string, string, string];
const ada = 'Ada Stone';
const ray = 'Ray Webb';
const prior: Post = [ada,'dibs on lot 11 for the den','25m'];
const rival: Post = [ray,'claim lot 11 for my reading nook','20m'];
const undo: Post = [ada,'cancel my claim for lot 11 please Jo','18m'];
function read(...posts: Post[]) {
  const rows: Post[] = [['Jo Vale','Lot 11: Spindle chair','2h'],['Jo Vale','Lot 12: Wool rug','1h'],...posts];
  const text = rows.flatMap(([name,body,time])=>[name,body,time,'Like','Reply']).join('\n');
  return trackClaims(text,{sellerName:'Jo Vale'}).lots;
}
const A = [ada,'claim'];
const R = [ray,'claim'];
const B = [ada,'backup'];
function check(title:string, bodies:string[], before:Post[], want:string[][], second:string[][]=[], question=false) {
  it.each(bodies)(title+' %s',body=>{
    const lots=read(...before,[ada,body,'9m']);
    for (const [number,expected] of [[11,want],[12,second]] as const) {
      const lot=lots.find(l=>l.lot===number)!;
      expect(lot.queue.map(c=>[c.author,c.kind])).toEqual(expected);
      if (question && number===11) expect(lot.others.map(o=>o.body)).toContain(body);
    }
  });
}

check('outside order',[
 'with AtticRelay I dropped lot 11 last fall',
 'I released lot 11 from HarborLoop',
 'at the railway auction I cancelled lot 11',
 'I withdrew lot 11 in the village hall sale',
 'on QuiltBazaar I gave up lot 11',
 'cancel my order with the antique merchant, lot 11',
 'cancel the order I placed at the tool shop, lot 11',
 'I let lot 11 go through ReuseClub',
 'I backed out of lot 11 via BrassBay',
 'I cancelled lot 11 at the library sale',
 'in PaperAttic I passed on lot 11',
 'I dropped my claim on lot 11 with RetroBench',
], [prior,rival],[A,R]);
check('different queue',[
 'backup lot 11 with WickerWorld',
 'I claimed lot 11 from HouseHive',
 'from KettleCart I am next for lot 11',
 'I am backup for lot 11 in the charity auction',
 'with RubyCorner I claimed lot 11',
 'claim lot 11 at MantelMart',
 'next for lot 11 via CurioDesk',
 'dibs lot 11 on HandMeDowns',
 'I am second for lot 11 at the civic sale',
 'backup #11 with RugUnion',
], [rival],[R]);
check('local claim',[
 'claim lot 11 with cash at pickup',
 'dibs lot 11 with the box too',
 'I want lot 11 with delivery',
 'claim lot 11 at home now',
 'mine lot 11 in full please Jo',
 'sold lot 11 with me please',
 'claim lot 11, PayPal is my backup payment',
 'claim lot 11, I can pay by debit card',
 'claim lot 11, will settle via Venmo',
 'claim lot 11, Zelle after school',
 'mine lot 11, put the invoice in the box',
 'claim lot 11, cancel my order at the flea market',
 'claim lot 11, I will pass the parcel to my cousin',
 'claim lot 11 with insurance please',
 'taking lot 11, I can collect at noon',
], [rival],[R,A]);
check('withdraw',[
 'I cannot take lot 11 this auction',
 'I cannot keep lot 11 this month',
 'I can no longer use lot 11 this week',
 'not purchasing lot 11, sorry Jo',
 'not taking lot 11 this evening',
 'I will not be keeping lot 11 this sale',
 'I cannot afford lot 11 this show',
 'lot 11 no longer fits my kitchen',
 'lot 11 will not work for our family',
 'lot 11 is not right for us',
 'lot 11 does not suit me now',
 'lot 11 no longer works for my space',
 'I cannot use lot 11 any longer',
 'leave off, my hours got cut, lot 11',
 'leave off, many thanks Jo, lot 11',
 'I changed my mind about lot 11',
 'cancel lot 11 because I found one on BrickLane',
 'drop my claim on lot 11, rent went up',
 'I withdraw from lot 11 tonight',
 'take me off lot 11 please Jo',
], [prior,rival],[R]);
check('transfer',[
 'whoever is below us can take lot 11',
 'let the person after us have lot 11',
 'the buyer behind us can have lot 11',
 'whoever queued after me gets lot 11',
 'whoever is waiting can take lot 11',
 'the next bidder may take lot 11',
 'let whoever is below me take lot 11',
 'whoever is after us gets lot 11',
 'the person who is after me can have lot 11',
 'the buyer below me may have lot 11',
 'anyone behind us can have lot 11',
 'let anyone after me have lot 11',
], [prior,rival],[R]);
check('position',[
 'just in line for lot 11 please',
 'right behind Ray for lot 11',
 'can I join the line for lot 11 please',
 'place me on standby for lot 11',
 'just second for lot 11 please',
 'just in the queue for lot 11',
 'put me on the waiting list for lot 11',
 'I will wait in line for lot 11',
 'count me as backup on lot 11',
 'immediately behind Ray on lot 11',
 'joining the line for lot 11',
 'please add me to the queue for lot 11',
], [rival],[R,B]);
check('withdraw then queue',[
 'cancel lot 11, just in line please',
 'release lot 11 but keep me second',
 'take me off lot 11, put me on standby',
 'I pass on lot 11, backup instead please',
 'drop my claim on lot 11 and queue me please',
 'I cannot keep lot 11, backup only',
 'let the next buyer have lot 11, I will wait in line',
 'cancel my claim for lot 11, I am next',
 'release lot 11, add me as alternate',
 'not buying lot 11, put me in line',
 'let whoever is waiting have lot 11, backup please',
 'withdraw lot 11, I will be backup',
], [prior,rival],[R,B]);
check('new arrival',[
 'claim lot 11 again, changed my mind',
 'reclaim lot 11, changed my mind',
 'mine again lot 11 please Jo',
 'I will take lot 11 after all',
 'I am back in for lot 11',
 'actually claim lot 11 please Jo',
 'I want lot 11 again for my den',
 'changed my mind, taking lot 11',
], [prior,rival,undo],[R,A]);
check('parcel or negation',[
 'put lot 11 behind the blue gate',
 'leave lot 11 in the porch box',
 'pass lot 11 to the delivery driver',
 'the courier behind me can have lot 11',
 'let the mail carrier have lot 11',
 'drop lot 11 at the side door',
 'pack lot 11 with the linen',
 'set lot 11 in the back seat',
 'put lot 11 below the cushions',
 'hand lot 11 to the freight dispatcher',
 'do not cancel lot 11 today',
 'please do not release my claim on lot 11',
 'I never withdrew from lot 11',
 'I am not giving up lot 11',
 'do not drop my claim on lot 11',
], [prior,rival],[A,R]);
check('question stays visible',[
 'is lot 11 still up for grabs',
 'has anyone claimed lot 11 yet',
 'who is next on lot 11',
 'how wide is lot 11',
 'can you hold lot 11 until Friday',
 'did Ray cancel lot 11',
 'what is the weight of lot 11',
 'is lot 11 not sold yet',
 'why did you release lot 11',
 'can I claim lot 11?',
 'is there a backup on lot 11',
 'lot 11 still available Jo?',
], [rival],[R],[],true);
check('both lots',[
 'take 11 plus 12 please Jo',
 'lots 11 and 12 for us please',
 'lots 11 plus 12 for me thanks',
 'I want 11 and 12 for the flat',
 'taking 11 & 12 please',
 'claim 11 plus 12 for my cabin',
 'I will take 11 and 12 today',
 'dibs on lots 11 and 12 Jo',
 'sold 11 and 12 together please',
 'mine 11 plus 12 thank you Jo',
], [],[A],[A]);
check('unit is not a lot',[
 'claim lot 11, 12 inches is fine',
 'claim 11, I have 12 dollars left',
 'mine 11, can collect in 12 hours',
 'claim lot 11, love the 12 inch legs',
 'claim lot 11, 12 pounds is manageable',
 'sold 11, 12 cm clearance works',
 'claim lot 11, I need 12 boxes',
 'take 11, 12 feet of rope should do',
 'claim 11, I will be there in 12 minutes',
 'claim lot 11, 12 oz polish included?',
], [],[A]);
check('different objects',['release lot 11, backup for lot 12','cancel lot 11, put me second on lot 12'],[prior,rival],[R],[B]);
check('reversal',['claim lot 11, on reflection, forget that','mine lot 11, actually never mind'],[rival],[R]);
it.each([
 'claim lot 11 for the reading room','mine lot 11 for the loft','dibs lot 11 for our cottage',
 'I want lot 11 for the nursery','take lot 11 for my office','sold lot 11 for our hallway',
 'claim lot 11 for my desk','I need lot 11 for my studio','taking lot 11 for the piano',
 'claim lot 11 to match my oak table',
])('scrambled reclaim %s',body=>{
  const lot=read([ada,body,'8m'],undo,rival,prior).find(l=>l.lot===11)!;
  expect(lot.queue.map(c=>[c.author,c.timeHint])).toEqual([[ray,'20m'],[ada,'8m']]);
  expect(lot.released.map(c=>c.timeHint)).toEqual(['25m']);
});

// Follow-up boundaries, kept separate from the original 162-case holdout.
check('separate positions',['backup lot 11, claim lot 12'],[rival],[R,B],[A]);
check('external aside',['claim lot 11, I released lot 12 with AmberVault'],[],[A]);
check('external bare number',['claim 11 with MuseMarket'],[],[]);
check('negative statement',['do not claim lot 11','never claim lot 11'],[],[]);
check('detached order',['cancel my order with RidgeDepot, lot 11'],[prior,rival],[A,R]);
