/**
 * Market time. A sale's clock times are the market's, typed by a seller and read by buyers in the room, so
 * they live in one named time zone and never in whatever zone a phone happens to be in. Everything here
 * works from the zone's name, so daylight saving is handled by the zone's own rules, never a fixed offset.
 */
import type { Profile, SaleTime } from './types';

export const DEFAULT_MARKET_ZONE = 'America/New_York';

/** The zones a seller can pick. The label is what cards and screens say. */
export const MARKET_ZONES: { label: string; iana: string }[] = [
  { label: 'Eastern', iana: 'America/New_York' },
  { label: 'Central', iana: 'America/Chicago' },
  { label: 'Mountain', iana: 'America/Denver' },
  { label: 'Arizona', iana: 'America/Phoenix' },
  { label: 'Pacific', iana: 'America/Los_Angeles' },
  { label: 'Alaska', iana: 'America/Anchorage' },
  { label: 'Hawaii', iana: 'Pacific/Honolulu' },
];

export const zoneLabelOf = (iana: string): string => MARKET_ZONES.find((z) => z.iana === iana)?.label ?? iana;
export const zoneIanaOf = (label: string): string | null => MARKET_ZONES.find((z) => z.label === label.trim())?.iana ?? null;

/** The zone the phone itself is in. */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_MARKET_ZONE;
  } catch {
    return DEFAULT_MARKET_ZONE;
  }
}

type ZoneSource = Pick<Profile, 'timeZone'> & { marketZone?: string };

/**
 * The seller's market zone. The setting wins. A profile from before the setting carries only the label it
 * printed on cards, so a known label keeps its zone, and a seller who never touched it gets Eastern. A
 * label the app has no zone for, like "UK time", stays on the phone's own zone so nothing shifts.
 */
export function marketZoneOf(profile: ZoneSource | null | undefined): string {
  if (!profile) return DEFAULT_MARKET_ZONE;
  if (profile.marketZone && validZone(profile.marketZone)) return profile.marketZone;
  const label = profile.timeZone?.trim() ?? '';
  if (!label) return DEFAULT_MARKET_ZONE;
  return zoneIanaOf(label) ?? deviceZone();
}

/** The word cards and screens print after a market time. */
export function marketLabelOf(profile: ZoneSource | null | undefined): string {
  if (!profile) return zoneLabelOf(DEFAULT_MARKET_ZONE);
  const custom = profile.timeZone?.trim();
  if (custom && !zoneIanaOf(custom) && !profile.marketZone) return custom;
  return zoneLabelOf(marketZoneOf(profile));
}

function validZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function parts(ms: number, zone: string): Record<string, number> {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    formatters.set(zone, f);
  }
  const out: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}

/** How far ahead of UTC the zone's clock is at that instant, in milliseconds. */
export function offsetAt(ms: number, zone: string): number {
  const p = parts(ms, zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** A clock time on a calendar day in the named zone, as one instant. A time the clock skips lands just after the gap. */
export function wallToMs(t: SaleTime, zone: string): number {
  const [y, m, d] = t.day.split(/\D/).map(Number);
  const [hh, mm] = t.time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetAt(guess, zone);
  return guess - offsetAt(first, zone);
}

/** An instant as the day and clock time on the named zone's wall. */
export function msToWall(ms: number, zone: string): SaleTime {
  const p = parts(ms, zone);
  const two = (n: number) => String(n).padStart(2, '0');
  return { day: `${p.year}-${two(p.month)}-${two(p.day)}`, time: `${two(p.hour % 24)}:${two(p.minute)}` };
}

/** Today's date on the market's calendar, which can differ from the phone's for a few hours. */
export function marketToday(profile: ZoneSource | null | undefined, now: number = Date.now()): string {
  return msToWall(now, marketZoneOf(profile)).day;
}

/** True when the phone's clock and the market's clock read differently at that instant. */
export function clocksDiffer(ms: number, market: string, device: string = deviceZone()): boolean {
  return offsetAt(ms, market) !== offsetAt(ms, device);
}

/**
 * The seller's own clock for a market time, like "4:00 PM your time". Null when the two clocks agree, so
 * nothing is added for a seller in the market's own zone. A different calendar day is named.
 */
export function yourTimeOf(ms: number, market: string, device: string = deviceZone()): string | null {
  if (!clocksDiffer(ms, market, device)) return null;
  const mine = msToWall(ms, device);
  const theirs = msToWall(ms, market);
  const [h, m] = mine.time.split(':').map(Number);
  const clock = `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  if (mine.day === theirs.day) return `${clock} your time`;
  const [y, mo, d] = mine.day.split('-').map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow]} ${clock} your time`;
}

/** What to save on the profile when the seller picks a zone in the list. "other" clears the pick and leaves the label to type. */
export function zonePatch(choice: string): { timeZone: string; marketZone: string | undefined } {
  const iana = zoneIanaOf(choice);
  return iana ? { timeZone: choice, marketZone: iana } : { timeZone: '', marketZone: undefined };
}

/** The choice to show selected for a profile: its zone's label, or "other" for a zone typed in by hand. */
export function zoneChoiceOf(profile: ZoneSource): string {
  const label = profile.timeZone?.trim() ?? '';
  if (!label && !profile.marketZone) return DEFAULT_ZONE_LABEL;
  if (profile.marketZone) return MARKET_ZONES.find((z) => z.iana === profile.marketZone)?.label ?? 'other';
  return zoneIanaOf(label) ? label : 'other';
}

const DEFAULT_ZONE_LABEL = zoneLabelOf(DEFAULT_MARKET_ZONE);
