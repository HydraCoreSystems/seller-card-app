import { it, expect } from 'vitest';
import { ana, bea, claim, probe } from './saleProbe';

const C = [[ana, 'C']];
const B = [[ana, 'B']];
const R = [[bea, 'C']];
function singles(lot: number, kind: 'buy' | 'queue' | 'release' | 'talk' | 'ask', lines: string[]) {
  it.each(lines)(kind + ' %s', body => {
    const result = probe([...(kind === 'release' ? [claim(lot), claim(lot, bea)] : []), [ana, body, 55]], 500);
    const queue = { buy: C, queue: B, release: R, talk: null, ask: null }[kind];
    expect(result.queues).toEqual(queue ? { [lot]: queue } : {});
    if (kind === 'ask') expect(result.lots.find(l => l.lot === lot)?.others.map(c => c.body)).toContain(body);
  });
}

singles(347, 'buy', [
  'That speckled beauty at 347, sold', '347 looks amazing, mine', 'Claim, the striped one marked 347',
  'I have been searching for 347 forever, dibs', 'The 347 fern, sold please', '347 by the window, mine',
  'I adore 347, claim it', 'That bright yellow 347, sold to me', 'For $42 I love 347, claim',
  'Cannot walk away from 347, dibs', 'I circled 347 earlier, sold', 'Claim lot 347, will pay in 48 hours',
  'I will Venmo for 347 tonight, sold', 'Buying 347, paycheck tomorrow', 'Mine 347, PayPal ready',
  '347 is mine please', '🌵 347 mine 🌵', 'Yes please, lot 347', 'Yep #347 please', 'My name for lot 347',
  'Claim 347 and I will pay shipping', 'Reserve #347 for me', 'Bag 347 for us', 'Pack lot 347 with my order please',
  'Toss 347 into my box', 'Put 347 on my invoice please', 'Stick 347 in my basket', 'Mark lot 347 sold to me',
  'I choose the 347', 'I will have the lot 347', 'Snatching 347 for me', 'Ring up lot 347 for me please',
  '347 coming home with me', 'Home with me, 347', '347, coming to my house please', 'Choosing #347',
]);
singles(68, 'buy', [
  'Claim 68 for $19', 'Sold lot 68 Venmo tonight', 'Mine #68, paid by Friday', 'I will take 68, invoice me',
  'Please add 68 to my tab', 'Box up 68 for me', 'I want 68, can pay now', 'Grab 68 for me please',
  '68 for me thanks', '68 please and thank you!', 'Put me down for #68', '🙋🏾 68 please', 'Yes 68 thanks',
  'Me for #68', 'Sold, that pretty 68', 'The 68 with stripes, claim', 'Dibs on 68, shipping to 02139',
  'Please and thank you, #68', 'I need 68, send invoice', '68 is stunning, sold please', 'I am taking home lot 68',
  'Claim #68, will pick up at 6 pm', '68 mine, paying in 2 hours', 'BIN on #68', 'Snagging 68 before lunch',
  'Count me in for 68', 'Claim 68, need a 4 inch pot', 'I will take lot 68 please', 'Bag lot 68 for me please',
  'Taking 68, Zelle works', 'Hold 68 for me, sold', 'Reserve 68 for us', 'I call dibs on 68', 'YEP 68',
]);
singles(284, 'queue', [
  'Directly behind whoever got 284', 'Runner up for lot 284', 'Backup buyer here on 284', 'Next in line if 284 frees up',
  'If 284 opens up, I want it', 'If 284 comes back, put me next', 'When 284 becomes available, me please',
  'Should the winner pass on 284, I will take it', 'If they never pay for 284, count me in',
  'If no payment for 284, me next', 'Lot 284, if it frees up, me', 'If the buyer drops 284, I am in',
  'If she changes her mind about 284, I want it', 'If 284 falls through, put me in', 'Backup on #284 please',
  'Line me up behind them for 284', 'Next up on 284 please', 'Second in line on 284', 'Queue me for lot 284',
  'Right behind the winner on 284', 'If payment never lands on 284, me please', 'Next on lot 284, can pay now',
]);
singles(93, 'release', [
  'Take 93 off what I owe please', '93 off our invoice', 'Take lot 93 out of my basket', 'Remove 93 from our carton',
  '93 off mine please', 'Do not invoice me for lot 93', 'I have to let 93 go', 'I need to let lot 93 go please',
  'I am out on lot 93', '93 is available again from me', '93 back to the group', 'Putting lot 93 back out there',
  'Free lot 93 up for someone else', '93 is back up for grabs', 'Withdraw 93 please', 'Scratch 93 for me',
  'Please release #93', 'Knock 93 off my bill', 'Cancel 93 for me', 'Give up 93', 'I cannot take 93',
  'Drop 93 from my shopping list', 'Pull 93 off our tab', 'Take 93 off my total', 'I am backing out of 93',
]);
singles(74, 'talk', [
  'Next sale I may claim 74', 'If I had the cash I would grab 74', 'If I had space, I would take 74',
  'Next auction I might buy 74', 'I almost claimed 74 today', 'My sister should buy 74', 'Congrats whoever claimed 74',
  'I wish I could claim 74', 'She will take 74', 'They claimed 74', 'I claimed 74 last sale', 'I nearly grabbed 74',
  'If only I could snag 74', 'He might claim 74', 'I might take 74 next sale', 'Will pay in 74 hours',
  'My invoice is $74', 'Shipping is 74 dollars', 'I have 74 plants', 'Claim $74', 'Mine in 74 hours',
  'If I had room I would choose 74', 'Next sale I might reserve 74 for me', 'She is buying 74',
]);
singles(312, 'ask', [
  '312, is that rooted?', 'Lot 312, does it ship?', 'Is #312 still available?', '312?', 'Can I claim 312?',
  'Who got 312?', 'Is 312 sold?', '312, how tall is it?', 'Any more of lot 312?', 'How much is lot 312?',
]);

it.each(['I typed 72, meant 327', 'Switch my claim from 72 to 327', 'Correction 327, release 72',
  'Sorry typo, I meant 327 not 72', 'My mistake, claim 327 in place of 72', 'That should have been 327 rather than 72',
  'Fat fingers, 327 is right, 72 is wrong', 'Wrong digits, I wanted 327 not 72',
])('repair %s', body => {
  expect(probe([[ana, body, 50], claim(72), claim(72, bea), claim(327, bea), claim(83)], 500).queues)
    .toEqual({ 72: R, 83: C, 327: [...R, ...C] });
});
it.each(['Passing 148 along to Léa Núñez', 'Assign 148 to Léa Núñez', '148 should go to Léa Núñez',
  'Léa Núñez, 148 is yours', 'Handing lot 148 across to Léa Núñez', 'Let Léa Núñez have 148',
])('assign %s', body => {
  expect(probe([['Léa Núñez', 'Hi', -3], claim(148), [ana, body, 28]], 500).queues).toEqual({ 148: [['Léa Núñez', 'C']] });
});
it.each(['Claim 89, backup 129 and 130', 'Claim 89 / next on 129 and 130', 'Backup 129 and 130 | claim 89',
  'Claim 89 and backup 129 and 130', 'Next on 129 and 130; sold 89',
])('mixed %s', body => {
  expect(probe([[ana, body, 1]], 500).queues).toEqual({ 89: C, 129: B, 130: B });
});
