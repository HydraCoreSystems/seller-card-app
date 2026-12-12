import { expect, it } from 'vitest';
import { ana, bea, claim, probe, type Post } from './saleProbe';

const C = [[ana, 'C']];
const B = [[ana, 'B']];
const other = [[bea, 'C']];
function check(bodies: string[], expected: Record<number, string[][]>, before: Post[] = [], after: Post[] = []) {
  it.each(bodies)('B %s', body => {
    const r = probe([...before, [ana, body, 60], ...after]);
    expect(r.queues).toEqual(expected);
    expect(r.unplaced).toEqual([]);
  });
}
check(['Claim 14 / backup 9','Claim 14 | backup 9','Claim 14 backup 9'], {14:C,9:B});
check(['Claim 14 / backup 9'], {14:[...C,...other],9:B}, [], [[bea,'Claim 14',90]]);
check(['release 2, backup 3 and 4'], {3:B,4:B}, [claim(2)]);
check(['release 2, backup 3 and 4'], {3:C,4:C}, [claim(2),claim(3),claim(4)]);
check(['claim 2, backup 3 and 4'], {2:C,3:B,4:B});
check(['claim 14, backup 9 and 10','backup 9 and 10, claim 14'], {14:C,9:B,10:B});
for (const [lot, body] of [
  [18,'Wish I could claim 18'], [5,'Almost claimed 5 lol'], [14,'I claimed one like this last sale, lot 14 is great'],
] as const) check([body], {[lot]:other}, [], [[bea,'sold '+lot,90]]);
check(['14 please!','14!','Lot 14','14 pls','Me 14','14 please, I get paid Thursday','Lot 14!! 🙋'], {14:C});
check(['Lots 14 and 16 please'], {14:C,16:C});
for (const [lot, body] of [
  [18,'Lot 18 for me pls'], [11,'🙋‍♀️ 11'], [26,'BIN 26'], [5,'Buy it now lot 5'], [31,'me on 31'],
  [13,'yes please lot 13'], [24,'count me in for lot 24'], [10,'put lot 10 on my tab'],
  [15,'add 15 to my box please'], [9,'9 🙋'], [21,'✋ lot 21'], [23,'23!!'], [12,'claimmm 12'],
  [3,'sooold lot 3'], [12,'lot twelve mine'], [9,'claim lot nine'],
] as const) check([body], {[lot]:C});
it.each(['14 please!', '14!', '14 pls', 'Me 14', '🙋', '🙋 14', 'yes please', 'BIN', 'me!', 'please!', '✋', 'count me in'])('section %s', body => {
  expect(probe([[ana,body,0],[bea,'sold',30]],36,14).queues).toEqual({14:[...C,...other]});
});
for (const [lot, body] of [
  [12,'Letting 12 go'],[11,'Drop lot 11 from my tab'],[22,"Sorry, can't take 22 after all"],
  [8,'Remove me from 8'],[26,'Giving up 26'],
] as const) check([body], {[lot]:other}, [claim(lot),claim(lot,bea)]);
check(["I'll take 7, let 6 go","Let 6 go, I'll take 7"], {7:C}, [claim(6)]);
check(['Scratch 9, claim 10'], {10:C}, [claim(9)]);
check(['oops not 14, claim 15'], {14:other,15:C}, [claim(14)], [[bea,'Claim 14',90]]);
check(['Meant 18, not 19'], {18:C}, [claim(19)]);
check(['giving my claim on lot 20 to Rosa Diaz'], {20:[['Rosa Diaz','C']]}, [claim(20)]);
for (const [lot,body] of [[18,'NIL 18'],[22,'Waiting list 22'],[8,'If the winner passes, me on 8'],[20,'queue me for 20']] as const)
  check([body], {[lot]:B});
it.each([
  [14,'Is 14 still available?'],[7,'Can I see the back of 7?'],[18,'Does 18 come with the pot?'],
  [5,'Is anyone backup on 5?'],[11,'Shipping on 11?'],[21,'Claim 20, is 21 still available?'],[21,'Is 21 available? Claim 20 anyway'],
] as const)('question on %i %s', (lot,body) => {
  const r = probe([[ana,body,0]]);
  expect(r.queues).toEqual(lot===21 ? {20:C} : {});
  expect(r.lots.find(l=>l.lot===lot)?.others.map(c=>c.body)).toEqual([body]);
});
