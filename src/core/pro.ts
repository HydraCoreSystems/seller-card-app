/**
 * The checkout chain is a Pro feature. A free seller sees it explained in plain words and never
 * sees it broken or half working: the chain's screens, fields and lines simply aren't there until
 * Pro is on. The free tier is exactly as strong as it was before the chain.
 */

import { BACKUP_POINT } from './backupCopy';
import { INVOICE_POINT, PROFIT_POINT } from './profitCopy';

export const PRO_TITLE = 'Checkout, from the sale to the shipping label';

export const PRO_POINTS = [
  'A buyer contact deadline in your announcement, printed as a real clock time.',
  'One short checkout form for your winners, in your own Google account.',
  'Form responses matched to your winners by Facebook name. A name that matches nobody is flagged for you, never guessed at.',
  'A rundown that follows each winner from won, to form in, to paid, to shipped.',
  'A packing list you can print, from your paid buyers.',
  'A label file for Pirate Ship’s batch upload, for paid buyers only.',
  BACKUP_POINT,
  PROFIT_POINT,
  INVOICE_POINT,
] as const;

/** What Pro offers on this phone. Backup to Drive is not built for Android yet, so it is never promised there. */
export function proPointsFor(platform: string): readonly string[] {
  return platform === 'ios' ? PRO_POINTS : PRO_POINTS.filter((p) => p !== BACKUP_POINT);
}

export const PRO_PRIVACY =
  'No account with us, no server of ours, and no buyer data on our side. Your form, your sheet and your files stay on your phone and in your own Google account.';
