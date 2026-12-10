/**
 * What the setup walk reads from and writes to the profile. The walk never keeps a second copy of
 * the seller's lines: each Next writes straight to the profile.
 */
import { numberLots } from './sale';
import type { FormatId, Plant, Profile, Sale } from './types';

export interface WalkValues {
  roomName: string;
  formatId: FormatId;
  sellerName: string;
  number: string;
  zip: string;
  city: string;
  state: string;
  shipping: string;
  payment: string;
  formLink: string;
}

export const BLANK_VALUES: WalkValues = {
  roomName: '', formatId: 'generic', sellerName: '', number: '', zip: '', city: '', state: '', shipping: '', payment: '', formLink: '',
};

/** US time zone labels for the zone names a phone reports. Anything else is left for the seller to type in Profile. */
const ZONE_LABELS: Record<string, string> = {
  'America/New_York': 'Eastern', 'America/Detroit': 'Eastern', 'America/Indiana/Indianapolis': 'Eastern', 'America/Kentucky/Louisville': 'Eastern', 'America/Toronto': 'Eastern',
  'America/Chicago': 'Central', 'America/Menominee': 'Central', 'America/Indiana/Knox': 'Central', 'America/Winnipeg': 'Central',
  'America/Denver': 'Mountain', 'America/Boise': 'Mountain', 'America/Phoenix': 'Mountain', 'America/Edmonton': 'Mountain',
  'America/Los_Angeles': 'Pacific', 'America/Vancouver': 'Pacific',
  'America/Anchorage': 'Alaska', 'America/Juneau': 'Alaska',
  'Pacific/Honolulu': 'Hawaii',
};

export const zoneLabelFor = (iana: string | undefined): string => (iana ? ZONE_LABELS[iana] ?? '' : '');

/** What each field of the walk starts with: the profile's own lines. */
export function walkValues(profile: Profile | null): WalkValues {
  if (!profile) return { ...BLANK_VALUES };
  const commons = profile.defaultFormat === 'commons';
  return {
    roomName: '', formatId: profile.defaultFormat, sellerName: profile.sellerName,
    number: (commons ? profile.growerNumber : profile.sellerNumber)?.trim() ?? '',
    zip: profile.zip ?? '', city: profile.city ?? '', state: profile.state ?? '',
    shipping: profile.shipping, payment: profile.payment, formLink: profile.formLink ?? '',
  };
}

/**
 * Writes the walk's values into the profile.
 * A seller's own words are never replaced by an empty value they did not touch: the caller passes
 * what the screen holds, which starts from what the profile already says.
 */
export function applyWalk(base: Profile, values: WalkValues, o: { timeZone?: string }): Profile {
  const withZone: Profile = { ...base, sellerName: values.sellerName.trim(), timeZone: base.timeZone || o.timeZone || '' };
  const commons = values.formatId === 'commons';
  return {
    ...withZone,
    defaultFormat: values.formatId,
    sellerNumber: commons ? withZone.sellerNumber : values.number.trim(),
    growerNumber: commons ? values.number.trim() : withZone.growerNumber ?? '',
    zip: values.zip, city: values.city, state: values.state.trim().toUpperCase(),
    shipping: values.shipping, payment: values.payment, formLink: values.formLink.trim(),
  };
}

/** An example sale for the last screen, built from the seller's own lines so they see their card. */
export function previewSale(profile: Profile, formatId: FormatId, now = new Date()): Sale {
  const plant: Plant = { id: 'preview', name: 'Blue Pyrex mixing bowl', noid: false, price: 20, kind: 'sale', photoUri: null, notes: 'Chip free, 8 inch', sold: false, createdAt: '' };
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return {
    id: 'preview', formatId, kind: 'sale', opens: { day, time: '19:00' }, closes: null, closeCall: '',
    claimRules: profile.claimRules, crossListing: '', lots: numberLots([plant]), createdAt: day,
  };
}
