import { expect, it } from 'vitest';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const C = [[ana, 'C']];
const B = [[ana, 'B']];
const R = [[bea, 'C']];
const race: Post[] = [[bea,'sold 32',120]];
const held = [claim(32),claim(32,bea)];

// Each quoted challenge gets its own complete queue assertion. Reverse paste order
// deliberately on contested lots so that a paste-order winner fails the check.
function check(label:string, bodies:string[], want:Record<number,string[][]>, seed:Post[]=[], question?:number) {
  it.each(bodies)(label+' %s',body=>{
    const r=probe([...seed.slice().reverse(),[ana,body,60]],48);
    expect(r.queues).toEqual(want);
    expect(r.unplaced).toEqual([]);
    if(question) expect(r.lots.find(l=>l.lot===question)?.others.map(o=>o.body)).toContain(body);
  });
}

check('acquisition',[
  'Grab #32 for the sunroom', 'Grabbing 32 for my record player', 'I am grabbing lot 32 now',
  'I will grab 32 after all', "I'll snag 32 please", 'Snag 32 for our cabin', 'Snagging #32 today',
  'Grabbing 32 before somebody else does', 'I’m snagging lot 32 before they do',
  'Grab 32, I can Venmo before class', 'Taking 32 for the nursery', 'I will take lot 32 in oak',
  'I want 32 for the porch', 'Claiming 32 before lunch', 'I am not passing on #32, mine',
  'Not passing on lot 32, sold', 'Not passing on 32, I claim it', 'Grab 32 please and thanks',
], {32:[...C,...R]},race);
check('quick request',[
  '32 please and thanks', '32 thank you and please', '32 pls and thank you', 'lot 32 kindly',
  'BIN on lot 32', 'Buy it now for 32 please', 'Buy it now, #32', 'Yes please, lot 32',
  'me please, 32', 'Count me in, 32', 'Me on 32 please and thank you', 'me please for 32',
  'yes please on #32', '32 to me thanks', 'put 32 onto my order', 'add 32 into my box',
  'lot 32 for us please', '32 🙋🏻‍♀️', '✋🏿 #32', 'please and thank you 32',
  'CLAIM!!! #32', 'sooold 32 please', 'mineee lot 32', 'lot thirty-two to me please',
], {32:[...C,...R]},race);
check('checkout beside claim',[
  'Grabbing 32, can pay Zelle in the morning', 'Snagging lot 32, my backup is a debit card',
  'mine 32, can pay when my paycheck clears', 'claim 32, my backup payment is Apple Pay',
  'claim 32 and next day shipping is fine', 'I will take 32, my next shift starts at 6',
  'sold 32, can I pay cash at the door?', 'grab 32, I get paid in 4 days',
  'claim 32, pass the invoice to my email', '32 please, I have the exact change',
  'claim 32, drop the receipt in my box', 'mine 32, cancel the order I placed at the charity sale',
  'claim 32, I will pass the bag to my dad', 'take 32, keep it behind the counter',
  'grab lot 32, I can bring the rest next Monday', 'claim 32 with PayPal at pickup',
], {32:[...C,...R]},race);
check('not the buyer',[
  'If only I could grab 32', 'My brother should snag 32', 'My aunt should really claim lot 32',
  'Whoever claimed 32 has good taste', 'Congratulations to whoever got lot 32',
  'Congrats to whoever claimed #32', 'Somebody else grab 32 before I do',
  'Someone snag lot 32 quickly', 'She will grab lot 32', 'He should take 32',
  'My neighbor wants to claim 32', 'My cousin is grabbing 32', 'My friend claimed lot 32',
  'I nearly snagged 32', 'Almost grabbing 32 out of habit', 'I wish I could snag lot 32',
  'I should have claimed 32', 'I might claim 32 tomorrow', 'They could claim 32 for their shop',
  'We would have claimed 32', 'I claimed a chair last auction, 32 is lovely',
  'You should definitely grab 32', 'If only I had room to claim 32',
  'I claimed 32 through PatioExchange', 'I am backup on 32 in the guild sale',
  'backup generator for lot 32', 'not going to claim 32', 'do not grab lot 32',
], {32:R},race);
check('position',[
  'Next up for #32', 'Second in line on 32', 'Put me second in line for lot 32',
  'keep me next up on 32', 'add me as alternate for 32', 'place me second on 32',
  'list me as backup for #32', 'count me next in line for 32', 'I am next up for lot 32',
  'I will be second in line for 32', 'just next up on 32 please', 'Alternate in line 32',
  'After whoever got lot 32', 'Behind whoever claimed 32 thanks', 'Following whoever gets #32',
  'behind the buyer who got 32', 'queue me after whoever got 32', 'NIL for 32 thank you',
  'If 32 falls through keep me second', 'if lot 32 opens up add me next',
  'If the buyer passes on 32, me please', 'If the winner passes on lot 32, count me in',
  'when the winner backs out of 32, put me next', 'if the first buyer cancels, me on 32',
  'If 32 falls through, next up please', 'second in line 32 if it becomes available',
], {32:B},[[bea,'sold 32',0],[bea,'release 32',120]]);
check('return the place',[
  'Take 32 off my box', 'take lot 32 from my tab please', 'Remove #32 from my list',
  'drop 32 off my order thank you', 'Scratch 32 for me please', 'withdraw 32 for us',
  'cancel lot 32 please and thanks', 'take 32 out of my cart', 'cross 32 off my list',
  'strike 32 from my order for me', 'I will take 32 off my tab', 'pull 32 from our basket',
  'scratch 32 please for me', 'remove 32 from my tab because my hours got cut',
  'drop 32 from our box tonight', 'release 32 for me thanks', 'take 32 off my tab for now',
  'letting 32 go this time', 'let the person behind us take lot 32',
], {32:R},held);
check('typo',[
  'sorry wrong number, meant 18 not 32', 'Oops typo, not 32, mine 18',
  'typo, I meant lot 18 not lot 32', 'sorry, not #32, claim #18 please',
  'I mean 18, not 32, sorry about the confusion', 'not 32, wrong number, claim 18',
  'oops wrong number, not lot 32, I meant 18', 'Meant 18 not 32, thank you',
  'correction, claim 18 not 32', 'sorry typo, not 32, take 18, apologies',
], {32:R,18:C},held);
check('two objects',[
  'Grab 32 and backup 18 and 23', 'snagging 32 / next up on 18 and 23',
  'backup 18 and 23 | grabbing 32', 'claim 32; second in line for 18 and 23',
  'sold 32, put me next for 18 plus 23', 'mine 32 backup 18 & 23',
  'claim 32, behind whoever got 18 and 23', 'NIL 18,23 then claim 32',
  'next on 18 and 23, 32 for me', 'claim 32, if 18 falls through put me next, backup 23',
], {32:C,18:B,23:B});
check('measurement',[
  'claim 32, I can drive 18 miles', 'mine 32, 18 inches will fit',
  'claim lot 32, 18 by 23 is the perfect size', 'claim 32, I have 18 dollars',
  'grab 32, I have 18 boxes to move', 'claim 32, ship to zip 18329',
  'snag 32, I can pay in 18 hours', 'sold 32, do you have 18 inch legs?',
], {32:C});
check('waiting',[
  'claim 32, any more pictures of 18?', 'is 18 still open? grabbing 32',
  'mine 32, does 18 come with a lid', 'can I see the drawer on 18? snagging 32',
  '32 please, shipping estimate on 18?', 'what is the height of 18? claim 32',
], {32:C},[],18);
check('transfer',[
  'Give my lot 32 to Eli Fox', 'Eli Fox may take my lot 32', 'transfer 32 to Eli Fox please',
  'giving my claim on lot 32 to Eli Fox',
], {32:[['Eli Fox','C']]},[claim(32)]);
it.each(['BIN!!','me thanks','yes please and thank you','count me in please','🙋🏿‍♂️','✋🏻'])('section %s',body=>{
  expect(probe([['李月','sold',60],['Zoë Élan',body,0]],48,32).queues).toEqual({32:[['Zoë Élan','C'],['李月','C']]});
});
