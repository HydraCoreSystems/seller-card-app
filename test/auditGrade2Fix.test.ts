import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_BACKUP_DATA, backupGate, packBackup, parseBackup, type BackupData } from '../src/core/backup';
import { BACKUP_NOT_HERE } from '../src/core/backupCopy';

// The phone SQLite store, with a transactional multiSet and a switch to make it refuse.
const disk = new Map<string, string>();
const phone = { refuseBatch: false, batches: [] as [string, string][][] };
vi.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (k: string) => disk.get(k) ?? null,
    setItemSync: (k: string, v: string) => void disk.set(k, v),
    multiSet: async (pairs: [string, string][]) => {
      phone.batches.push(pairs);
      // One transaction: a refusal lands none of the batch.
      if (phone.refuseBatch) throw new Error('disk full');
      for (const [k, v] of pairs) disk.set(k, v);
    },
  },
}));

const storage = () => import('../src/lib/storage');
beforeEach(() => {
  disk.clear();
  phone.refuseBatch = false;
  phone.batches = [];
});

describe('Android backup is never sold before it exists', () => {
  it('says not available first, for free and Pro sellers alike', () => {
    expect(backupGate(false, false)).toBe('notHere');
    expect(backupGate(false, true)).toBe('notHere');
    expect(BACKUP_NOT_HERE).toMatch(/not available in this version yet/);
  });

  it('keeps the iPhone and iPad behavior: Pro ask when free, open when Pro', () => {
    expect(backupGate(true, false)).toBe('pro');
    expect(backupGate(true, true)).toBe('open');
  });

  it('every backup entry reads the same gate', () => {
    for (const file of ['src/app/backup.tsx', 'src/app/profile.tsx', 'src/screens/SettingsScreen.tsx']) {
      expect(readFileSync(join(__dirname, '..', file), 'utf8'), file).toMatch(/backupGate\(/);
    }
  });
});

const good = (): BackupData => ({
  profile: {
    sellerName: 'Dee', sellerNumber: '7', shipping: '$9 flat', shippingDays: [1, 4], payment: 'Venmo',
    timeZone: 'Central', claimRules: '', defaultFormat: 'generic', weightOz: null,
  },
  plants: [{ id: 'p1', name: 'Blue bowl', noid: false, price: 20, cost: 5, kind: 'sale', photoUri: null, notes: '', sold: false, createdAt: '2026-11-01' }],
  sales: [{
    id: 's1', formatId: 'generic', kind: 'sale', opens: { day: '2026-11-02', time: '19:00' }, closes: null,
    closeCall: '', claimRules: '', crossListing: '', createdAt: '2026-11-01', closedAt: '2026-11-03', closedMs: 5,
    shippingCharge: 9, claimOrder: { 1: ['Ann A', 'Bo B'] },
    lots: [{ number: 1, plantId: 'p1', name: 'Blue bowl', noid: false, price: 20, description: '', photoUri: null }],
    leftovers: [],
    checkout: {
      importedMs: 6, links: { 1: 'anna' },
      responses: [{ row: 1, timestamp: '', saleName: '', facebookName: 'Ann A', email: '', shipToName: '', street: '', city: '', state: '', zip: '', pickup: true, paymentMethod: '', note: '' }],
    },
    fulfillment: { anna: { packed: true, shippingCharge: null } },
    intakeDraft: { screens: [['Ann A', 'claim lot 1']], removed: [], added: { 2: { name: 'Bo B', lot: 1, kind: 'next' } } },
    intakeLeftOut: { count: 1, lines: ['a line'] },
    offers: [{ lot: 1, from: 'Ann A', to: null, sentMs: 7 }],
  }],
  records: [{ id: 'r1', saleId: 's1', lotNumber: 1, plantName: 'Blue bowl', buyer: 'Ann A', price: 20, date: '2026-11-03', payment: 'paid', paidDate: '2026-11-04' }],
  buyerNotes: { anna: 'Pays fast' },
  leftoversDone: ['s0:2'],
  templates: [{ id: 't1', name: 'Friday', venueId: 'v1', kind: 'sale', claimRules: '', crossListing: '', note: '', contactHours: 24 }],
});

const fileOf = (data: unknown, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ app: 'skrybix', version: 1, revision: 1, savedAt: '2026-11-01', savedBy: 'phone', photos: [], meta: { pro: true }, data, ...extra });

describe('backup inner validation', () => {
  it('reads a full sound backup, nested parts and all', () => {
    const parsed = parseBackup(JSON.stringify(packBackup(good(), { revision: 2, now: 0, pro: true })));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.backup.data.sales[0].checkout?.responses[0].pickup).toBe(true);
  });

  it('refuses the audit case whole', () => {
    const out = parseBackup(JSON.stringify({ app: 'skrybix', version: 1, data: { sales: [null], records: [{ date: 5 }], plants: ['x'], profile: { sellerName: 5 } } }));
    expect(out.ok).toBe(false);
  });

  it('refuses any one bad shape, wherever it sits', () => {
    const bad: [string, unknown][] = [
      ['sale null', { ...good(), sales: [null] }],
      ['sale with no lots', { ...good(), sales: [{ id: 's1' }] }],
      ['lot price text', { ...good(), sales: [{ ...good().sales[0], lots: [{ number: 1, price: '20' }] }] }],
      ['sale kind invented', { ...good(), sales: [{ ...good().sales[0], kind: 'raffle' }] }],
      ['checkout pickup text', { ...good(), sales: [{ ...good().sales[0], checkout: { responses: [{ row: 1, pickup: 'yes' }] } }] }],
      ['fulfillment shipped text', { ...good(), sales: [{ ...good().sales[0], fulfillment: { anna: { shipped: 'yes' } } }] }],
      ['intake screens flat', { ...good(), sales: [{ ...good().sales[0], intakeDraft: { screens: ['x'], removed: [], added: {} } }] }],
      ['offer outcome invented', { ...good(), sales: [{ ...good().sales[0], offers: [{ lot: 1, from: 'A', to: null, sentMs: 1, outcome: 'maybe' }] }] }],
      ['claim order not names', { ...good(), sales: [{ ...good().sales[0], claimOrder: { 1: [5] } }] }],
      ['record date number', { ...good(), records: [{ ...good().records[0], date: 5 }] }],
      ['record payment invented', { ...good(), records: [{ ...good().records[0], payment: 'later' }] }],
      ['plant a string', { ...good(), plants: ['x'] }],
      ['plant sold text', { ...good(), plants: [{ ...good().plants[0], sold: 'yes' }] }],
      ['profile name number', { ...good(), profile: { sellerName: 5 } }],
      ['profile days text', { ...good(), profile: { ...good().profile, shippingDays: ['Mon'] } }],
      ['profile format invented', { ...good(), profile: { ...good().profile, defaultFormat: 'other' } }],
      ['note a number', { ...good(), buyerNotes: { anna: 5 } }],
      ['leftovers not text', { ...good(), leftoversDone: [5] }],
      ['template empty', { ...good(), templates: [{}] }],
      ['template hours text', { ...good(), templates: [{ ...good().templates[0], contactHours: '24' }] }],
      ['sales not a list', { ...good(), sales: {} }],
      ['data a list', []],
    ];
    for (const [name, data] of bad) expect(parseBackup(fileOf(data)).ok, name).toBe(false);
    expect(parseBackup(fileOf(good(), { photos: [5] })).ok).toBe(false);
    expect(parseBackup(fileOf(good(), { revision: '1' })).ok).toBe(false);
    expect(parseBackup(fileOf(good(), { savedBy: 'tablet' })).ok).toBe(false);
    // A number too big to be finite is refused, not restored as Infinity.
    expect(parseBackup(fileOf(good()).replace('"price":20', '"price":1e999')).ok).toBe(false);
  });

  it('still reads older and sparse files, and fields it does not know', () => {
    // The sparse sale shape the shipped backup tests have always used.
    const sparse = parseBackup(JSON.stringify({
      app: 'skrybix', version: 1,
      data: { plants: good().plants, sales: [{ id: 's1', lots: [{ number: 1, photoUri: 'skrybix-photo:a1.jpg', photoUris: ['skrybix-photo:a1.jpg'] }] }] },
    }));
    expect(sparse.ok).toBe(true);
    expect(parseBackup(JSON.stringify({ app: 'skrybix', version: 1, data: { plants: good().plants } })).ok).toBe(true);
    expect(parseBackup(fileOf({ ...EMPTY_BACKUP_DATA, somethingNewer: { x: 1 }, plants: [{ ...good().plants[0], laterField: 'kept' }] })).ok).toBe(true);
    expect(parseBackup(fileOf({ ...good(), profile: null, records: [{ id: 'r1', date: '2026-11-03', saleId: null, lotNumber: null, price: null }] })).ok).toBe(true);
  });
});

describe('persistence tells the truth', () => {
  it('quarantines a corrupt value word for word instead of starting silently empty', async () => {
    const s = await storage();
    disk.set('sales.test1', '{not json');
    expect(s.loadJson('sales.test1', [])).toEqual([]);
    expect(disk.get('sales.test1.quarantine.v1')).toBe('{not json');
    expect(s.quarantinedValues(['sales.test1'])).toEqual([
      { key: 'sales.test1', quarantineKey: 'sales.test1.quarantine.v1', raw: '{not json', saved: true },
    ]);
    // The corrupt original is still where it was, and reading it again keeps one copy.
    expect(disk.get('sales.test1')).toBe('{not json');
    s.loadJson('sales.test1', []);
    expect(s.quarantinedValues(['sales.test1'])).toHaveLength(1);
  });

  it('never overwrites a kept copy with a different corrupt value', async () => {
    const s = await storage();
    disk.set('plants.test2.quarantine.v1', 'first bad copy');
    disk.set('plants.test2', 'second bad copy');
    s.loadJson('plants.test2', []);
    expect(disk.get('plants.test2.quarantine.v1')).toBe('first bad copy');
    expect(disk.get('plants.test2.quarantine.v1.2')).toBe('second bad copy');
    expect(s.quarantinedValues(['plants.test2']).map((q) => q.raw)).toContain('second bad copy');
  });

  it('finds a copy kept on an earlier launch', async () => {
    const s = await storage();
    disk.set('records.test3.quarantine.v1', 'kept last time');
    expect(s.quarantinedValues(['records.test3'])).toEqual([
      { key: 'records.test3', quarantineKey: 'records.test3.quarantine.v1', raw: 'kept last time', saved: true },
    ]);
  });

  it('writes related keys in one batch', async () => {
    const s = await storage();
    expect(await s.saveJsonMany([['sales.v1', [{ id: 's1' }]], ['records.v1', [{ id: 'r1' }]], ['plants.v1', []]])).toBe(true);
    expect(phone.batches).toHaveLength(1);
    expect(phone.batches[0].map(([k]) => k)).toEqual(['sales.v1', 'records.v1', 'plants.v1']);
    expect(JSON.parse(disk.get('records.v1')!)).toEqual([{ id: 'r1' }]);
  });

  it('reports a refused save and lands none of the batch', async () => {
    const s = await storage();
    disk.set('sales.v1', '["earlier"]');
    phone.refuseBatch = true;
    expect(await s.saveJsonMany([['sales.v1', ['new']], ['records.v1', ['new']]])).toBe(false);
    expect(disk.get('sales.v1')).toBe('["earlier"]');
    expect(disk.has('records.v1')).toBe(false);
    // And the same batch lands once the phone accepts it.
    phone.refuseBatch = false;
    expect(await s.saveJsonMany([['sales.v1', ['new']], ['records.v1', ['new']]])).toBe(true);
    expect(disk.get('sales.v1')).toBe('["new"]');
  });

  it('turns every value into text before writing any of them', async () => {
    const s = await storage();
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(await s.saveJsonMany([['sales.v1', ['new']], ['records.v1', loop]])).toBe(false);
    expect(phone.batches).toHaveLength(0);
    expect(disk.size).toBe(0);
  });
});

describe('permissions, privacy and listing copy', () => {
  const root = join(__dirname, '..');
  it('blocks biometric, fingerprint and vibrate, and turns Android system backup off', () => {
    const app = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
    expect(app.android.allowBackup).toBe(false);
    for (const p of ['USE_BIOMETRIC', 'USE_FINGERPRINT', 'VIBRATE']) {
      expect(app.android.blockedPermissions).toContain(`android.permission.${p}`);
    }
  });

  it('privacy names both stores and every route data takes', () => {
    const text = readFileSync(join(root, 'public/privacy.html'), 'utf8').replace(/\s+/g, ' ');
    for (const needed of ['Google Play', 'App Store', 'Google Drive', 'Google sign in', 'checkout form', 'feedback', 'Android system backup is turned off']) {
      expect(text, needed).toContain(needed);
    }
    expect(text).not.toMatch(/Nothing is sent to us or to anyone else/);
    expect(text).not.toMatch(/seven day free trial|7 day free trial/);
  });

  it('the repository listing is the general seller app', () => {
    const text = readFileSync(join(root, 'store/play-listing.md'), 'utf8');
    expect(text).toContain('Skrybix: Sale Claim Tracker');
    expect(text).toContain('The first claim wins because the clock says so');
    expect(text).not.toMatch(/SprigList|Plant Sale Helper/);
    expect(text).not.toMatch(/\bbest\b/i);
  });
});
