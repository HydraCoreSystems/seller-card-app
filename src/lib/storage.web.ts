// The web build is for trying the app in a browser. It keeps data in this browser only.
// A value that cannot be read is kept aside, never silently dropped.
const readRaw = (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null;
const writeRaw = (key: string, raw: string): void => {
  if (!globalThis.localStorage) throw new Error('Browser storage is not available.');
  globalThis.localStorage.setItem(key, raw);
};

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
 * Writes related keys together. Browser storage has no transaction, so every value is turned
 * into text first and the earlier copy of each key is put back if any write fails.
 * True only when the whole batch landed.
 */
export async function saveJsonMany(entries: readonly (readonly [string, unknown])[]): Promise<boolean> {
  if (!entries.length) return true;
  let pairs: [string, string][];
  try {
    pairs = serialize(entries);
  } catch {
    return false;
  }
  const before = new Map<string, string | null>();
  try {
    for (const [key] of pairs) before.set(key, readRaw(key));
    for (const [key, raw] of pairs) writeRaw(key, raw);
    return true;
  } catch {
    for (const [key, raw] of before) {
      try {
        if (raw === null) globalThis.localStorage?.removeItem(key);
        else writeRaw(key, raw);
      } catch {
        // The browser refused the way back too. The caller still tells the seller the save failed.
      }
    }
    return false;
  }
}
