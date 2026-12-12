import { expect, it } from 'vitest';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const C = [[ana, 'C']];
const B = [[ana, 'B']];
const R = [[bea, 'C']];
const held = [claim(27), claim(27, bea)];
function group(label: string, bodies: string[], queues: Record<number, string[][]>, seed: Post[] = [], question?: number) {
  it.each(bodies)(label + ' %s', body => {
    // Paste newest first. A duplicate or a transfer must still respect the earlier clock.
    const report = probe([[ana,body,90], ...seed.slice().reverse()]);
    expect(report.queues).toEqual(queues);
    expect(report.unplaced).toEqual([]);
    if (question) expect(report.lots.find(l=>l.lot===question)?.others.map(c=>c.body)).toContain(body);
  });
}

group('fast claims', [
  '27 please Jo!', '27 pls!!', 'me on lot 27 please', 'Me for #27', '🙋🏽‍♀️ 27!', 'lot 27 ✋',
  '🙋‍♂️ lot 27', 'yes please #27', 'count me in on 27', 'BIN #27!', 'buy it now 27 please',
  'Lot 27 to me pls', 'put 27 on my tab please', 'add lot 27 to my order', 'add 27 to my box',
  '27 for me ty', 'I will buy lot 27', 'I’ll buy 27', 'mineeee #27', 'claaaim lot 27',
  'sooold 27!', 'CLAIM!! 27 please',
], {27:C});
group('explicit number words', [
  'claim lot twenty seven', 'lot twenty-seven mine', 'me for lot twenty seven', 'sold lot twenty-seven please',
], {27:C});
group('payment stays with claimant', [
  'claim 27, I can Venmo after the game', 'mine 27, next paycheck is Tuesday',
  'take 27, backup card is Visa', 'claim 27, I use Zelle as backup payment',
  'me for 27, cash at the library', 'lot 27 please, I can pay the deposit tonight',
  'sold 27, will send PayPal in 2 hours', 'claim 27 and next day shipping please',
  'dibs on 27, next week pickup is ideal', 'claim 27, put my receipt in the box',
  'claim 27, I need 2 days to pay', 'mine 27, I can collect at 5 pm',
  'claim 27, ship to my sister next Friday', 'claim 27, give the box to the driver',
  'claim 27, leave it with the front desk', 'claim 27, I can pay by bank transfer',
  'mine 27 with cash please', 'claim 27 with my debit card', 'claim 27, do you take PayPal?',
  'claim 27, my backup address is work',
], {27:C});
group('queue only', [
  'NIL for 27', 'nil on #27', 'waiting list for 27 please', 'queue me on lot 27', 'alternate for 27',
  'put me next in line for 27 please', 'I am backup on 27', 'next on 27 please',
  'in line for lot 27', 'second on 27', 'add me standby for 27', 'keep me second for 27',
  'If the buyer passes, me for 27', 'If the winner backs out, me on 27',
  'if 27 falls through I am backup', 'queue me behind whoever got 27',
], {27:B});
group('two acts', [
  'claim 27 / backup 8 and 16', 'mine 27 | NIL 8 plus 16', 'sold 27 backup 8 & 16',
  'next on 8 and 16, claim 27', 'I will take 27 and backup on 8 and 16',
  'claim 27; waiting list 8, 16', 'claim 27 then alternate for 8 and 16',
  'backup lots 8 and 16 / take 27', 'claim 27, queue me for 8 plus 16',
  'backup 8,16 and claim 27', 'claim 27 and put me next in line for 8 and 16',
  'mine 27, second for lots 8 and 16', 'claim 27; NIL 8,16 please',
  'backup 8 & 16 | sold 27', 'Claim 27 / backup 8 / backup 16',
], {27:C,8:B,16:B});
group('switch', [
  'release 27 and take 8', 'claim 8 / cancel 27', 'give up 27 | claim 8',
  'let 27 go and claim 8', 'scratch 27, mine 8', 'remove me from 27; sold 8',
  'withdraw 27 then claim 8', 'drop lot 27 from my box, claim 8', 'claim 8 release 27',
  'oops not 27, take 8', 'meant lot 8, not lot 27', 'not #27, claim #8',
  'I meant 8, not 27', 'claim 8, not 27', 'oops not 27, I meant 8',
], {27:R,8:C}, held);
group('release', [
  'letting lot 27 go', 'giving up 27 please', 'scratch #27 please', 'withdraw 27 because rent is due',
  'remove me from 27 please', 'drop 27 from my tab', 'I cannot keep 27 after all',
  "can't buy 27 tonight", 'cannot take 27 for now', 'will not be keeping lot 27 this week',
  'cancel lot 27, my desk is too tall', 'release 27, sorry about the mixup',
  'let the buyer after me have lot 27', 'whoever is below us can take lot 27',
  'I am giving up lot 27', 'I can no longer use 27',
], {27:R}, held);
group('talk cannot win', [
  'I wish I could take 27', 'Wish I could claim 27 today', 'almost claimed lot 27 again',
  'I nearly claimed 27 by accident', 'I would have claimed 27', 'somebody claim 27 quick',
  'someone please buy lot 27', 'she claimed 27 yesterday', 'I claimed 27 last auction',
  'I claimed a similar chair last week, lot 27 looks nice', 'I could claim 27 but no room',
  'I wish I could be next on 27', 'I almost bought 27 last sale', 'do not claim 27 for me',
  'never claim 27', 'backup payment for 27 is cash', 'I claimed 27 with BarnRoom',
  'I claimed lot 27 in the hotel auction', 'I am next for lot 27 with SilverStand',
  'asking about lot 27, how heavy is it?', 'lot 27 looks beautiful in red', 'my friend claimed 27 last month',
], {27:R}, [claim(27,bea)]);
group('no removal', [
  'withdraw 27 dollars for the trip', 'do not cancel 27', 'do not release lot 27',
  'I nearly released 27', 'I almost cancelled lot 27', 'drop lot 27 in the crate',
  'pass lot 27 to the furniture delivery driver', 'give lot 27 to Canada Post',
  'leave lot 27 behind the shed', 'I cancelled lot 27 with MidnightShop',
  'I released lot 27 at the county auction', 'pack lot 27 in 3 layers of paper',
], {27:[...C,...R]}, held);
group('question', [
  'Is 27 still open', 'Can I see underneath 27?', 'Does 27 include the cushion?',
  'shipping on 27 please?', 'who got 27', 'is anyone in line for 27?', 'is 27 spoken for?',
  'can I see 27 from behind', 'are there any scratches on 27?', 'what about 27?',
], {}, [], 27);
group('question beside act', [
  'claim 8, is 27 up for grabs?', 'how tall is 27? sold 8', 'mine 8; shipping for 27?',
  'does 27 have a drawer? claim 8 please', 'take 8, can I see the feet of 27?',
], {8:C}, [], 27);
group('named transfer', [
  'give my lot 27 to June Park', 'please transfer 27 to June Park', 'June Park can have my lot 27',
  'giving my claim on 27 to June Park', 'transfer lot 27 to June Park please',
], {27:[['June Park','C'],...R]}, held);
it.each(['yes please!!','me 🙋🏾','BIN please','count me in!','✋🏿','🙋🏼‍♂️','buy it now!','me please!'])('under listing %s', body => {
  expect(probe([[bea,'sold',30],[ana,body,0]],36,27).queues).toEqual({27:[...C,...R]});
});
