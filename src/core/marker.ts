/** The circle on a stamped photo: the Commons Verified Grower seal, drawn when the seller has a grower number. */
import { sealShapes, type Shape } from './seal';
import { stampText, type StampText } from './stamp';
import type { FormatId, Profile } from './types';

export interface Marker {
  number: string;
}

/** The marker for a profile, or null when it has no grower number. */
export function markerFor(profile: Profile, formatId: FormatId = profile.defaultFormat): Marker | null {
  // The Commons seal is drawn for a grower number and nothing else.
  const number = formatId === 'commons' ? profile.growerNumber?.trim() || null : null;
  if (!number) return null;
  return { number };
}

/** The band text for a profile. */
export function stampFor(profile: Profile, day: string, formatId: FormatId = profile.defaultFormat): StampText {
  const marker = markerFor(profile, formatId);
  return stampText(profile.sellerName, profile.sellerNumber, day, marker?.number ?? null);
}

/** The seal's shapes for a marker. */
export function markerShapes(marker: Marker, cx: number, cy: number, diameter: number): Shape[] {
  return sealShapes(marker.number, cx, cy, diameter);
}
