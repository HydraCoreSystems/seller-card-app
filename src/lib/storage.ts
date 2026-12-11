import { Storage } from 'expo-sqlite/kv-store';

// Everything lives in a small SQLite file on the phone, apart from what the seller chooses to
// back up, export or share. A value that cannot be read is kept aside, never silently dropped.
const readRaw = (key: string): string | null => Storage.getItemSync(key);
const writeRaw = (key: string, raw: string): void => Storage.setItemSync(key, raw);

/** A saved value that could not be read, kept word for word under its own key. */
export interface QuarantinedValue {
  key: string;
  quarantineKey: string;
  raw: string;
  /** True when the kept copy is on the device, false when even that write failed and it lives only in memory. */
  saved: boolean;
}

const quarantined = new Map<string, QuarantinedValue>();
const readFailures = new Set<string>();

const quarantineKeyFor = (key: string, n: number) => (n === 1 ? `${key}.quarantine.v1` : `${key}.quarantine.v1.${n}`);

function quarantine(key: string, raw: string): void {
  let quarantineKey = quarantineKeyFor(key, 1);
  let saved = false;
  try {
    // A kept copy is never overwritten. A second, different corrupt value gets the next key.
    for (let n = 1; ; n += 1) {
      quarantineKey = quarantineKeyFor(key, n);
      const already = readRaw(quarantineKey);
      if (already === raw) {
        saved = true;
        break;
      }
      if (already === null) {
        writeRaw(quarantineKey, raw);
        saved = true;
        break;
      }
    }
  } catch {
    saved = false;
  }
  quarantined.set(quarantineKey, { key, quarantineKey, raw, saved });
}

export function loadJson<T>(key: string, fallback: T): T {
  let raw: string | null;
  try {
    raw = readRaw(key);
  } catch {
    readFailures.add(key);
    return fallback;
  }
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    quarantine(key, raw);
    return fallback;
  }
}

/** Every kept corrupt value for these keys, including ones kept on an earlier launch. */
export function quarantinedValues(keys: readonly string[] = []): QuarantinedValue[] {
  for (const key of keys) {
    try {
      for (let n = 1; ; n += 1) {
        const quarantineKey = quarantineKeyFor(key, n);
        const raw = readRaw(quarantineKey);
        if (raw === null) break;
        if (!quarantined.has(quarantineKey)) quarantined.set(quarantineKey, { key, quarantineKey, raw, saved: true });
      }
    } catch {
      readFailures.add(key);
    }
  }
  return [...quarantined.values()].filter((q) => !keys.length || keys.includes(q.key));
}

/** Keys the device storage itself refused to read. */
export function storageReadFailures(): string[] {
  return [...readFailures];
}

function serialize(entries: readonly (readonly [string, unknown])[]): [string, string][] {
  return entries.map(([key, value]) => {
    const text = JSON.stringify(value);
    if (typeof text !== 'string') throw new Error('A value could not be saved.');
    return [key, text];
  });
}

export function saveJson(key: string, value: unknown): boolean {
  try {
    writeRaw(key, serialize([[key, value]])[0][1]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Writes related keys together. Every value is turned into text first, then the SQLite store
 * writes the whole batch in one transaction, so a failure leaves the earlier copy of every key
 * in place rather than half of one change. True only when the whole batch landed.
 */
export async function saveJsonMany(entries: readonly (readonly [string, unknown])[]): Promise<boolean> {
  if (!entries.length) return true;
  try {
    await Storage.multiSet(serialize(entries));
    return true;
  } catch {
    return false;
  }
}
