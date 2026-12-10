/**
 * Pro in the store product. The only thing that unlocks the checkout chain is an active
 * subscription to one of the two plans below, sold by Apple on iPhone and iPad and by Google Play on
 * Android. Everything here is plain logic with no native code in it, so it is tested without a phone.
 *
 * The prices live on the store's side and are shown from the store's own answer. The seven day free
 * trial is set on the annual plan in the store console, and the app only ever says "free trial"
 * when the store reports one for the person looking.
 */

export const PRO_MONTHLY = 'com.gatheringmoss.sellercard.pro.monthly';
export const PRO_ANNUAL = 'com.gatheringmoss.sellercard.pro.annual';
export const PRO_SKUS = [PRO_ANNUAL, PRO_MONTHLY] as const;

/** What the app remembers about a paid subscription, so Pro stays on when the phone is offline. */
export interface Entitlement {
  /** When the current paid period ends, in milliseconds. */
  until: number;
}

/**
 * Google Play does not hand the app an end date for a subscription. It lists what is paid and current
 * right now. So on Android a confirmed answer keeps Pro on for this long, with no signal, and each
 * new confirmation starts the clock again. After that Pro is off until the store confirms it.
 */
export const ANDROID_GRACE_MS = 3 * 86_400_000;

/** The slice of the store's answer this app reads. */
export interface ActiveSub {
  productId: string;
  isActive: boolean;
  expirationDateIOS?: number | null;
}

/** True while the remembered period has not ended. */
export function isEntitled(e: Entitlement | null | undefined, now: number): boolean {
  return !!e && Number.isFinite(e.until) && e.until > now;
}

/** The latest period end across the active Pro subscriptions, or null when there is none. */
export function entitlementFrom(subs: ActiveSub[], now: number): Entitlement | null {
  let until = 0;
  for (const s of subs) {
    if (!s.isActive || !(PRO_SKUS as readonly string[]).includes(s.productId)) continue;
    // An active subscription with no date from the store counts for a day, then is asked about again.
    const end = typeof s.expirationDateIOS === 'number' && s.expirationDateIOS > 0 ? s.expirationDateIOS : now + 86_400_000;
    until = Math.max(until, end);
  }
  return until > now ? { until } : null;
}

/** The slice of a Google Play purchase this app reads. */
export interface HeldPurchase {
  productId: string;
  purchaseState?: string | null;
  isAcknowledgedAndroid?: boolean | null;
  isSuspendedAndroid?: boolean | null;
}

export interface PlayAnswer<T extends HeldPurchase> {
  /** Set only when a Pro plan is paid and current. */
  entitlement: Entitlement | null;
  /** A Pro purchase exists that Google has not finished charging for. It never turns Pro on. */
  pending: boolean;
  /** Paid Pro purchases the app must still acknowledge to Google, or Google refunds them after three days. */
  unacknowledged: T[];
}

/** Reads what Google Play currently holds. Only a purchased, unsuspended Pro plan counts. */
export function entitlementFromPurchases<T extends HeldPurchase>(held: T[], now: number): PlayAnswer<T> {
  const pro = held.filter((h) => (PRO_SKUS as readonly string[]).includes(h.productId));
  const paid = pro.filter((h) => h.purchaseState === 'purchased' && !h.isSuspendedAndroid);
  return {
    entitlement: paid.length ? { until: now + ANDROID_GRACE_MS } : null,
    pending: pro.some((h) => h.purchaseState === 'pending'),
    unacknowledged: paid.filter((h) => !h.isAcknowledgedAndroid),
  };
}

/** The slice of a store product the paywall reads. */
export interface PlanProduct {
  id: string;
  displayPrice: string;
  /** Google Play: the free trial this person can get, from the store's own offers. */
  trial?: { count: number; unit: string } | null;
  /** Google Play: the offer to buy, so the purchase names exactly the plan the person saw. */
  offerToken?: string | null;
  introductoryPricePaymentModeIOS?: string | null;
  introductoryPriceNumberOfPeriodsIOS?: string | null;
  introductoryPriceSubscriptionPeriodIOS?: string | null;
}

const UNIT_WORDS: Record<string, string> = { day: 'day', week: 'week', month: 'month', year: 'year' };

/** "7 day" style length of a free trial from the store's own data, or null when there is no free trial. */
export function trialLength(p: PlanProduct, eligible: boolean): { count: number; unit: string } | null {
  if (!eligible) return null;
  if (p.trial !== undefined) return p.trial;
  if (p.introductoryPricePaymentModeIOS !== 'free-trial') return null;
  const unit = UNIT_WORDS[String(p.introductoryPriceSubscriptionPeriodIOS ?? '').toLowerCase()];
  const count = Number(p.introductoryPriceNumberOfPeriodsIOS);
  if (!unit || !Number.isFinite(count) || count < 1) return null;
  // The store counts a week as one period of a week, which people read better as days.
  return unit === 'week' ? { count: count * 7, unit: 'day' } : { count, unit };
}

/** "7 days free" or null. */
export function trialBadge(p: PlanProduct, eligible: boolean): string | null {
  const t = trialLength(p, eligible);
  return t ? `${t.count} ${t.unit}${t.count === 1 ? '' : 's'} free` : null;
}

/** What the plan costs and when it renews, with the trial said first when there is one. */
export function planLine(p: PlanProduct, eligible: boolean): string {
  const per = p.id === PRO_ANNUAL ? 'year' : 'month';
  const t = trialLength(p, eligible);
  if (!t) return `${p.displayPrice} a ${per}`;
  return `${t.count} ${t.unit}${t.count === 1 ? '' : 's'} free, then ${p.displayPrice} a ${per}`;
}

/** Plans in the order the paywall shows them: monthly first, then annual. Anything else the store sends is dropped. */
export function orderPlans<T extends { id: string }>(products: T[]): T[] {
  return ([PRO_MONTHLY, PRO_ANNUAL] as string[]).map((id) => products.find((p) => p.id === id)).filter((p): p is T => !!p);
}

/** Whether this build can sell Pro at all: the App Store on iPhone and iPad, Google Play on Android. */
export function canSell(platform: string): boolean {
  return platform === 'ios' || platform === 'android';
}

/** "P7D", "P1W", "P1M", "P1Y" from Google Play as a count and a unit. */
export function parseIsoPeriod(iso: string | null | undefined): { count: number; unit: string } | null {
  const m = /^P(\d+)([DWMY])$/.exec(String(iso ?? ''));
  if (!m) return null;
  const count = Number(m[1]);
  const unit = { D: 'day', W: 'week', M: 'month', Y: 'year' }[m[2] as 'D' | 'W' | 'M' | 'Y'];
  if (!count) return null;
  return unit === 'week' ? { count: count * 7, unit: 'day' } : { count, unit };
}

interface PlayPhase { billingPeriod: string; formattedPrice: string; priceAmountMicros: string; recurrenceMode?: number }
export interface PlayOffer {
  id?: string | null;
  basePlanIdAndroid?: string | null;
  offerTokenAndroid?: string | null;
  pricingPhasesAndroid?: { pricingPhaseList: PlayPhase[] } | null;
}

/**
 * One Google Play subscription as a paywall plan. Play lists only the offers this person can use,
 * so a free trial offer being present is the store saying they are eligible. The price shown is the
 * regular price, the last phase of the plain base plan offer, never a trial phase.
 */
export function playPlan(product: { id: string; displayPrice: string; subscriptionOffers?: PlayOffer[] | null }): PlanProduct {
  const offers = product.subscriptionOffers ?? [];
  const phases = (o: PlayOffer) => o.pricingPhasesAndroid?.pricingPhaseList ?? [];
  const isTrial = (o: PlayOffer) => phases(o).length > 1 && Number(phases(o)[0].priceAmountMicros) === 0;
  const base = offers.find((o) => !o.id && phases(o).length === 1) ?? offers.find((o) => !isTrial(o)) ?? offers[0];
  const trialOffer = offers.find(isTrial);
  const regular = base ? phases(base).slice(-1)[0] : undefined;
  const trial = trialOffer ? parseIsoPeriod(phases(trialOffer)[0].billingPeriod) : null;
  const chosen = trial && trialOffer ? trialOffer : base;
  return {
    id: product.id,
    displayPrice: regular?.formattedPrice ?? product.displayPrice,
    trial,
    offerToken: chosen?.offerTokenAndroid ?? null,
  };
}

/** What the person is told when a purchase did not finish. Each one says whether they were charged. */
export function purchaseFailureMessage(code: string | undefined): string {
  switch (code) {
    case 'user-cancelled':
      return 'The purchase was canceled. You were not charged.';
    case 'pending':
    case 'deferred-payment':
      return 'Your payment is waiting for approval. Pro turns on as soon as the store confirms it. You were not charged twice.';
    case 'already-owned':
      return 'You already have this subscription. Tap Restore purchases and Pro comes back.';
    case 'network-error':
    case 'service-timeout':
    case 'service-disconnected':
    case 'billing-unavailable':
    case 'iap-not-available':
      return 'The store could not be reached. You were not charged. Check your connection and try again.';
    default:
      return 'The purchase did not go through. You were not charged.';
  }
}

export const PAYWALL_TITLE = 'Skrybix Pro';

export const SUBSCRIPTION_TERMS = [
  'Payment is charged to your Apple Account at confirmation of purchase.',
  'The subscription renews automatically unless it is turned off at least 24 hours before the end of the current period.',
  'Your account is charged for renewal within 24 hours before the end of the current period.',
  'Manage or cancel any time in your Apple Account settings. A free trial you do not cancel in time turns into a paid subscription.',
] as const;

export const PLAY_SUBSCRIPTION_TERMS = [
  'Payment is charged to your Google Play account at confirmation of purchase.',
  'The subscription renews automatically until you cancel it.',
  'Manage or cancel any time in Google Play, under Payments and subscriptions. Cancel before a free trial ends and you are not charged.',
] as const;

export const subscriptionTerms = (platform: string): readonly string[] => (platform === 'android' ? PLAY_SUBSCRIPTION_TERMS : SUBSCRIPTION_TERMS);

export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
export const PLAY_TERMS_URL = 'https://play.google.com/about/play-terms/';
export const termsUrl = (platform: string): string => (platform === 'android' ? PLAY_TERMS_URL : TERMS_URL);
