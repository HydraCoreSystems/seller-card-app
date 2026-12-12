import { expect, it } from 'vitest';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const C = [[ana, 'C']];
const R = [[bea, 'C']];
const rows: [string, Post[], Record<number, string[][]>][] = [
  ["S11", [["Ana Reed", "I can't pass up 67, claim", 0]], {"67": [["Ana Reed", "C"]]}],
  ["S12", [["Ana Reed", "Not letting 92 go, claim it", 0]], {"92": [["Ana Reed", "C"]]}],
  ["S15", [["Ana Reed", "I do not want to miss 58, sold", 0]], {"58": [["Ana Reed", "C"]]}],
  ["S53", [["Ana Reed", "Snagging 176 before it goes", 0]], {"176": [["Ana Reed", "C"]]}],
  ["S62", [["Ana Reed", "Thank you, 90 please", 0]], {"90": [["Ana Reed", "C"]]}],
  ["S86", [["Ana Reed", "If they do not pay for 174, I am in", 0]], {"174": [["Ana Reed", "B"]]}],
  ["S100", [["Ana Reed", "Take 136 off my invoice", 0]], {}],
  ["S154", [["Ana Reed", "That one, 60, mine", 0]], {"60": [["Ana Reed", "C"]]}],
  ["S163", [["Ana Reed", "Sold: 157", 0]], {"157": [["Ana Reed", "C"]]}],
  ["Q16", [["Ana Reed", "Claim 125", 0], ["Ben Cole", "Claim 125", 30], ["Ana Reed", "125 is back up for grabs, sorry", 60]], {"125": [["Ben Cole", "C"]]}],
  ["Q21", [["Ana Reed", "Claim 143", 0], ["Ben Cole", "Claim 143", 30], ["Ana Reed", "Fat fingers, that should be 144 not 143", 60]], {"143": [["Ben Cole", "C"]], "144": [["Ana Reed", "C"]]}],
  ["Q23", [["Ana Reed", "Claim 155", 0], ["Ana Reed", "Correction, I meant lot 156", 60]], {"156": [["Ana Reed", "C"]]}],
  ["Q26", [["Ben Cole", "Hi everyone", -60], ["Ana Reed", "Claim 59", 0], ["Ana Reed", "Let Ben Cole have 59", 60]], {"59": [["Ben Cole", "C"]]}],
  ["Q28", [["Ben Cole", "Hi", -60], ["Ana Reed", "Claim 71", 0], ["Ana Reed", "71 goes to Ben Cole", 60]], {"71": [["Ben Cole", "C"]]}],
  ["Q50", [["Ana Reed", "Claim 167", 0], ["Ben Cole", "Claim 167", 30], ["Ana Reed", "Take 167 off my invoice and claim 168", 60]], {"167": [["Ben Cole", "C"]], "168": [["Ana Reed", "C"]]}],
];
it.each(rows)('A %s', (id, posts, expected) => {
  const r = probe(posts, 180);
  expect(r.queues).toEqual(expected);
  if (id === 'S100') expect(r.unplaced.map(c => c.body)).toEqual([posts[0][1]]);
  else expect(r.unplaced).toEqual([]);
});

it.each([
  ["Oh yes, lot 86 please", 86],
  ["I am in for number 93", 93],
  ["Sign me up for lot 176", 176],
  ["Put my name on 121 please", 121],
  ["Write me down for lot 64", 64],
  ["Add me for #239", 239],
  ["Nabbing lot 107 before it vanishes", 107],
  ["Scooping up 185 right now", 185],
  ["I call lot 78", 78],
  ["Calling dibs on number 202", 202],
  ["I'll have lot 99 please", 99],
  ["Number 88 to my box please", 88],
  ["Box up lot 124 for me", 124],
  ["Tuck 196 in with my others please", 196],
  ["Set lot 71 aside for me please", 71],
  ["That 167 is coming home with me", 167],
  ["Not letting 239 slip away, claim", 239],
] as const)('B claim %s', (body, lot) => {
  const r = probe([[ana, body, 0], [bea, 'sold '+lot, 30]], 250);
  expect(r.queues).toEqual({[lot]: [...C, ...R]});
  expect(r.unplaced).toEqual([]);
});
it.each([
  ["Put me right behind the winner on 118", 118],
  ["If she backs out on lot 86, I am in", 86],
  ["If the buyer changes her mind on 154, next please", 154],
  ["Should 93 open back up, put me next", 93],
  ["Waitlist me on number 176", 176],
  ["Backup spot on 185, thank you", 185],
  ["Queue for 78 and 202 please", 78, 202],
  ["Behind the current claim on 57 please", 57],
  ["Alternate buyer for 219 right here", 219],
  ["Waiting in the wings for lot 172", 172],
] as const)('B queue %s', (body, ...lots) => {
  const posts: Post[] = lots.map(lot => [bea, 'Claim '+lot, 0]);
  posts.push([ana, body, 30], ...lots.map((lot): Post => [bea, 'release '+lot, 60]));
  const r = probe(posts, 250);
  expect(r.queues).toEqual(Object.fromEntries(lots.map(lot => [lot, [[ana,'B']]])));
  expect(r.unplaced).toEqual([]);
});
it.each([
  ["Knock lot 142 off my invoice please", 142],
  ["Erase 118 from my tab, sorry", 118],
  ["Remove number 93 from my invoice", 93],
  ["Letting lot 64 back into the pool", 64],
  ["Putting 239 back, budget says no", 239],
  ["Backing out of 185, so sorry", 185],
  ["Freeing up 57 for the next person", 57],
  ["Sorry, 99 is back up for grabs from me", 99],
  ["Take 71 off my invoice and sold 158", 71, 158],
  ["Sold 158, take 71 off my invoice", 71, 158],
] as const)('B withdrawal %s', (body, lot, also?: number) => {
  const r = probe([claim(lot), claim(lot,bea), [ana,body,60]],250);
  expect(r.queues).toEqual({[lot]: R, ...(also ? {[also]: C} : {})});
  expect(r.lots.find(l=>l.lot===lot)?.released.map(c=>c.author)).toEqual([ana]);
});
const corrections = [
  ["Correction, claim 86 instead of 68", 68, 86],
  ["Oops wrong number, 154 please not 145", 145, 154],
  ["I meant to claim 78, ignore my 87", 87, 78],
] as const;
it.each(corrections)('B fresh correction %s', (body, _, replacement) => {
  const r = probe([[ana,body,60]],250);
  expect(r.queues).toEqual({[replacement]: C});
  expect(r.unplaced.map(c=>c.body)).toEqual([body]);
});
it.each(corrections)('B correction %s', (body, old, replacement) => {
  const r = probe([claim(old),claim(old,bea),[ana,body,60]],250);
  expect(r.queues).toEqual({[old]: R, [replacement]: C});
  expect(r.unplaced).toEqual([]);
});

it.each([
  ['please move lot 107 to Rosa Diaz', 107],
  ['lot 185 is yours, Rosa Diaz', 185],
  ['handing lot 78 over to Rosa Diaz', 78],
] as const)('B transfer %s', (body,lot) => {
  const posts: Post[] = [claim(lot), [ana,body,60]];
  if (lot === 185) posts.unshift(['Rosa Diaz','Hi',-30]);
  expect(probe(posts,250).queues).toEqual({[lot]:[['Rosa Diaz','C']]});
});

// Further boundaries, independent of the audit totals.
it.each([
  "Can't pass up 1109, sold; backup 256",
  'backup 256; sold: 1109',
  'I do not want to miss 1109, claim / backup 256',
  'claim 1109 | waitlist me for 256',
  'I call 1109 and queue for 256',
  'take 1109, backup: 256',
])('independent objects %s', body => {
  expect(probe([[ana,body,0]],2000).queues).toEqual({1109:C,256:[[ana,'B']]});
});
it('resolves a sole earlier claim at correction time even with a later purchase pasted first', () => {
  const r = probe([[ana,'sold 1800',90],[ana,'Correction, I meant 1444',60],claim(1555,bea),claim(1555)],2000);
  expect(r.queues).toEqual({1555:R,1444:C,1800:C});
  expect(r.lots.find(l=>l.lot===1555)?.released.map(c=>c.author)).toEqual([ana]);
  expect(r.unplaced).toEqual([]);
});
it('preserves both prior lots and surfaces a correction with no unique source', () => {
  const body = 'Correction, I meant 1444';
  const r = probe([claim(1001), claim(1002), [ana,body,60]],2000);
  expect(r.queues).toEqual({1001:C,1002:C,1444:C});
  expect(r.unplaced.map(c=>c.body)).toEqual([body]);
});
it('does not manufacture a transfer from a non-holder',()=>{
  const r=probe([claim(1540,bea),[ana,'1540 goes to Eli Green',80]],2000);
  expect(r.queues).toEqual({1540:R});
  expect(r.unplaced.map(c=>c.author)).toEqual([ana]);
});
it.each(['claim 9007199254740993','claim lot 9007199254740993','claim #9007199254740993'])('never rounds a lot onto a different listing %s',body=>{
  const r=probe([[ana,body,0]],Number.MAX_SAFE_INTEGER,1234);
  expect(r.queues).toEqual({});
  expect(r.unplaced.map(c=>c.body)).toEqual([body]);
});
it('keeps long ranges and bare numbers whole',()=>{
  const r=probe([[ana,'claim 12001-12003 and 123456789012345',0]],Number.MAX_SAFE_INTEGER);
  expect(r.queues).toEqual({12001:C,12002:C,12003:C,123456789012345:C});
});
