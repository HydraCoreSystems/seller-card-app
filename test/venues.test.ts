import { describe, expect, it } from 'vitest';
import { announcementFor } from '../src/core/announce';
import { getFormat } from '../src/core/formats';
import { markerFor, markerShapes, stampFor } from '../src/core/marker';
import { numberLots } from '../src/core/sale';
import type { Shape } from '../src/core/seal';
import { DASH_PATTERN } from '../src/core/text';
import type { Plant, Profile, Sale } from '../src/core/types';
import { CONTACT_HOURS, DEFAULT_CONTACT_HOURS, locationText } from '../src/core/venues';

const plant = (i: number): Plant => ({
  id: `p${i}`, name: `Hoya test ${i}`, noid: false, price: 10 + i, kind: 'sale', photoUri: null, notes: 'Rooted', sold: false, createdAt: '2026-11-01',
});

const generic: Profile = {
  sellerName: 'Gathering Moss', sellerNumber: '48', shipping: 'USPS Ground Advantage, $9 flat', shippingDays: [], payment: 'Venmo', timeZone: 'Eastern',
  claimRules: 'Pay within 24 hours.', defaultFormat: 'generic', city: 'Auburn', zip: '46706',
};
const commons: Profile = {
  ...generic, sellerNumber: '', growerNumber: '001', shipping: 'USPS Priority, $12 flat', payment: 'PayPal Goods and Services', defaultFormat: 'commons', city: 'Fort Wayne', zip: '46802',
};
const quiet: Profile = { ...generic, sellerNumber: '', city: '', zip: '' };

const sale = (formatId: 'commons' | 'generic'): Sale => ({
  id: 's1', formatId, kind: 'sale', opens: { day: '2026-11-01', time: '19:00' }, closes: null, closeCall: '', claimRules: '', crossListing: '',
  lots: numberLots([plant(1), plant(2)]), createdAt: '2026-11-01',
});

describe('cards and announcements draw from the profile', () => {
  it('prints the seller\'s own shipping, payment, number and location', () => {
    const a = announcementFor(generic, sale('generic'), false);
    expect(a).toContain('USPS Ground Advantage, $9 flat');
    expect(a).toContain('Payment: Venmo');
    expect(a).toContain('Seller: Gathering Moss (Seller #48)');
    expect(a).toContain('Location: Auburn 46706');
    expect(a).not.toMatch(/PayPal|\$12|Fort Wayne|001/);

    const c = announcementFor(commons, sale('commons'), false);
    expect(c).toContain('Commons Verified Grower No. 001');
    expect(c).toContain('USPS Priority, $12 flat');
    expect(c).toContain('Location: Fort Wayne 46802');
    expect(c).not.toMatch(/Auburn|Venmo|Seller #48/);
  });

  it('leaves the location line off a profile with no city or ZIP, and prints either alone', () => {
    expect(announcementFor(quiet, sale('generic'), false)).not.toContain('Location');
    expect(locationText({ city: 'Fort Wayne', zip: '' })).toBe('Fort Wayne');
    expect(locationText({ city: '', zip: '46802' })).toBe('46802');
    expect(locationText({ city: ' ', zip: '' })).toBeNull();
  });

  it('prints the location line on a single plant card in both formats', () => {
    const lot = sale('generic').lots[0];
    for (const [p, id] of [[commons, 'commons'], [generic, 'generic']] as const) {
      const card = getFormat(id).single({ profile: p, sale: { kind: 'sale' }, lot, claimRules: 'x' });
      expect(card).toContain(`Location: ${p.city} ${p.zip}`);
    }
  });

  it('prints the sale note as its own paragraph, and nothing when it is blank', () => {
    const noted = announcementFor(generic, { ...sale('generic'), note: 'Thanks for stopping by!' }, false);
    expect(noted).toContain('Thanks for stopping by!');
    expect(announcementFor(generic, { ...sale('generic'), note: '   ' }, false)).toBe(announcementFor(generic, sale('generic'), false));
  });

  it('never puts a dash in what it prints', () => {
    for (const [p, f] of [[commons, 'commons'], [generic, 'generic']] as const) {
      expect(DASH_PATTERN.test(announcementFor(p, { ...sale(f), note: 'Hello' }, true))).toBe(false);
    }
  });
});

describe('the buyer contact hours', () => {
  it('offers a default that is one of the choices', () => {
    expect(CONTACT_HOURS).toContain(DEFAULT_CONTACT_HOURS);
  });
});

describe('the circle marker', () => {
  const texts = (shapes: Shape[]) => shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : []));

  it('is the Commons seal, drawn only for a grower number', () => {
    expect(markerFor(commons)).toEqual({ number: '001' });
    expect(markerFor(generic)).toBeNull();
    expect(markerFor({ ...commons, growerNumber: ' ' })).toBeNull();
  });

  it('keeps the Commons seal art for the Commons wording', () => {
    const m = markerFor(commons)!;
    expect(texts(markerShapes(m, 500, 500, 400)).join('')).toContain('THE COMMONS');
  });

  it('keeps the stamp wording for a numbered seller and for a Commons grower', () => {
    expect(stampFor(generic, '2026-11-01').main).toBe('Gathering Moss  ·  Seller #48  ·  November 1, 2026');
    expect(stampFor(commons, '2026-11-01').main).toContain('Commons Verified Grower No. 001');
  });
});
