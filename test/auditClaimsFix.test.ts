import { describe, expect, it } from 'vitest';
import { buyerHistory, buyerKey } from '../src/core/buyers';
import { readClaims } from '../src/core/claimReport';
import { lotsNamed, trackComments, type ThreadComment } from '../src/core/claims';
import { EMPTY_DRAFT, readIntake } from '../src/core/intake';
import { saleMoney } from '../src/core/profit';
import { nameKey } from '../src/core/records';
import { seasonTotals } from '../src/core/season';
import type { Profile, Sale, SaleRecord } from '../src/core/types';

/*
 * The December 11, 2026 audit cases for claim intake and queue construction, as real assertions, with the
 * neighbouring cases each fix has to keep right. The hard rule under every one: claims strictly by arrival,
 * the first claim wins because the clock says so, never a tie and never seller judgment.
 */

const c = (index: number, author: string, body: string, timeHint: string | null = null): ThreadComment => ({
  index,
  author,
  body,
  timeHint,
  fromSeller: false,
  parent: null,
});
const report = (cs: ThreadComment[], maxLot = 30) => trackComments(cs, { maxLot });
const lot = (cs: ThreadComment[], n = 3, maxLot = 30) => report(cs, maxLot).lots.find((l) => l.lot === n)!;
const queue = (cs: ThreadComment[], n = 3) => lot(cs, n).queue.map((x) => [x.author, x.kind]);
const againstBo = (body: string) => queue([c(0, 'Ann A', body), c(1, 'Bo B', 'claim lot 3')]);

describe('intent by clause, not by any word anywhere', () => {
  it('keeps the audit clear claims as claims, and the first of them wins', () => {
    for (const body of [
      'I do not want to miss it, claim lot 3',
      'Claim lot 3, I can pay next Friday',
      'Claim lot 3, could not pass this up',
      'Claim lot 3, next day shipping please',
    ]) {
      expect(againstBo(body), body).toEqual([
        ['Ann A', 'claim'],
        ['Bo B', 'claim'],
      ]);
    }
  });

  it('reads the same shapes said other ways', () => {
    for (const body of [
      "Couldn't pass this up, sold lot 3",
      'Claim lot 3, see you next sale',
      'Claim lot 3, I will pay next week',
      "Don't cancel my claim lot 3",
      'Not a backup, claim lot 3',
      'Claim lot 3, no backup needed',
      "Can't wait to claim lot 3",
      'Never mind the price, claim lot 3',
      'I do not want to lose this one. Mine lot 3',
      'Sold lot 3, if you have at least insulation! Maybe a heat pack?',
      'That lot 3 is so pretty, dibs',
    ]) {
      expect(againstBo(body)[0], body).toEqual(['Ann A', 'claim']);
    }
  });

  it('leaves conditional claims exactly as they behaved before, pending a ruling', () => {
    // Verified against the shipped function before this fix: both counted as claims.
    expect(againstBo('claim lot 3 if shipping is free')[0]).toEqual(['Ann A', 'claim']);
    expect(againstBo('claim lot 3 if Jane passes')[0]).toEqual(['Ann A', 'claim']);
    expect(report([c(0, 'Ann A', 'claim if Jane passes')]).unplaced.map((x) => x.author)).toEqual(['Ann A']);
  });

  it('still takes every genuine release word as a take back', () => {
    for (const body of [
      'release lot 3',
      'release my claim lot 3',
      'unclaim lot 3',
      'never mind lot 3',
      'nvm lot 3',
      'cancel lot 3',
      'cancelled lot 3',
      'pass lot 3',
      'passing on lot 3',
      "I'll pass on lot 3",
      'sorry, I pass lot 3',
      "I don't want lot 3",
      'Do not want this one, lot 3',
      'Wrote sold on the wrong one, lot 3. Sorry! Do not want this one.',
      'I claimed lot 3 by mistake, release it',
    ]) {
      const r = lot([c(0, 'Ann A', 'claim lot 3'), c(1, 'Ann A', body), c(2, 'Bo B', 'claim lot 3')]);
      expect(r.queue.map((x) => x.author), body).toEqual(['Bo B']);
      expect(r.released.map((x) => x.author), body).toEqual(['Ann A']);
    }
  });

  it('still takes every genuine backup word as a backup, behind any claim', () => {
    for (const body of [
      'next lot 3',
      'next please, lot 3',
      'backup lot 3',
      'back up lot 3',
      'next sold lot 3',
      'sold next lot 3',
      'next, sold lot 3',
      'put me next for lot 3',
      'next in line for lot 3',
      'I am next for lot 3',
      'backup if they cancel lot 3',
      'next if she releases lot 3',
    ]) {
      expect(againstBo(body), body).toEqual([
        ['Bo B', 'claim'],
        ['Ann A', 'backup'],
      ]);
    }
  });

  it('lets the last genuine act in one comment be its act', () => {
    expect(queue([c(0, 'Ann A', 'claim lot 3, actually never mind'), c(1, 'Bo B', 'claim lot 3')])).toEqual([['Bo B', 'claim']]);
    expect(againstBo('never mind, claim lot 3')[0]).toEqual(['Ann A', 'claim']);
    expect(againstBo('next, actually claim lot 3')[0]).toEqual(['Ann A', 'claim']);
  });
});

describe('questions never claim', () => {
  it('puts the audit question in others under its lot, ahead of nobody', () => {
    const r = lot([c(0, 'Ann A', 'Is lot 3 sold?'), c(1, 'Bo B', 'claim lot 3')]);
    expect(r.queue.map((x) => x.author)).toEqual(['Bo B']);
    expect(r.others.map((x) => [x.author, x.body])).toEqual([['Ann A', 'Is lot 3 sold?']]);
  });

  it('claims nothing for a question said any way, with or without its mark', () => {
    for (const body of [
      'Is lot 3 sold',
      'Can I claim lot 3?',
      'can I claim lot 3',
      'Who claimed lot 3?',
      'That lot 3 sold?',
      'Any more of lot 3?',
      'Has lot 3 sold yet',
      'What about lot 3, is it mine?',
    ]) {
      const r = lot([c(0, 'Ann A', body), c(1, 'Bo B', 'claim lot 3')]);
      expect(r.queue.map((x) => x.author), body).toEqual(['Bo B']);
      expect(r.others.map((x) => x.author), body).toEqual(['Ann A']);
    }
  });

  it('still claims on an unmistakable claim clause beside a question', () => {
    expect(againstBo('Is lot 3 still available? Claim lot 3')[0]).toEqual(['Ann A', 'claim']);
    expect(againstBo('Claim lot 3, can you ship next day?')[0]).toEqual(['Ann A', 'claim']);
    expect(againstBo('What is shipping? Mine lot 3')[0]).toEqual(['Ann A', 'claim']);
    expect(againstBo('Is lot 3 sold? Claim')[0]).toEqual(['Ann A', 'claim']);
  });

  it('does not claim the lot only asked about beside the lot that is claimed', () => {
    const r = report([c(0, 'Ann A', 'Is lot 3 sold? Claim lot 4')]);
    expect(r.lots.filter((l) => l.queue.length).map((l) => [l.lot, l.queue[0].author])).toEqual([[4, 'Ann A']]);
  });
});

describe('lot lists only', () => {
  it('reads the audit cases exactly', () => {
    expect(lotsNamed('claim 3, will pay in 24 hours', 30)).toEqual([3]);
    expect(lotsNamed('claim 3, love a 2 inch pot', 30)).toEqual([3]);
    expect(lotsNamed('claim lot 3 and 4', 30)).toEqual([3, 4]);
  });

  it('keeps the lot reading that already worked', () => {
    expect(lotsNamed('claim 3 and 7')).toEqual([3, 7]);
    expect(lotsNamed('claim #5')).toEqual([5]);
    expect(lotsNamed('12')).toEqual([12]);
    expect(lotsNamed('claim, would you take $20')).toEqual([]);
    expect(lotsNamed('claim 30', 20)).toEqual([]);
    expect(lotsNamed('Lot 5 mine', 30)).toEqual([5]);
  });

  it('continues a real list and stops at sizes, counts, prices and times', () => {
    expect(lotsNamed('claim lots 3, 4 and 5', 30)).toEqual([3, 4, 5]);
    expect(lotsNamed('claim #3, #4', 30)).toEqual([3, 4]);
    expect(lotsNamed('claim 3,4,5', 30)).toEqual([3, 4, 5]);
    expect(lotsNamed('claim 3, 4, will pay in 24 hours', 30)).toEqual([3, 4]);
    expect(lotsNamed('claim lot 3, will pay in 24 hours', 30)).toEqual([3]);
    expect(lotsNamed('claim 3 & 4', 30)).toEqual([3, 4]);
    expect(lotsNamed('claim 3 + 4', 30)).toEqual([3, 4]);
    expect(lotsNamed('claim 3 4', 30)).toEqual([3, 4]);
    expect(lotsNamed('3 and 4 mine', 30)).toEqual([3, 4]);
    expect(lotsNamed('mine 3 and 7 please', 30)).toEqual([3, 7]);
    expect(lotsNamed('claim 3, 5 leaves on it', 30)).toEqual([3]);
    expect(lotsNamed('claim, 24 hours and I will pay', 30)).toEqual([]);
    expect(lotsNamed('claim 3 inch pot', 30)).toEqual([]);
    expect(lotsNamed('claim lot 03', 30)).toEqual([3]);
    expect(lotsNamed('Is lot 3 sold?', 30)).toEqual([3]);
    expect(lotsNamed('so1d 3', 30)).toEqual([3]);
    expect(lotsNamed('claim item 3 and 4', 30)).toEqual([3, 4]);
    expect(lotsNamed('claim 3 and lot 4', 30)).toEqual([3, 4]);
  });
});

describe('one event list per lot, in arrival order', () => {
  it('counts a reclaim after a release, from the reclaim', () => {
    const r = lot([
      c(0, 'Ann A', 'claim lot 3'),
      c(1, 'Ann A', 'release lot 3'),
      c(2, 'Ann A', 'claim lot 3'),
      c(3, 'Bo B', 'claim lot 3'),
    ]);
    expect(r.queue.map((x) => [x.author, x.commentIndex])).toEqual([
      ['Ann A', 2],
      ['Bo B', 3],
    ]);
    expect(r.released.map((x) => [x.author, x.commentIndex])).toEqual([['Ann A', 0]]);
    // A reclaim that arrives after another claim stands behind it. The clock decides, nothing else.
    expect(
      queue([
        c(0, 'Ann A', 'claim lot 3'),
        c(1, 'Ann A', 'release lot 3'),
        c(2, 'Bo B', 'claim lot 3'),
        c(3, 'Ann A', 'claim lot 3'),
      ]).map((x) => x[0]),
    ).toEqual(['Bo B', 'Ann A']);
  });

  it('counts a backup who then claims as a claim from the claim time', () => {
    expect(queue([c(0, 'Ann A', 'next lot 3'), c(1, 'Ann A', 'claim lot 3'), c(2, 'Bo B', 'claim lot 3')])).toEqual([
      ['Ann A', 'claim'],
      ['Bo B', 'claim'],
    ]);
    const at = (s: string) => `2026-12-11T10:00:${s}-05:00`;
    const r = lot([
      c(0, 'Ann A', 'next lot 3', at('00')),
      c(1, 'Bo B', 'claim lot 3', at('10')),
      c(2, 'Ann A', 'claim lot 3', at('20')),
    ]);
    expect(r.queue.map((x) => [x.author, x.kind, x.commentIndex])).toEqual([
      ['Bo B', 'claim', 1],
      ['Ann A', 'claim', 2],
    ]);
  });

  it('keeps the earliest arrival of a duplicate, not the first paste position', () => {
    const r = lot([
      c(0, 'Ann A', 'claim lot 3', '2026-12-11T10:00:30-05:00'),
      c(1, 'Bo B', 'claim lot 3', '2026-12-11T10:00:20-05:00'),
      c(2, 'Ann A', 'claim lot 3', '2026-12-11T10:00:10-05:00'),
    ]);
    expect(r.queue.map((x) => [x.author, x.commentIndex])).toEqual([
      ['Ann A', 2],
      ['Bo B', 1],
    ]);
    // Ages settle the same way: the oldest Ann claim is the one that arrived first.
    expect(
      lot([c(0, 'Ann A', 'claim lot 3', '5m'), c(1, 'Bo B', 'claim lot 3', '10m'), c(2, 'Ann A', 'claim lot 3', '20m')]).queue.map(
        (x) => [x.author, x.commentIndex],
      ),
    ).toEqual([
      ['Ann A', 2],
      ['Bo B', 1],
    ]);
  });

  it('compares a release by arrival, not paste position', () => {
    const r = report([
      c(0, 'Ann A', 'release lot 3', '2026-12-11T10:05:00-05:00'),
      c(1, 'Ann A', 'claim lot 3', '2026-12-11T10:00:00-05:00'),
      c(2, 'Bo B', 'claim lot 3', '2026-12-11T10:01:00-05:00'),
    ]);
    expect(r.lots[0].queue.map((x) => x.author)).toEqual(['Bo B']);
    expect(r.lots[0].released.map((x) => x.author)).toEqual(['Ann A']);
    expect(r.unplaced).toEqual([]);
  });

  it('keeps the arrival comparator and the no tie rule exactly', () => {
    expect(
      queue([
        c(0, 'Late L', 'claim lot 3', '2026-12-11T10:00:02-05:00'),
        c(1, 'Early E', 'claim lot 3', '2026-12-11T10:00:01-05:00'),
      ]).map((x) => x[0]),
    ).toEqual(['Early E', 'Late L']);
    expect(
      queue([
        c(0, 'Ann A', 'claim lot 3', '2026-12-11T10:00:01-05:00'),
        c(1, 'Bo B', 'claim lot 3', '2026-12-11T10:00:01-05:00'),
      ]).map((x) => x[0]),
    ).toEqual(['Ann A', 'Bo B']);
  });

  it('never demotes a live claim, and shows a release with nothing to take back', () => {
    expect(queue([c(0, 'Ann A', 'claim lot 3'), c(1, 'Ann A', 'next lot 3'), c(2, 'Bo B', 'claim lot 3')])).toEqual([
      ['Ann A', 'claim'],
      ['Bo B', 'claim'],
    ]);
    const early = report([
      c(0, 'Ann A', 'claim lot 3', '2026-12-11T10:05:00-05:00'),
      c(1, 'Ann A', 'release lot 3', '2026-12-11T10:00:00-05:00'),
    ]);
    expect(early.lots[0].queue.map((x) => x.author)).toEqual(['Ann A']);
    expect(early.unplaced.map((x) => x.body)).toEqual(['release lot 3']);
  });

  it('keeps live claims in arrival order, then backups in arrival order', () => {
    expect(
      queue([
        c(0, 'Cy C', 'next lot 3'),
        c(1, 'Ann A', 'claim lot 3'),
        c(2, 'Di D', 'next lot 3'),
        c(3, 'Bo B', 'claim lot 3'),
      ]),
    ).toEqual([
      ['Ann A', 'claim'],
      ['Bo B', 'claim'],
      ['Cy C', 'backup'],
      ['Di D', 'backup'],
    ]);
  });
});

describe('unicode aware name keys', () => {
  it('keeps two different Chinese names as two buyers in the queue', () => {
    expect(queue([c(0, '李雷', 'claim lot 3'), c(1, '韩梅梅', 'claim lot 3'), c(2, 'Bo B', 'claim lot 3')]).map((x) => x[0])).toEqual([
      '李雷',
      '韩梅梅',
      'Bo B',
    ]);
    expect(buyerKey('李雷')).not.toBe('');
    expect(buyerKey('李雷')).not.toBe(buyerKey('韩梅梅'));
  });

  it('keeps plain ASCII keys exactly as stored, and folds Latin accents to their base letter', () => {
    expect(buyerKey('Anna Lee')).toBe('annalee');
    expect(buyerKey('Jo  Banks')).toBe('jobanks');
    expect(buyerKey("Ann A. O'Neil 2")).toBe('annaoneil2');
    expect(buyerKey('José')).toBe('jose');
    expect(buyerKey('José')).toBe(buyerKey('Jose'));
    expect(buyerKey('Renée')).toBe('renee');
    // One buyer under two spellings of one name still counts once per lot.
    expect(queue([c(0, 'José Ruiz', 'claim lot 3'), c(1, 'Jose Ruiz', 'claim lot 3'), c(2, 'Bo B', 'claim lot 3')]).map((x) => x[0])).toEqual([
      'José Ruiz',
      'Bo B',
    ]);
  });

  it('never keys a nonempty name to empty, and never merges two different ones', () => {
    for (const name of ['李雷', '김민준', 'ليلى', '🌱', '🌿', '!!!', '???', '❤️', '⭐️']) {
      expect(buyerKey(name), name).not.toBe('');
    }
    expect(buyerKey('🌱')).not.toBe(buyerKey('🌿'));
    expect(buyerKey('!!!')).not.toBe(buyerKey('???'));
    expect(buyerKey('❤️')).not.toBe(buyerKey('⭐️'));
    expect(buyerKey('कि')).not.toBe(buyerKey('की'));
    expect(buyerKey('   ')).toBe('');
    expect(nameKey('Krimson-Queen')).toBe(nameKey('krimson queen'));
    expect(nameKey('李雷')).not.toBe(nameKey('韩梅梅'));
  });

  it('charges two Chinese buyers two shipping amounts in profit and in season totals', () => {
    const sale: Sale = {
      id: 's1',
      formatId: 'generic',
      kind: 'sale',
      opens: null,
      closes: null,
      closeCall: '',
      claimRules: '',
      crossListing: '',
      createdAt: '2026-10-01',
      closedAt: '2026-10-10',
      shippingCharge: 10,
      lots: [1, 2, 3].map((n) => ({ number: n, plantId: null, name: `P${n}`, noid: false, price: 20, description: '', photoUri: null })),
    };
    const records: SaleRecord[] = [
      { id: 'r1', saleId: 's1', lotNumber: 1, plantName: 'P1', buyer: '李雷', price: 20, date: '2026-10-10', payment: 'paid', paidDate: '2026-10-11' },
      { id: 'r2', saleId: 's1', lotNumber: 2, plantName: 'P2', buyer: '韩梅梅', price: 20, date: '2026-10-10', payment: 'paid', paidDate: '2026-10-11' },
    ];
    expect(buyerHistory(records).size).toBe(2);
    expect(saleMoney(sale, records, []).shippingCharged).toBe(20);
    expect(seasonTotals(records, [sale], 'season', null)[0].shipping).toBe(20);
  });
});

describe('the seams the screens call', () => {
  const profile: Profile = {
    sellerName: 'Rowan Ellery',
    sellerNumber: '',
    shipping: '$8 flat',
    shippingDays: [1],
    payment: 'Venmo',
    timeZone: 'Eastern',
    claimRules: '',
    defaultFormat: 'generic',
  };
  const sale: Sale = {
    id: 's1',
    formatId: 'generic',
    kind: 'sale',
    opens: null,
    closes: null,
    closeCall: '',
    claimRules: '',
    crossListing: '',
    createdAt: '2026-12-01',
    lots: [1, 2, 3].map((n) => ({ number: n, plantId: null, name: `Item ${n}`, noid: false, price: 20, description: '', photoUri: null })),
  };

  it('reads a pasted thread through readClaims: the claim wins, the question waits in others', () => {
    const text = [
      'Ann A',
      'Claim lot 3, I can pay next Friday',
      'Like',
      'Reply',
      'Bo B',
      'Is lot 3 sold?',
      'Like',
      'Reply',
      'Cy C',
      'claim lot 3',
      'Like',
      'Reply',
    ].join('\n');
    const r = readClaims(text, sale, profile)!.lots.find((l) => l.lot === 3)!;
    expect(r.queue.map((x) => [x.author, x.kind])).toEqual([
      ['Ann A', 'claim'],
      ['Cy C', 'claim'],
    ]);
    expect(r.others.map((x) => [x.author, x.body])).toEqual([['Bo B', 'Is lot 3 sold?']]);
  });

  it('reads screenshots through readIntake with the same intent and order', () => {
    const screens = [
      [
        'Rowan Ellery',
        'Author',
        'Lot 3: Hoya kerrii $18',
        '2d Like Reply',
        'Ann A',
        'claim, could not pass this up',
        '3m Like Reply',
        'Bo B',
        'next',
        '2m Like Reply',
      ],
    ];
    const r = readIntake({ ...EMPTY_DRAFT, screens }, { sellerName: 'Rowan Ellery' });
    expect(r.report.lots.find((l) => l.lot === 3)?.queue.map((x) => [x.author, x.kind])).toEqual([
      ['Ann A', 'claim'],
      ['Bo B', 'backup'],
    ]);
  });
});
