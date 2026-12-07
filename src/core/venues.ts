import type { Profile } from './types';

/** How long after a showcase closes a buyer has to send their checkout form, in hours. */
export const DEFAULT_CONTACT_HOURS = 24;
export const CONTACT_HOURS = [12, 24, 36, 48] as const;

/**
 * "Fort Wayne, IN 46802", "Fort Wayne 46802" (no state), "Fort Wayne" or "46802". Null when the room has neither
 * a city nor a ZIP. A state alone prints nothing, and with no city it leads the ZIP: "IN 46802".
 */
export function locationText(profile: Pick<Profile, 'city' | 'zip'> & { state?: string }): string | null {
  const city = profile.city?.trim() ?? '';
  const state = profile.state?.trim() ?? '';
  const zip = profile.zip?.trim() ?? '';
  if (!city && !zip) return null;
  const place = city && state ? `${city}, ${state}` : city;
  return [place, !city ? state : '', zip].filter(Boolean).join(' ');
}
