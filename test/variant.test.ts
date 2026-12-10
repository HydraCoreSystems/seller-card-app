import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { APP_NAME, SUGGESTIONS_URL, appName, originLine } from '../src/core/brand';
import { announcementFor } from '../src/core/announce';
import { FORM_TOKEN } from '../src/core/checkout';
import { COMMONS_NAME, commons } from '../src/core/formats/commons';
import { markerFor, stampFor } from '../src/core/marker';
import { numberLots } from '../src/core/sale';
import type { Plant, Profile, Sale } from '../src/core/types';

const ROOT = join(__dirname, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const keep = process.env.EXPO_PUBLIC_APP_VARIANT;
afterEach(() => {
  if (keep === undefined) delete process.env.EXPO_PUBLIC_APP_VARIANT;
  else process.env.EXPO_PUBLIC_APP_VARIANT = keep;
});

const profile: Profile = {
  sellerName: 'Gathering Moss', timeZone: 'Eastern', sellerNumber: '12', growerNumber: '77', growerBusiness: 'Moss LLC', defaultFormat: 'commons',
  shipping: '$12 flat', shippingDays: ['Mon'], payment: 'Venmo', claimRules: 'First comment wins',
} as unknown as Profile;
const plant: Plant = { id: 'p1', name: 'Hoya carnosa', noid: false, price: 10, kind: 'sale', photoUri: null, notes: '', sold: false, createdAt: '2026-11-01' };
const sale = (): Sale => ({
  id: 's1', kind: 'sale', formatId: 'commons', opens: { day: '2026-11-02', time: '19:00' }, closes: { day: '2026-11-03', time: '20:00' },
  closeCall: '', claimRules: '', crossListing: '', createdAt: '2026-11-01', lots: numberLots([plant]), note: 'A note from me', contactHours: 24,
  endsAt: { day: '2026-11-03', time: '20:00' },
} as unknown as Sale);

/** Every file under a folder, skipping what is not source. */
function filesUnder(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      filesUnder(rel, out);
    } else out.push(rel);
  }
  return out;
}

describe('the store build has one version only', () => {
  it('has no variant file, no variant screens and no test wording left in the tree', () => {
    for (const gone of ['src/core/variant.ts', 'src/screens/ProfilePhil.tsx', 'src/screens/SaleNewPhil.tsx', 'src/ui/phil.tsx', 'src/core/glance.ts', 'src/core/nomenclature.ts', 'assets/fonts']) {
      expect(existsSync(join(ROOT, gone)), gone).toBe(false);
    }
  });

  it('never reads an app variant, in the code, the config, the scripts or the workflows', () => {
    const files = [
      ...filesUnder('src'), ...filesUnder('.github'), ...filesUnder('scripts'),
      'app.config.js', 'app.json', 'package.json', 'eas.json', 'README.md',
    ].filter((f) => existsSync(join(ROOT, f)) && /\.(tsx?|jsx?|json|ya?ml|md|py|sh)$/.test(f));
    const hits: string[] = [];
    for (const f of files) {
      const text = read(f);
      // The pattern names the variant mechanism and its wording. Phil's own name is fine where he is the contact or a seller.
      if (/APP_VARIANT|isPhil|PRO_TEST_NOTE|test build\. There is no payment|phil-variant|Skrybix Phil|Phil (build|variant|test version)|\.sellercard\.phil/i.test(text)) hits.push(f);
    }
    expect(hits).toEqual([]);
  });

  it('gives Pro only to a real store subscription', () => {
    const iap = read('src/lib/iap.ts');
    const entitlement = read('src/core/entitlement.ts');
    const store = read('src/lib/store.tsx');
    // The only place that decides Pro is the store answer, through entitlementFrom and isEntitled.
    expect(iap).toMatch(/entitlementFrom\(subs, Date\.now\(\)\)/);
    expect(iap).toMatch(/onChange\(!!e\)/);
    expect(iap).toMatch(/getActiveSubscriptions/);
    // Nothing reads the environment to decide it, and nothing hard codes it on.
    for (const text of [iap, entitlement, store]) expect(text).not.toMatch(/process\.env/);
    expect(store).toMatch(/pro: cachedPro\(\)/);
    expect(store).not.toMatch(/pro: true/);
    expect(entitlement).toMatch(/canSell\(platform: string\): boolean \{\s*return platform === 'ios' \|\| platform === 'android';\s*\}/);
  });

  it('keeps the paywall reachable from the profile and from the Pro explainer', () => {
    expect(existsSync(join(ROOT, 'src/app/paywall.tsx'))).toBe(true);
    expect(read('src/ui/ProExplainer.tsx')).toMatch(/paywall/);
    expect(read('src/app/paywall.tsx')).toMatch(/restore/i);
  });
});

describe('what the cards say', () => {
  it('draws a circle only for a Commons grower number, and the band reads as it always did', () => {
    expect(markerFor(profile)).toEqual({ number: '77' });
    expect(markerFor({ ...profile, defaultFormat: 'generic' })).toBeNull();
    const plain = { ...profile, defaultFormat: 'generic', sellerNumber: '12' } as Profile;
    expect(stampFor(plain, '2026-11-01').main).toBe('Gathering Moss  ·  Seller #12  ·  November 1, 2026');
    expect(stampFor({ ...plain, sellerNumber: '' }, '2026-11-01').main).toBe('Gathering Moss  ·  November 1, 2026');
  });

  it('names the Commons format in full', () => {
    expect(commons.name).toBe('The Commons | Hoyas, Orchids and Other Rare Plants');
    expect(commons.name).toBe(COMMONS_NAME);
  });

  it('prints the note and the location line when filled in, and leaves them off when empty', () => {
    const withFields = { ...profile, city: 'Fort Wayne', state: 'IN', zip: '46802' } as Profile;
    const filled = announcementFor(withFields, sale(), false);
    expect(filled).toContain('A note from me');
    expect(filled).toContain('Location: Fort Wayne, IN 46802');
    expect(filled).not.toMatch(/within 24 hours/);
    const bare = announcementFor(profile, { ...sale(), note: undefined }, false);
    expect(bare).not.toContain('Location:');
    expect(bare).not.toContain('A note from me');
    // Pro adds only the buyer contact line.
    const paid = announcementFor(withFields, sale(), true);
    expect(paid).toMatch(/within 24 hours/);
    expect(paid.replace(/\n[^\n]*within 24 hours[^\n]*\n?/, '\n')).toContain('Location: Fort Wayne, IN 46802');
  });
});

describe('the app name', () => {
  const line = 'Made with Skrybix by Gathering Moss';

  it('is Skrybix, and cannot silently go back', () => {
    expect(APP_NAME).toBe('Skrybix');
    expect(appName()).toBe('Skrybix');
  });

  it('says Skrybix on the origin line, the stamp and the announcement, and SprigList nowhere', () => {
    expect(originLine()).toBe(line);
    expect(stampFor(profile, '2026-11-01').origin).toBe(line);
    const text = announcementFor(profile, sale(), false);
    expect(text).toContain(line);
    expect(text).not.toMatch(/sprig/i);
  });

  it('installs as Skrybix whatever the environment says, with the production Google sign in scheme', () => {
    const appConfig = createRequire(join(__dirname, 'variant.test.ts'))('../app.config.js') as (a: { config: Record<string, unknown> }) => Record<string, unknown>;
    const config = { name: 'Skrybix', slug: 'seller-card-app' };
    expect((JSON.parse(read('app.json')) as { expo: { name: string } }).expo.name).toBe('Skrybix');
    const scheme = (c: Record<string, unknown>) =>
      ((c.ios as { infoPlist: { CFBundleURLTypes: { CFBundleURLSchemes: string[] }[] } }).infoPlist.CFBundleURLTypes[0].CFBundleURLSchemes[0]);
    for (const v of [undefined, 'phil']) {
      if (v) process.env.EXPO_PUBLIC_APP_VARIANT = v;
      else delete process.env.EXPO_PUBLIC_APP_VARIANT;
      expect(appConfig({ config })).toMatchObject({ name: 'Skrybix' });
      expect(scheme(appConfig({ config }))).toBe('com.googleusercontent.apps.289863330767-73jnsfp2d7r35iqdn2i0b2evh7lqks03');
    }
  });

  it('writes the form word SKRYBSALE', () => {
    expect(FORM_TOKEN).toBe('SKRYBSALE');
  });

  it('leaves the suggestions link exactly as it is, since that form keeps its own title', () => {
    expect(SUGGESTIONS_URL).toBe('https://docs.google.com/forms/d/e/1FAIpQLSeqyTCBVGbXSpM6xs7R93fhsWX29JUXmnaTcKU3zAJbwRqD-A/viewform');
  });

  it('keeps the dead name out of the source, apart from the old form word that keeps working and comments', () => {
    const found: string[] = [];
    for (const path of filesUnder('src').filter((f) => /\.tsx?$/.test(f))) {
      read(path).split('\n').forEach((raw, i) => {
        const code = raw.trim();
        const comment = /^(\/\/|\/?\*)/.test(code);
        const kept = /LEGACY_FORM_TOKEN = 'SPRIGSALE'/.test(code);
        if (/sprig/i.test(code) && !comment && !kept) found.push(`${path}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
