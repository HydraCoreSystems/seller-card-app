/**
 * The backup of a seller's Skrybix data, kept in a Skrybix folder in the seller's own Google Drive.
 * Everything here is plain logic with no network and no phone in it, so it is tested without either.
 *
 * Layout, version 1: one JSON file, skrybix-backup.json, plus the plant photos beside it as their own
 * files. The JSON says which photos it needs, by file name, so a phone that has lost its photos can fetch
 * exactly those. Fields:
 *
 *   app        always "skrybix"
 *   version    the layout version, 1. A reader that sees a higher number stops and asks for an update.
 *   revision   whole number, up one on every write. A writer checks it before writing so two devices
 *              (the phone, and later the computer) never silently overwrite each other.
 *   savedAt    ISO time of the write
 *   savedBy    "phone" or "computer"
 *   photos     file names of the photos the data uses (names only, unless BACKUP_PHOTO_FILES is on)
 *   meta       { pro }: whether the phone had Pro when it wrote, for the computer version
 *   data       profile, plants, sales, records, buyerNotes, leftoversDone, templates
 *
 * Photo addresses inside data are stored as "skrybix-photo:NAME" so they mean the same on any device,
 * and turned back into the phone's own addresses when the data is restored.
 */
import type { Plant, Profile, Sale, SaleRecord, SaleTemplate } from './types';

export const BACKUP_VERSION = 1;
export const BACKUP_FOLDER = 'Skrybix';
export const BACKUP_FILE = 'skrybix-backup.json';
export const PHOTO_PREFIX = 'skrybix-photo:';

/** Everything a seller would lose if the phone died tonight. */
export interface BackupData {
  profile: Profile | null;
  plants: Plant[];
  sales: Sale[];
  records: SaleRecord[];
  buyerNotes: Record<string, string>;
  leftoversDone: string[];
  templates: SaleTemplate[];
}

export interface Backup {
  app: 'skrybix';
  version: number;
  revision: number;
  savedAt: string;
  savedBy: 'phone' | 'computer';
  photos: string[];
  /** Said by the phone for the computer version, which has no way to ask Apple. */
  meta: { pro: boolean };
  data: BackupData;
}

/**
 * Photos stay on the phone: the backup holds their names only, not the files. Flip this to also
 * upload the files beside the backup, so a new phone gets its photos back too.
 */
export const BACKUP_PHOTO_FILES = false;

const PHOTO_PATH = /(?:^|\/)photos\/([^/?#]+\.(?:jpe?g|png|webp|heic))$/i;

/** The file name of one of the app's own photos, or null for anything else. */
export function photoName(uri: string): string | null {
  const m = uri.match(PHOTO_PATH);
  return m && (uri.startsWith('file:') || uri.startsWith('/')) ? decodeURIComponent(m[1]) : null;
}

/** Copies a value, changing every string for the one `change` gives back. */
function mapStrings<T>(value: T, change: (s: string) => string): T {
  if (typeof value === 'string') return change(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, change)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = mapStrings(v, change);
    return out as T;
  }
  return value;
}

export const EMPTY_BACKUP_DATA: BackupData = {
  profile: null,
  plants: [],
  sales: [],
  records: [],
  buyerNotes: {},
  leftoversDone: [],
  templates: [],
};

/** Builds the file to write, and says which photos it needs beside it. */
export function packBackup(
  data: BackupData,
  opts: { revision: number; now: number; savedBy?: 'phone' | 'computer'; pro?: boolean },
): Backup {
  const names = new Set<string>();
  const portable = mapStrings(data, (s) => {
    const name = photoName(s);
    if (!name) return s;
    names.add(name);
    return PHOTO_PREFIX + name;
  });
  return {
    app: 'skrybix',
    version: BACKUP_VERSION,
    revision: opts.revision,
    savedAt: new Date(opts.now).toISOString(),
    savedBy: opts.savedBy ?? 'phone',
    photos: [...names].sort(),
    meta: { pro: !!opts.pro },
    data: portable,
  };
}

/** Turns the portable photo names back into this phone's own addresses. `dir` is the photos folder, no trailing slash. */
export function unpackData(backup: Backup, dir: string): BackupData {
  return mapStrings(backup.data, (s) => (s.startsWith(PHOTO_PREFIX) ? `${dir}/${s.slice(PHOTO_PREFIX.length)}` : s));
}


/**
 * Inner shape checking. A backup is restored whole or refused whole, so one bad sale, record,
 * item, profile field, note or template refuses the file. Fields a layout version may leave out
 * stay optional, and fields this version does not know are allowed, so an older file still reads.
 * What is present must be the right kind of thing, and the identity a restore leans on must be there.
 */
type Shape = Record<string, unknown>;
const isShape = (v: unknown): v is Shape => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o: Shape, k: string) => k in o && o[k] !== undefined;
const isText = (v: unknown) => typeof v === 'string';
const isNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isWhole = (v: unknown) => isNumber(v) && Number.isInteger(v);
const isBool = (v: unknown) => typeof v === 'boolean';
const oneOf = (...values: string[]) => (v: unknown) => typeof v === 'string' && values.includes(v);
const orNull = (check: (v: unknown) => boolean) => (v: unknown) => v === null || check(v);
const listOf = (check: (v: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(check);
const recordOf = (check: (v: unknown) => boolean) => (v: unknown) => isShape(v) && Object.values(v).every(check);
/** Every named field that is present passes its check, and every required field is present. */
const fields = (o: Shape, checks: Record<string, (v: unknown) => boolean>, required: string[] = []) =>
  required.every((k) => has(o, k)) && Object.entries(checks).every(([k, check]) => !has(o, k) || check(o[k]));

const isSaleTime = (v: unknown) => isShape(v) && fields(v, { day: isText, time: isText }, ['day', 'time']);
const isFormat = oneOf('commons', 'generic');
const isKind = oneOf('sale', 'auction');

const isProfile = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      sellerName: isText, sellerNumber: isText, shipping: isText, shippingDays: listOf(isWhole), payment: isText,
      timeZone: isText, marketZone: isText, claimRules: isText, defaultFormat: isFormat, facebookName: isText,
      payWindowHours: isNumber, growerNumber: isText, growerBusiness: isText, venueName: isText, city: isText,
      state: isText, zip: isText, contactHours: isNumber, formLink: isText, weightOz: orNull(isNumber),
    },
    ['sellerName'],
  );

const isPlant = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      id: isText, name: isText, noid: isBool, price: orNull(isNumber), cost: orNull(isNumber), kind: isKind,
      photoUri: orNull(isText), photoUris: listOf(isText), notes: isText, sold: isBool, createdAt: isText,
    },
    ['id', 'name'],
  );

const isLot = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      number: isWhole, plantId: orNull(isText), name: isText, noid: isBool, price: orNull(isNumber),
      description: isText, photoUri: orNull(isText), photoUris: listOf(isText),
    },
    ['number'],
  );

const isCheckoutResponse = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      row: isWhole, timestamp: isText, saleName: isText, facebookName: isText, email: isText, shipToName: isText,
      street: isText, city: isText, state: isText, zip: isText, pickup: isBool, paymentMethod: isText, note: isText,
    },
    ['row'],
  );

const isCheckout = (v: unknown) =>
  isShape(v) && fields(v, { responses: listOf(isCheckoutResponse), importedMs: isNumber, links: recordOf(isText) }, ['responses']);

const isFulfillment = (v: unknown) =>
  isShape(v) &&
  fields(v, {
    shipped: isBool, tracking: isText, weightOz: orNull(isNumber), shippingCharge: orNull(isNumber),
    packed: isBool, paidVia: isText,
  });

const isIntakeDraft = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      screens: listOf(listOf(isText)), removed: listOf(isWhole), skipped: listOf(isWhole), lot: isWhole,
      added: recordOf((a) => isShape(a) && fields(a, { name: isText, lot: isWhole, kind: oneOf('claim', 'next') }, ['name', 'lot', 'kind'])),
    },
    ['screens', 'removed', 'added'],
  );

const isOffer = (v: unknown) =>
  isShape(v) &&
  fields(v, { lot: isWhole, from: isText, to: orNull(isText), sentMs: isNumber, outcome: oneOf('took', 'passed') }, ['lot', 'from', 'to', 'sentMs']);

const isSale = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      id: isText, formatId: isFormat, kind: isKind, opens: orNull(isSaleTime), closes: orNull(isSaleTime),
      closeCall: isText, endsAt: orNull(isSaleTime), claimRules: isText, name: isText, note: isText,
      contactHours: isNumber, checkout: isCheckout, shippingCost: orNull(isNumber), otherCosts: orNull(isNumber),
      fulfillment: recordOf(isFulfillment), crossListing: isText, lots: listOf(isLot), lastLotNumber: isWhole,
      postedAt: isText, claimText: isText, intakeDraft: isIntakeDraft,
      intakeLeftOut: (x) => isShape(x) && fields(x, { count: isWhole, lines: listOf(isText) }, ['count', 'lines']),
      closedAt: isText, leftovers: listOf(isLot), closedMs: isNumber, shippingCharge: orNull(isNumber),
      claimOrder: recordOf(listOf(isText)), offers: listOf(isOffer), createdAt: isText,
    },
    ['id', 'lots'],
  );

const isRecord = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    {
      id: isText, saleId: orNull(isText), lotNumber: orNull(isWhole), plantName: isText, buyer: isText,
      price: orNull(isNumber), date: isText, payment: oneOf('paid', 'never'), paidDate: isText,
    },
    ['id', 'date'],
  );

const isTemplate = (v: unknown) =>
  isShape(v) &&
  fields(
    v,
    { id: isText, name: isText, venueId: isText, kind: isKind, claimRules: isText, crossListing: isText, note: isText, contactHours: isNumber },
    ['id', 'name'],
  );

function isBackupData(v: unknown): v is Partial<BackupData> {
  return (
    isShape(v) &&
    fields(v, {
      profile: orNull(isProfile), plants: listOf(isPlant), sales: listOf(isSale), records: listOf(isRecord),
      buyerNotes: recordOf(isText), leftoversDone: listOf(isText), templates: listOf(isTemplate),
    })
  );
}

export type Parsed = { ok: true; backup: Backup } | { ok: false; error: string };

/** Reads a backup file, refusing anything that is not one, or that a newer Skrybix wrote. */
export function parseBackup(text: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The backup file could not be read.' };
  }
  const b = raw as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== 'skrybix' || typeof b.version !== 'number') {
    return { ok: false, error: 'That file is not a Skrybix backup.' };
  }
  if (b.version > BACKUP_VERSION) {
    return { ok: false, error: 'This backup was made by a newer Skrybix. Update the app, then try again.' };
  }
  const outer = b as unknown as Shape;
  const sound =
    Number.isInteger(b.version) &&
    b.version >= 1 &&
    fields(outer, {
      revision: isWhole, savedAt: isText, savedBy: oneOf('phone', 'computer'), photos: listOf(isText),
      meta: (m) => isShape(m) && fields(m, { pro: isBool }),
    }) &&
    (!has(outer, 'data') || isBackupData(outer.data));
  if (!sound) return { ok: false, error: 'That backup file is damaged, so nothing was restored.' };
  const d: Partial<BackupData> = isBackupData(outer.data) ? outer.data : {};
  return {
    ok: true,
    backup: {
      app: 'skrybix',
      version: b.version,
      revision: Number.isFinite(b.revision) ? (b.revision as number) : 0,
      savedAt: typeof b.savedAt === 'string' ? b.savedAt : '',
      savedBy: b.savedBy === 'computer' ? 'computer' : 'phone',
      meta: { pro: (b as { meta?: { pro?: unknown } }).meta?.pro === true },
      photos: Array.isArray(b.photos) ? b.photos.filter((p): p is string => typeof p === 'string') : [],
      data: {
        profile: d.profile ?? null,
        plants: Array.isArray(d.plants) ? d.plants : [],
        sales: Array.isArray(d.sales) ? d.sales : [],
        records: Array.isArray(d.records) ? d.records : [],
        buyerNotes: d.buyerNotes && typeof d.buyerNotes === 'object' ? d.buyerNotes : {},
        leftoversDone: Array.isArray(d.leftoversDone) ? d.leftoversDone : [],
        templates: Array.isArray(d.templates) ? d.templates : [],
      },
    },
  };
}

/** True when there is anything in the data worth protecting from a restore. */
export function hasData(d: BackupData): boolean {
  return !!d.profile || d.plants.length > 0 || d.sales.length > 0 || d.records.length > 0;
}

/** "12 items, 3 sales, 9 sale records" for the restore question. */
export function summary(b: Backup): string {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return [n(b.data.plants.length, 'item', 'items'), n(b.data.sales.length, 'sale', 'sales'), n(b.data.records.length, 'sale record', 'sale records')].join(', ');
}

/** The part of the backup that shows a change: the data, without the revision or the time. */
export function fingerprint(d: BackupData): string {
  return JSON.stringify(d);
}

/** A short stamp of the data, small enough to keep on the phone, so a backup is skipped when nothing changed since the last one. */
export function digest(d: BackupData): string {
  const text = fingerprint(d);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${text.length}:${h.toString(36)}`;
}

/** What the scheduler needs to know to decide whether to back up now. */
export interface BackupClock {
  connected: boolean;
  allowed: boolean;
  /** Something changed since the last backup. */
  dirty: boolean;
  lastAt: number | null;
  now: number;
  /** A sale just closed, so back up without waiting out the gap. */
  closedNow: boolean;
  /** A write is already running, or another device changed the backup and the seller has not chosen yet. */
  blocked: boolean;
}

/** The regular schedule while the app is open: at most one backup every ten minutes. */
export const BACKUP_GAP_MS = 10 * 60_000;

export function shouldBackUp(c: BackupClock): boolean {
  if (!c.connected || !c.allowed || !c.dirty || c.blocked) return false;
  if (c.closedNow) return true;
  return c.lastAt === null || c.now - c.lastAt >= BACKUP_GAP_MS;
}

/**
 * Takes out every reference to a photo file the phone does not have, so nothing points at a photo
 * that is not there. `dir` is the photos folder, no trailing slash. Returns how many photos were left out.
 */
export function dropMissingPhotos(data: BackupData, dir: string, missing: Set<string>): { data: BackupData; dropped: number } {
  const gone = new Set([...missing].map((n) => `${dir}/${n}`));
  let dropped = 0;
  const walk = <T,>(value: T): T => {
    if (Array.isArray(value)) return value.filter((v) => !(typeof v === 'string' && gone.has(v))).map(walk) as unknown as T;
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) out[k] = typeof v === 'string' && gone.has(v) ? null : walk(v);
      return out as T;
    }
    return value;
  };
  for (const n of missing) if (n) dropped += 1;
  return { data: walk(data), dropped };
}

/** How often a phone with nothing unsaved looks at Drive for changes made on the computer. */
export const PULL_GAP_MS = 5 * 60_000;

/**
 * True when the phone should look at Drive for a newer copy. Only a phone with nothing unsaved does,
 * so what the seller just did on the phone is never replaced; if both changed, the backup itself
 * notices and asks.
 */
export function shouldPull(c: { connected: boolean; allowed: boolean; dirty: boolean; blocked: boolean; lastLook: number | null; now: number }): boolean {
  if (!c.connected || !c.allowed || c.dirty || c.blocked) return false;
  return c.lastLook === null || c.now - c.lastLook >= PULL_GAP_MS;
}

/** The next revision of a backup that the computer changed: same photos and Pro marker, new data. */
export function rewriteBackup(prev: Backup, data: BackupData, opts: { now: number }): Backup {
  return { ...prev, revision: prev.revision + 1, savedAt: new Date(opts.now).toISOString(), savedBy: 'computer', data };
}

/**
 * What a backup entry may say, in this order. A version with no Drive backup says so first,
 * whatever the seller has paid for, so a free seller is never sent to the paywall for a
 * feature this version does not have.
 */
export function backupGate(available: boolean, pro: boolean): 'notHere' | 'pro' | 'open' {
  if (!available) return 'notHere';
  return pro ? 'open' : 'pro';
}
