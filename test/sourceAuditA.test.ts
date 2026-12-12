import { expect, it } from 'vitest';
import { probe, type Post } from './saleProbe';

const cases: [string, Post[], Record<string, string[][]>][] = [
  ["S7", [["Ana Reed", "I do not want to miss 8 this time, claiming it now", 0]], {"8": [["Ana Reed", "C"]]}],
  ["S10", [["Ana Reed", "Me for lot 17, can pay in full tonight after dinner", 0]], {"17": [["Ana Reed", "C"]]}],
  ["S12", [["Ana Reed", "I am not passing on 10, that one is coming home with me", 0]], {"10": [["Ana Reed", "C"]]}],
  ["S20", [["Ana Reed", "I will buy 16, can I pay half tonight and half Friday", 0]], {"16": [["Ana Reed", "C"]]}],
  ["S24", [["Ana Reed", "Lot 22 to me please, I will pay before the deadline", 0]], {"22": [["Ana Reed", "C"]]}],
  ["S26", [["Ana Reed", "7 please!!", 0]], {"7": [["Ana Reed", "C"]]}],
  ["S28", [["Ana Reed", "CLAIM!!! 11!!!", 0]], {"11": [["Ana Reed", "C"]]}],
  ["S29", [["Ana Reed", "bin 6", 0]], {"6": [["Ana Reed", "C"]]}],
  ["S31", [["Ana Reed", "me 8 🙋", 0]], {"8": [["Ana Reed", "C"]]}],
  ["S32", [["Ana Reed", "✋ lot 15", 0]], {"15": [["Ana Reed", "C"]]}],
  ["S33", [["Ana Reed", "3 me please", 0]], {"3": [["Ana Reed", "C"]]}],
  ["S34", [["Ana Reed", "mineee 17", 0]], {"17": [["Ana Reed", "C"]]}],
  ["S36", [["Ana Reed", "10!", 0]], {"10": [["Ana Reed", "C"]]}],
  ["S37", [["Ana Reed", "lot 12 pls", 0]], {"12": [["Ana Reed", "C"]]}],
  ["S40", [["Ana Reed", "yes please 14", 0]], {"14": [["Ana Reed", "C"]]}],
  ["S42", [["Ana Reed", "claimm 20", 0]], {"20": [["Ana Reed", "C"]]}],
  ["S43", [["Ana Reed", "🙋‍♀️ 21", 0]], {"21": [["Ana Reed", "C"]]}],
  ["S49", [["Ana Reed", "Lots 16 and 18 to me please", 0]], {"16": [["Ana Reed", "C"]], "18": [["Ana Reed", "C"]]}],
  ["S59", [["Ana Reed", "Lot 17 please, $30 is a steal", 0]], {"17": [["Ana Reed", "C"]]}],
  ["S73", [["Ana Reed", "Put me next in line for 4", 0]], {"4": [["Ana Reed", "B"]]}],
  ["S74", [["Ana Reed", "Alternate on 11 if it falls through", 0]], {"11": [["Ana Reed", "B"]]}],
  ["S75", [["Ana Reed", "Second for 6 please", 0]], {"6": [["Ana Reed", "B"]]}],
  ["S76", [["Ana Reed", "If the winner passes, me for 13", 0]], {"13": [["Ana Reed", "B"]]}],
  ["S80", [["Ana Reed", "I will be backup on 17 and 5", 0]], {"5": [["Ana Reed", "B"]], "17": [["Ana Reed", "B"]]}],
  ["S81", [["Ana Reed", "Queue me behind whoever got 10", 0]], {"10": [["Ana Reed", "B"]]}],
  ["S82", [["Ana Reed", "In line for 12 if it opens up", 0]], {"12": [["Ana Reed", "B"]]}],
  ["S91", [["Ana Reed", "Backup 3 and 5, claim 8", 0]], {"3": [["Ana Reed", "B"]], "5": [["Ana Reed", "B"]], "8": [["Ana Reed", "C"]]}],
  ["S101", [["Ana Reed", "I claim 13; if 16 falls through I am next", 0]], {"13": [["Ana Reed", "C"]], "16": [["Ana Reed", "B"]]}],
  ["S102", [["Ana Reed", "Sold 8 to me, alternate on 19", 0]], {"8": [["Ana Reed", "C"]], "19": [["Ana Reed", "B"]]}],
  ["S113", [["Ana Reed", "I wish I could claim 15 but my shelves are full", 0]], {}],
  ["S117", [["Ana Reed", "Someone claim 10 before I do something silly", 0]], {}],
  ["S125", [["Ana Reed", "I almost claimed 21, congrats to whoever got it", 0]], {}],
  ["Q18", [["Ana Reed", "Claim 4", 0], ["Ben Cole", "Claim 9", 30], ["Ana Reed", "Release 4 and claim 9", 60]], {"9": [["Ben Cole", "C"], ["Ana Reed", "C"]]}],
  ["Q19", [["Ana Reed", "Claim 4", 0], ["Ana Reed", "Claim 9 and release 4", 60]], {"9": [["Ana Reed", "C"]]}],
  ["Q20", [["Ana Reed", "Next on 7", 0], ["Ben Cole", "Claim 7", 30], ["Ana Reed", "Remove me from backup on 7", 60]], {"7": [["Ben Cole", "C"]]}],
  ["Q22", [["Ana Reed", "Claim 7", 0], ["Ana Reed", "Withdraw 7, sorry about that", 60]], {}],
  ["Q28", [["Ana Reed", "Claim 7", 0], ["Ben Cole", "Claim 7", 60], ["Ana Reed", "Ben Cole can have my lot 7", 120]], {"7": [["Ben Cole", "C"]]}],
  ["Q29", [["Ana Reed", "Claim 7", 0], ["Ben Cole", "Nice plant", 60], ["Ana Reed", "Please transfer lot 7 to Ben Cole", 120]], {"7": [["Ben Cole", "C"]]}],
  ["Q30", [["Ana Reed", "Claim 7", 0], ["Cy Diaz", "Claim 7", 30], ["Ana Reed", "Give my lot 7 to Ben Cole please", 60]], {"7": [["Ben Cole", "C"], ["Cy Diaz", "C"]]}],
  ["Q50", [["Ana Reed", "I wish I could claim 7", 0], ["Ben Cole", "Claim 7", 60]], {"7": [["Ben Cole", "C"]]}],
];
it.each(cases)('A %s', (_, posts, expected) => {
  const report = probe(posts, 24);
  expect(report.queues).toEqual(expected);
  expect(report.unplaced).toEqual([]);
});
