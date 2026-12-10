import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getFormat } from '../src/core/formats';
import { numberLots } from '../src/core/sale';
import type { Profile, Sale } from '../src/core/types';

// The phone's storage, standing in for the SQLite file. Whatever one launch writes, the next launch reads.
const disk = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (k: string) => disk.get(k) ?? null,
    setItemSync: (k: string, v: string) => void disk.set(k, v),
  },
}));

// The first import of the whole store is slow on a busy machine, so it is done once up front with room to finish.
beforeAll(async () => {
  await import('../src/lib/store');
}, 60_000);

beforeEach(() => disk.clear());

/** Every field the profile screen can fill in, all set. */
const FULL: Profile = {
  sellerName: 'Dee Bradshaw',
  sellerNumber: '7',
  shipping: 'USPS Ground Advantage, $9 flat',
  shippingDays: [1, 4],
  payment: 'PayPal, Venmo',
  timeZone: 'Central',
  marketZone: 'America/Chicago',
  claimRules: 'Pay within 24 hours.',
  defaultFormat: 'generic',
  facebookName: 'Dee Bradshaw Vintage',
  payWindowHours: 48,
  growerNumber: '',
  growerBusiness: '',
  venueName: 'Dee Sells Things',
  city: 'Tulsa',
  state: 'OK',
  zip: '74103',
  contactHours: 12,
  formLink: 'https://example.com/form',
  weightOz: 16,
};

/** One launch of the app: renders the real store from what is on the phone and reports the profile it holds. */
async function launch() {
  const { StoreProvider, useStore } = await import('../src/lib/store');
  let seen: Profile | null = null;
  function Probe() {
    seen = useStore().profile;
    return null;
  }
  renderToStaticMarkup(
    <StoreProvider>
      <Probe />
    </StoreProvider>,
  );
  return seen as Profile | null;
}

describe('the seller profile survives closing the app', () => {
  it('starts empty on a fresh install', async () => {
    expect(await launch()).toBeNull();
  });

  it('brings back every field after the app is killed and reopened', async () => {
    disk.set('profile.v1', JSON.stringify(FULL));
    expect(await launch()).toEqual(FULL);
  });

  it('keeps a change to one field and every other field with it', async () => {
    disk.set('profile.v1', JSON.stringify({ ...FULL, shipping: 'Pickup only' }));
    const after = await launch();
    expect(after?.shipping).toBe('Pickup only');
    expect(after).toEqual({ ...FULL, shipping: 'Pickup only' });
  });

  it('gives a profile saved by an older build the newer fields instead of losing it', async () => {
    disk.set('profile.v1', JSON.stringify({ sellerName: 'Dee', sellerNumber: '', shipping: 'USPS', shippingDays: [], payment: 'Venmo', timeZone: 'Central', claimRules: '', defaultFormat: 'generic' }));
    const after = await launch();
    expect(after?.sellerName).toBe('Dee');
    expect(after?.payment).toBe('Venmo');
  });

  it('prints the saved lines on a card', async () => {
    disk.set('profile.v1', JSON.stringify(FULL));
    const saved = (await launch()) as Profile;
    const sale: Sale = {
      id: 's', formatId: 'generic', kind: 'sale', opens: { day: '2026-11-10', time: '19:00' }, closes: null,
      closeCall: '', claimRules: saved.claimRules, crossListing: '', createdAt: '2026-11-09',
      lots: numberLots([{ id: 'a', name: 'Blue Pyrex bowl', noid: false, price: 20, kind: 'sale', photoUri: null, notes: '', sold: false, createdAt: '2026-11-09' }]),
    };
    const text = getFormat('generic').announcement({ profile: saved, sale });
    expect(text).toContain(saved.shipping);
    expect(text).toContain(saved.payment);
  });
});
