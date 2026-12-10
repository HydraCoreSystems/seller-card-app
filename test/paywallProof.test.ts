import { describe, expect, it } from 'vitest';
import { PAYWALL_OUTCOMES, PROOF_NOTE, paywallProof } from '../src/core/paywallProof';
import { DASH_PATTERN } from '../src/core/text';

describe('the proof on the paywall', () => {
  const proof = paywallProof(new Date('2026-11-10T12:00:00Z'));

  it('shows real winners by lot from the sample sale, with the others waiting as alternates', () => {
    expect(proof.rows.length).toBeGreaterThanOrEqual(2);
    for (const row of proof.rows) {
      expect(row.winner).not.toBe('');
      expect(row.price).toMatch(/^\$/);
    }
    expect(proof.rows.some((r) => r.alternates.length > 0)).toBe(true);
  });

  it('totals what each buyer owes from the same rows', () => {
    expect(proof.buyers.length).toBeGreaterThan(1);
    for (const b of proof.buyers) expect(b.total).toMatch(/^\$\d/);
  });

  it('gives three plain outcomes and a note that says the first comment wins', () => {
    expect(PAYWALL_OUTCOMES).toHaveLength(3);
    expect(PROOF_NOTE).toMatch(/First comment in wins/);
  });

  it('never mentions a tie or a call by the seller, and uses no dashes', () => {
    const text = JSON.stringify([proof, PAYWALL_OUTCOMES, PROOF_NOTE]);
    expect(text).not.toMatch(/\btie|tied|seller.?(call|pick|judg|choice)/i);
    expect(DASH_PATTERN.test(text)).toBe(false);
  });
});
