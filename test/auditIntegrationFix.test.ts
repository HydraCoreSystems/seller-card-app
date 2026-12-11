import { describe, expect, it } from 'vitest';
import { migrateBuyerKeys } from '../src/core/buyerKeyMigration';
import { isQuestionComment, trackComments, type ThreadComment } from '../src/core/claims';
import { handClaimReady } from '../src/core/handClaim';
import { unreadableName } from '../src/core/intake';
import { INTAKE_COPY } from '../src/core/intakeCopy';
import { DASH_PATTERN } from '../src/core/text';
import type { CheckoutResponse, Sale, SaleRecord } from '../src/core/types';

/* The wiring seams the December 11, 2026 audit fixes meet at: unicode names at intake,
 * questions set apart from talk, the screenshots note, and stored buyer keys moving. */

const c = (index: number, author: string, body: string): ThreadComment => ({
  index,
  author,
  body,
  timeHint: null,
  fromSeller: false,
  parent: null,
});

describe('unicode names at intake', () => {
  it('accepts a Chinese name typed in by hand', () => {
    expect(handClaimReady('李雷', 3)).toBe(true);
    expect(handClaimReady('José', 3)).toBe(true);
    expect(handClaimReady('123', 3)).toBe(false);
    expect(handClaimReady('李雷', null)).toBe(false);
  });

  it('reads a Chinese author line from a screenshot as a name', () => {
    expect(unreadableName('李雷')).toBe(false);
    expect(unreadableName('José García')).toBe(false);
    expect(unreadableName('123')).toBe(true);
  });
});

describe('questions waiting for an answer', () => {
  it('tells a question from talk, with or without its question mark', () => {
    expect(isQuestionComment('Is lot 3 sold?')).toBe(true);
    expect(isQuestionComment('Is lot 3 sold')).toBe(true);
    expect(isQuestionComment('nice plant')).toBe(false);
    expect(isQuestionComment('claim lot 3')).toBe(false);
  });

  it('keeps a comment that claimed and asked in the queue, never in the talk', () => {
    const r = trackComments(
      [c(0, 'Ann A', 'Sold lot 3, if you have at least insulation! Maybe a heat pack?'), c(1, 'Bo B', 'Is lot 3 sold?'), c(2, 'Cy C', 'nice plant, lot 3')],
      { maxLot: 30 },
    );
    const lot = r.lots.find((l) => l.lot === 3)!;
    expect(lot.queue.map((x) => x.author)).toEqual(['Ann A']);
    expect(lot.others.filter((o) => isQuestionComment(o.body)).map((o) => o.author)).toEqual(['Bo B']);
    expect(lot.others.filter((o) => !isQuestionComment(o.body)).map((o) => o.author)).toEqual(['Cy C']);
  });
});

describe('the screenshots note', () => {
  it('names Drive backup where it exists and exports, with no dash and no blanket promise', () => {
    expect(INTAKE_COPY.screenshotsNote).toContain('read on your phone');
    expect(INTAKE_COPY.screenshotsNote).toContain('Drive backup on iPhone and iPad');
    expect(INTAKE_COPY.screenshotsNote).toContain('export');
    expect(INTAKE_COPY.screenshotsNote).not.toContain('never leave');
    expect(DASH_PATTERN.test(INTAKE_COPY.screenshotsNote)).toBe(false);
  });
});

const sale = (patch: Partial<Sale> = {}): Sale => ({
  id: 's1', formatId: 'generic', kind: 'sale', opens: null, closes: null, closeCall: '', claimRules: '', crossListing: '',
  lots: [], createdAt: '2026-10-01', closedAt: '2026-10-01', ...patch,
});
let n = 0;
const rec = (buyer: string, saleId: string | null = 's1'): SaleRecord => ({
  id: `r${n++}`, saleId, lotNumber: saleId ? 3 : null, plantName: 'Hoya', buyer, price: 20, date: '2026-10-01',
});
const response = (facebookName: string): CheckoutResponse => ({
  row: 2, timestamp: '', saleName: '', facebookName, email: '', shipToName: '', street: '', city: '', state: '', zip: '',
  pickup: false, paymentMethod: '', note: '',
});

describe('stored buyer keys moving onto the unicode aware key', () => {
  it('moves an accented buyer in notes, packing marks and hand pairings, and only once', () => {
    const data = {
      sales: [sale({ fulfillment: { jos: { packed: true, shippingCharge: 12 } }, checkout: { responses: [response('Jose R')], importedMs: 1, links: { 2: 'jos' } } })],
      records: [rec('José')],
      buyerNotes: { jos: 'Pays fast' },
    };
    const moved = migrateBuyerKeys(data);
    expect(moved.buyerNotes).toEqual({ jose: 'Pays fast' });
    expect(moved.sales[0].fulfillment).toEqual({ jose: { packed: true, shippingCharge: 12 } });
    expect(moved.sales[0].checkout?.links).toEqual({ 2: 'jose' });
    expect(migrateBuyerKeys(moved)).toBe(moved);
  });

  it('finds the name in the claim order or a checkout response when no record carries it', () => {
    const byOrder = migrateBuyerKeys({
      sales: [sale({ claimOrder: { 3: ['José', 'Ann A'] }, fulfillment: { jos: { shipped: true } } })],
      records: [],
      buyerNotes: { jos: 'note' },
    });
    expect(byOrder.sales[0].fulfillment).toEqual({ jose: { shipped: true } });
    expect(byOrder.buyerNotes).toEqual({ jose: 'note' });
    const byResponse = migrateBuyerKeys({
      sales: [sale({ checkout: { responses: [response('José')], importedMs: 1 }, fulfillment: { jos: { shipped: true } } })],
      records: [],
      buyerNotes: {},
    });
    expect(byResponse.sales[0].fulfillment).toEqual({ jose: { shipped: true } });
  });

  it('leaves a key alone when a buyer really called Jos stands beside José', () => {
    const data = {
      sales: [sale({ fulfillment: { jos: { packed: true } }, checkout: { responses: [], importedMs: 1, links: { 2: 'jos' } } })],
      records: [rec('José'), rec('Jos')],
      buyerNotes: { jos: 'whose' },
    };
    expect(migrateBuyerKeys(data)).toBe(data);
  });

  it('never lands on a new key already taken, and never merges two stored keys into one', () => {
    const taken = {
      sales: [sale({ fulfillment: { jos: { packed: true }, jose: { shipped: true } } })],
      records: [rec('José')],
      buyerNotes: { jos: 'old', jose: 'new' },
    };
    expect(migrateBuyerKeys(taken)).toBe(taken);
    // José and Jöse both fold to jose from different old keys, so neither stored note moves.
    const merging = { sales: [], records: [rec('José', null), rec('Jöse', null)], buyerNotes: { jos: 'one', jse: 'two' } };
    expect(migrateBuyerKeys(merging)).toBe(merging);
  });

  it('judges a sale against its own names, so another sale cannot block or claim its keys', () => {
    const moved = migrateBuyerKeys({
      sales: [
        sale({ fulfillment: { jos: { packed: true } } }),
        sale({ id: 's2', fulfillment: { jos: { shipped: true } } }),
      ],
      records: [rec('José'), { ...rec('Jos'), saleId: 's2' }],
      // Notes are app wide, and app wide "jos" could be either buyer, so the note stays.
      buyerNotes: { jos: 'whose' },
    });
    expect(moved.sales[0].fulfillment).toEqual({ jose: { packed: true } });
    expect(moved.sales[1].fulfillment).toEqual({ jos: { shipped: true } });
    expect(moved.buyerNotes).toEqual({ jos: 'whose' });
  });

  it('moves a lone Chinese buyer off the empty key, and leaves two of them alone', () => {
    const lone = migrateBuyerKeys({ sales: [sale({ fulfillment: { '': { packed: true } } })], records: [rec('李雷')], buyerNotes: { '': 'note' } });
    expect(lone.sales[0].fulfillment).toEqual({ 李雷: { packed: true } });
    expect(lone.buyerNotes).toEqual({ 李雷: 'note' });
    const two = { sales: [sale({ fulfillment: { '': { packed: true } } })], records: [rec('李雷'), rec('韩梅梅')], buyerNotes: {} };
    expect(migrateBuyerKeys(two)).toBe(two);
  });

  it('leaves plain names, unknown keys and empty data exactly as stored', () => {
    const data = {
      sales: [sale({ fulfillment: { annalee: { packed: true }, ghost: { shipped: true } } })],
      records: [rec('Anna Lee')],
      buyerNotes: { annalee: 'note', ghost: 'gone' },
    };
    expect(migrateBuyerKeys(data)).toBe(data);
    const empty = { sales: [], records: [], buyerNotes: {} };
    expect(migrateBuyerKeys(empty)).toBe(empty);
  });
});
