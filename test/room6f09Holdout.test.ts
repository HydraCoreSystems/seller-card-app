import { expect, it } from 'vitest';
import { flatShipping } from '../src/core/chase';
import { resolveShippingCharge } from '../src/core/shipping';
import { isValidPrice, parsePrice } from '../src/core/text';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const C = [[ana,'C']];
const B = [[ana,'B']];
const D = [[bea,'C']];
const race: Post[] = [[bea,'sold 284',120]];
const held = [claim(284), claim(284,bea)];
const release: Post[] = [[bea,'sold 284',0],[bea,'withdraw 284',90]];
const wins = {284:[...C,...D]};

// Reverse the fixture order to exercise the clock separately from the order of the paste.
function check(label:string, inputs:string[], expected:Record<number,string[][]>, seed:Post[]=[], question?:number) {
  it.each(inputs)(label+' %s', body=>{
    const r = probe([...seed.slice().reverse(),[ana,body,60]],10000000);
    expect(r.queues).toEqual(expected);
    expect(r.unplaced).toEqual([]);
    if (question) expect(r.lots.find(l=>l.lot===question)?.others.map(c=>c.body)).toContain(body);
  });
}

check('join',[
  'Oh yes please, 284', 'Yes indeed, lot 284 please', 'Thanks, 284 please',
  'I’m in for #284', 'Sign me up for number 284 thanks', 'Write my name down for 284',
  'Put me down for lot 284', 'Add my name on #284', 'Pencil me in for 284',
  'Count me in on number 284', 'List me for 284 please', "I'll have number 284",
  'I call 284 for the den', 'Calling dibs on #284', 'Nab 284 for my vinyl collection',
  'Scooping up lot 284 before anyone beats me', 'Grabbing 284 before it disappears',
  'Snag 284 for the cottage', 'I will nab lot 284 today', 'I’ll scoop up 284 please',
  'That lot 284 is coming home with us', '284 is going home with me',
  'Add 284 to my invoice please', 'Number 284 to my cart', 'put lot 284 into our basket',
  'Set aside 284 for me', 'box 284 up for us', 'tuck #284 in with my order',
],wins,race);
check('detached object',[
  "I can't let 284 slip away, sold", 'Not letting 284 go, mine', 'I cannot pass up 284, claim it',
  'I do not want to miss 284 this round, dibs', 'I would hate to miss 284, claim',
  'I don’t want to miss 284, sold', 'That chair, 284, mine please', 'Claim: 284',
  'Sold! 284', '284, claim please', 'Claim it, 284', 'That rug, 284, dibs',
  'That one, 284, I will take it', 'Mine: #284', 'That table, number 284, sold',
],wins,race);
check('payment',[
  'I call 284, can I use Zelle?', 'Nabbing 284, I can Venmo at lunch',
  'Sign me up for 284, my backup card is Visa', '284 please, will pay on Friday',
  'Sold 284, backup payment is cash', 'Claim 284, do you take checks?',
  'Grab 284, I get my next check on the 15th', 'mine 284, ship next day if possible',
  'I will take 284, pass the invoice to my inbox', 'claim 284, I need a backup shipping address',
  'claim 284, please add the receipt to my box', 'I am in for 284, PayPal at noon',
  'claim 284 and I can pay by debit', 'mine 284, can you send the bill tonight?',
  'take 284, leave the package at the side door', 'claim 284, I will bring my card at pickup',
],wins,race);
check('after release',[
  'Put me right behind the buyer on lot 284', 'Just behind the current winner on 284',
  'After the first bidder for #284', 'Behind the winning claim on 284 please',
  'Waitlist me for 284', 'Backup place for 284', 'Alternate position on lot 284',
  'Second spot on 284 please', 'Queue for #284', 'waiting in the wings on 284',
  'Next buyer for lot 284 here', 'put me down as alternate for 284',
  'If the winner does not pay for 284, me please', 'If he backs out of 284, I am in',
  'If they ghost on lot 284, I am next', 'If she changes her mind on 284, count me in',
  'If he does not respond on 284, add me', 'If they fail to pay for 284, backup please',
  'Should 284 open up, keep me second', 'When 284 opens back up, put me next',
  'If the buyer cancels on 284, I’m in', 'Should lot 284 fall through, I am backup',
  'if the first buyer drops out of 284, me please', 'if she does not reply on 284, I am in',
  'If the winner passes on #284 put me next', 'If 284 opens up I am in',
],{284:B},release);
check('remove',[
  'Take 284 off my bill', 'Take lot 284 off our statement', 'knock #284 off my order',
  'Remove number 284 from our running total', 'Erase 284 from my ledger please',
  'Drop 284 from my tally', 'Take 284 out of my basket thanks', 'pull lot 284 from my shipment',
  'Take lot 284 off my invoice for me', 'Scratch 284 from my tab', 'cross 284 off our list',
  'Please take 284 off my balance', 'Take 284 off of my slip thank you',
  'putting 284 back, my card is full', 'letting 284 back into the sale',
  'I am backing out of 284', 'freeing 284 up for the next buyer', 'Free up lot 284',
  '284 is up for grabs from me', '284 is back up for grabs tonight',
  'I am giving up 284 for now', 'put 284 back in the pool please',
],{284:D},held);
check('change',[
  'Correction, claim 92 instead of 284', 'oops typo, 92 please not 284',
  'That should be 92 not 284', 'fat fingers, I meant 92 instead of 284',
  'I meant to claim 92, ignore my 284', 'Correction, I meant number 92',
  'I meant lot 92', 'wrong number, claim 92', 'oops, not 284, I meant 92',
  'Take 284 off my invoice and snag 92', 'sold 92 / take 284 off my bill',
  'remove 284 from my list; nabbing 92', 'knock 284 off my tab, sold 92',
  'I call 92, take 284 off my invoice', 'withdraw 284 | sold 92',
],{284:D,92:C},held);
check('give',[
  'Let Mei Lin take 284', 'Let Mei Lin have lot 284', '284 goes to Mei Lin',
  'move #284 to Mei Lin', 'pass my lot 284 to Mei Lin', 'hand 284 over to Mei Lin please',
  'lot 284 is yours, Mei Lin', '284 is for Mei Lin', 'Mei Lin may have my lot 284',
  'please transfer 284 to Mei Lin', 'giving my claim on 284 to Mei Lin',
],{284:[['Mei Lin','C']]},[claim(284)]);
check('no act',[
  'I wish I could nab 284', 'Someone scoop up lot 284', 'My brother should call 284',
  'I almost snagged 284 yesterday', 'Congrats whoever claimed 284', 'My aunt is nabbing 284',
  'I claimed lot 284 in the auction last week', 'Not claiming lot 284', 'Do not claim 284',
  'My friend claimed 284', 'I would have claimed 284 at the estate sale',
  'The backup charger for 284 looks new', 'I claimed 284 on CabinetCircle',
  'I nearly scooped up 284', 'If only I could grab lot 284', 'I am not claiming 284',
],{284:D},race);
check('mixed',[
  'sign me up for 92, backup 284 and 305', 'sold 92 | waitlist me on 284 and 305',
  'claim 92 / queue for 284 plus 305', 'next on 284 and 305, I call 92',
  'Nabbing 92 and backup 284, 305', 'claim 92; alternate buyer on 284 & 305',
  'backup 284 and 305 then claim 92', 'claim 92 backup 284 and 305',
],{92:C,284:B,305:B});
check('units',[
  'sold 92, I can pay in 284 minutes', 'claim 92, 284 cm is too tall',
  'mine 92, 284 dollars is my budget', 'nab 92, please ship to 28405',
  'claim 92, 284 x 305 will fit', 'claim 92, 284 inches is too wide',
  'sold 92, invoice me for $284.50', 'claim 92, that weighs 284 pounds',
],{92:C});
check('question',[
  'claim 92, is 284 still available?', 'can I see inside 284? snagging 92',
  'sold 92; is anyone in line for 284', 'who claimed 284? grab 92',
  'I call 92, shipping on 284?', 'is 284 solid wood? mine 92',
],{92:C},[],284);
check('long list',[
  'claim 1024 and 120045', 'mine 1024 plus 120045', '1024 and 120045 please',
  'Sign me up for lots 1024 and 120045', 'claim #1024, #120045',
],{1024:C,120045:C});
it.each(['sold 712','claim #712','I call lot 712','me for 712','BIN 712'])('clock %s',body=>{
  const r=probe([['張虹','claim 712',40],['Áine Ó Sé',body,0],['張红','backup 712',-10]],900);
  expect(r.queues).toEqual({712:[['Áine Ó Sé','C'],['張虹','C'],['張红','B']]});
});

it.each([
  ['3,175',3175], ['19,25',19.25], ['1,450.75',1450.75], ['$13.75',13.75], ['0',0],
  ['3 175',null], ['19.255',null], ['-19',null], ['text',null], ['999999999',999999999],
] as const)('amount %s',(s,want)=>expect(parsePrice(s)).toBe(want));
it.each([Infinity,NaN])('invalid amount %s',n=>expect(isValidPrice(n)).toBe(false));
it('flat shipping',()=>expect(flatShipping('$1,200')).toBe(1200));
it('typed tier',()=>expect(resolveShippingCharge({saleCharge:null,typed:17.25})).toBe(17.25));
it('unknown tier',()=>expect(resolveShippingCharge({saleCharge:null})).toBeNull());
it('pickup overrides both charges',()=>expect(resolveShippingCharge({saleCharge:1200,typed:17.25,pickup:true})).toBe(0));
