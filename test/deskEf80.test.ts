import { expect, it } from 'vitest';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const ben = 'Ben Cole';
const C = [[ana, 'C']];
const B = [[ana, 'B']];
const cases: [string, Post[], Record<number, string[][]>][] = [
  ['S9', [[ana, 'Grabbing 5, will Venmo you in the morning', 0]], {5:C}],
  ['S25', [[ana, 'Claim 5; if 17 falls through put me next', 0]], {5:C,17:B}],
  ['S44', [[ana, 'If only I could claim 3', 0]], {}],
  ['S45', [[ana, 'My sister should claim 9, she loves these', 0]], {}],
  ['S46', [[ana, 'Congrats whoever claimed 14', 0]], {}],
  ['S73', [[ana, '8 please and thank you', 0]], {8:C}],
  ['S74', [[ana, 'Grab 24', 0]], {24:C}],
  ['S80', [[ana, 'Second in line 7', 0]], {7:B}],
  ['S87', [[ana, 'Next up on 10 if it opens', 0]], {10:B}],
  ['S88', [[ana, 'Behind whoever got 14 please', 0]], {14:B}],
  ['Q31', [claim(6), [ana, 'Sorry typo, meant 9 not 6', 60]], {9:C}],
  ['Q32', [claim(10), claim(10,ben), [ana, 'oops wrong number, not 10, claim 11', 60]], {10:[[ben,'C']],11:C}],
];
it.each(cases)('A %s', (_, posts, expected) => {
  const result = probe(posts, 24);
  expect(result.queues).toEqual(expected);
  expect(result.unplaced).toEqual([]);
});

it.each([
  [3,'If only I could claim 3',false], [9,'My sister should claim 9, she loves these',false],
  [14,'Congrats whoever claimed 14',false], [8,'8 please and thank you',true], [24,'Grab 24',true],
] as const)('A contested %i %s', (lot, body, wins) => {
  expect(probe([[ana,body,0],claim(lot,ben)],24).queues).toEqual({[lot]:[...(wins?C:[]),[ben,'C']]});
});

it.each([
  ['S13',31,'Buy it now on #31'], ['S15',36,'Yes please, 36'],
  ['S26',11,'Grabbing 11 before anyone else does'], ['S27',24,'Snagging lot 24'],
  ['S57',16,'Not passing on 16, claim'],
] as const)('B %s', (_,lot,body) => {
  const r = probe([[ana,body,0],[bea,'sold '+lot,30]],40);
  expect(r.queues).toEqual({[lot]:[...C,[bea,'C']]});
  expect(r.unplaced).toEqual([]);
});
it.each([
  ['S102',8,'Behind whoever got 8 please'], ['S106',37,'If the winner passes on 37, me please'],
] as const)('B %s', (_,lot,body) => {
  const r = probe([[bea,'claim '+lot,0],[ana,body,30],[bea,'release '+lot,60]],40);
  expect(r.queues).toEqual({[lot]:B});
  expect(r.unplaced).toEqual([]);
});
it.each([
  ['S116',34,'Scratch lot 34 for me'], ['S118',25,'Take 25 off my tab please'],
  ['confirmation',25,'Take lot 25 off my box'],
] as const)('B %s', (_,lot,body) => {
  const r = probe([claim(lot),claim(lot,bea),[ana,body,60]],40);
  expect(r.queues).toEqual({[lot]:[[bea,'C']]});
  expect(r.lots.find(l=>l.lot===lot)?.released.map(c=>c.author)).toEqual([ana]);
});

// Boundary checks beyond the desk examples.
it.each([
  'Nora claimed 19', 'My older sister claimed 19', 'I heard someone claimed 19',
  'The buyer could grab 19', 'Somebody should be claiming 19',
  'If only we could snag 19', 'My cousin is going to take 19',
  'I almost grabbed 19', 'Congrats to the buyer who claimed 19',
  'grab 19 inches of ribbon', 'snag 19 dollars', 'grab 19 boxes',
])('reports and measures %s', body => {
  expect(probe([[ana,body,0],claim(19,bea)]).queues).toEqual({19:[[bea,'C']]});
});
it.each(['Grab 19 off my tab', 'Please take 19 off my tab for me tonight', 'take 19 off of my list thank you', 'drop 19 from my box please'])('removal %s',body=>{
  const r = probe([claim(19),claim(19,bea),[ana,body,60]]);
  expect(r.queues).toEqual({19:[[bea,'C']]});
});
it.each(['If only I could grab 19, I will grab 21', 'my cousin should claim 19; snag 21', 'Congrats whoever got 19, grab 21'])('separate present act %s',body=>{
  expect(probe([[ana,body,0]]).queues).toEqual({21:C});
});
it.each(['Put me second in line for 81', 'Next up for #80', 'Behind whoever got 82'])('no matching lot %s',body=>{
  const r=probe([[ana,body,0]],40,21);
  expect(r.queues).toEqual({});
  expect(r.unplaced.map(c=>c.body)).toEqual([body]);
});
