import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { announcementFor } from '../src/core/announce';
import {
  PAYWALL_TITLE,
  PRO_ANNUAL,
  PRO_MONTHLY,
  PRO_SKUS,
  SUBSCRIPTION_TERMS,
  canSell,
  entitlementFrom,
  isEntitled,
  orderPlans,
  ANDROID_GRACE_MS,
  entitlementFromPurchases,
  parseIsoPeriod,
  playPlan,
  purchaseFailureMessage,
  subscriptionTerms,
  termsUrl,
  planLine,
  trialBadge,
  trialLength,
} from '../src/core/entitlement';
import { PRO_POINTS, PRO_PRIVACY, PRO_TITLE } from '../src/core/pro';
import { DASH_PATTERN } from '../src/core/text';
import type { Profile, Sale } from '../src/core/types';
import { numberLots } from '../src/core/sale';

const NOW = Date.parse('2026-11-01T12:00:00Z');
const DAY = 86_400_000;

describe('the two subscription plans', () => {
  it('uses the product ids Apple was given', () => {
    expect(PRO_MONTHLY).toBe('com.gatheringmoss.sellercard.pro.monthly');
    expect(PRO_ANNUAL).toBe('com.gatheringmoss.sellercard.pro.annual');
    expect([...PRO_SKUS].sort()).toEqual([PRO_ANNUAL, PRO_MONTHLY].sort());
  });

  it('shows monthly first and drops any product it does not know', () => {
    const got = orderPlans([{ id: PRO_ANNUAL }, { id: 'other' }, { id: PRO_MONTHLY }]);
    expect(got.map((p) => p.id)).toEqual([PRO_MONTHLY, PRO_ANNUAL]);
  });
});

describe('the entitlement check', () => {
  it('is on only while a paid period has not ended', () => {
    expect(isEntitled({ until: NOW + DAY }, NOW)).toBe(true);
    expect(isEntitled({ until: NOW - 1 }, NOW)).toBe(false);
    expect(isEntitled(null, NOW)).toBe(false);
    expect(isEntitled({ until: Number.NaN }, NOW)).toBe(false);
  });

  it('takes the latest end among active Pro plans', () => {
    const subs = [
      { productId: PRO_MONTHLY, isActive: true, expirationDateIOS: NOW + 5 * DAY },
      { productId: PRO_ANNUAL, isActive: true, expirationDateIOS: NOW + 300 * DAY },
    ];
    expect(entitlementFrom(subs, NOW)).toEqual({ until: NOW + 300 * DAY });
  });

  it('ignores inactive, expired and unknown subscriptions', () => {
    expect(entitlementFrom([{ productId: PRO_ANNUAL, isActive: false, expirationDateIOS: NOW + DAY }], NOW)).toBeNull();
    expect(entitlementFrom([{ productId: PRO_ANNUAL, isActive: true, expirationDateIOS: NOW - DAY }], NOW)).toBeNull();
    expect(entitlementFrom([{ productId: 'com.someone.else', isActive: true, expirationDateIOS: NOW + DAY }], NOW)).toBeNull();
    expect(entitlementFrom([], NOW)).toBeNull();
  });

  it('counts an active plan with no date for one day, then asks again', () => {
    expect(entitlementFrom([{ productId: PRO_MONTHLY, isActive: true }], NOW)).toEqual({ until: NOW + DAY });
  });

  it('sells on iPhone, iPad and Android, and nowhere else', () => {
    expect(canSell('ios')).toBe(true);
    expect(canSell('android')).toBe(true);
    expect(canSell('web')).toBe(false);
  });
});

describe('the free trial wording', () => {
  const annual = {
    id: PRO_ANNUAL,
    displayPrice: '$29.99',
    introductoryPricePaymentModeIOS: 'free-trial',
    introductoryPriceNumberOfPeriodsIOS: '1',
    introductoryPriceSubscriptionPeriodIOS: 'week',
  };
  const monthly = { id: PRO_MONTHLY, displayPrice: '$4.99', introductoryPricePaymentModeIOS: 'empty' };

  it('says 7 days free only when the store reports a free trial and the person can still get it', () => {
    expect(trialLength(annual, true)).toEqual({ count: 7, unit: 'day' });
    expect(trialBadge(annual, true)).toBe('7 days free');
    expect(planLine(annual, true)).toBe('7 days free, then $29.99 a year');
  });

  it('promises no trial to someone who already used it, or when the store did not answer', () => {
    expect(trialLength(annual, false)).toBeNull();
    expect(planLine(annual, false)).toBe('$29.99 a year');
  });

  it('promises no trial on a plan the store did not give one', () => {
    expect(trialLength(monthly, true)).toBeNull();
    expect(planLine(monthly, true)).toBe('$4.99 a month');
  });

  it('reads a trial given in days as days', () => {
    expect(trialBadge({ ...annual, introductoryPriceNumberOfPeriodsIOS: '7', introductoryPriceSubscriptionPeriodIOS: 'day' }, true)).toBe('7 days free');
  });
});

describe('Pro in each build', () => {
  const profile = {
    sellerName: 'Fern', timeZone: 'Eastern', sellerNumber: '', defaultFormat: 'generic', shipping: '', shippingDays: [], payment: '', claimRules: '',
  } as unknown as Profile;
  const sale = {
    id: 's', kind: 'sale', formatId: 'generic', opens: null, closes: null, closeCall: '', claimRules: '', crossListing: '', createdAt: '2026-11-01',
    lots: numberLots([]), endsAt: { day: '2026-11-03', time: '20:00' }, contactHours: 24,
  } as unknown as Sale;

  it('keeps the base announcement exactly as it was while Pro is off', () => {
    expect(announcementFor(profile, sale, false)).not.toContain('Message me within');
  });

  it('adds the buyer contact line in the base build once Pro is on', () => {
    const text = announcementFor(profile, sale, true);
    expect(text).toContain('within');
    expect(text.length).toBeGreaterThan(announcementFor(profile, sale, false).length);
  });

  it('loads the store module lazily, never at import', () => {
    const iap = readFileSync('src/lib/iap.ts', 'utf8');
    expect(iap).not.toMatch(/^import .* from 'expo-iap'/m);
  });

  it('registers the paywall and the plugin', () => {
    expect(readFileSync('src/app/_layout.tsx', 'utf8')).toContain('name="paywall"');
    expect(JSON.parse(readFileSync('app.json', 'utf8')).expo.plugins).toContain('expo-iap');
  });

  it('keeps every word on the paywall free of dashes', () => {
    for (const text of [PAYWALL_TITLE, PRO_TITLE, PRO_PRIVACY, ...PRO_POINTS, ...SUBSCRIPTION_TERMS]) expect(DASH_PATTERN.test(text)).toBe(false);
    const screens = ['src/app/paywall.tsx', 'src/ui/ProExplainer.tsx'].map((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')).join('\n');
    expect(screens).not.toMatch(/—|–|--/);
  });
});

describe('Google Play entitlement', () => {
  const held = (over: Record<string, unknown> = {}) => ({ productId: PRO_MONTHLY, purchaseState: 'purchased', isAcknowledgedAndroid: true, isSuspendedAndroid: false, ...over });

  it('turns Pro on for a paid plan, for the grace time, and counts the clock from each confirmation', () => {
    const a = entitlementFromPurchases([held()], NOW);
    expect(a.entitlement).toEqual({ until: NOW + ANDROID_GRACE_MS });
    expect(isEntitled(a.entitlement, NOW + ANDROID_GRACE_MS - 1)).toBe(true);
    expect(isEntitled(a.entitlement, NOW + ANDROID_GRACE_MS + 1)).toBe(false);
    expect(entitlementFromPurchases([held({ productId: PRO_ANNUAL })], NOW + 5 * DAY).entitlement).toEqual({ until: NOW + 5 * DAY + ANDROID_GRACE_MS });
  });

  it('is off when Google holds nothing, which is how an ended or canceled plan looks', () => {
    expect(entitlementFromPurchases([], NOW).entitlement).toBeNull();
  });

  it('never turns Pro on for a pending payment, and says it is pending', () => {
    const a = entitlementFromPurchases([held({ purchaseState: 'pending', isAcknowledgedAndroid: false })], NOW);
    expect(a.entitlement).toBeNull();
    expect(a.pending).toBe(true);
    expect(a.unacknowledged).toEqual([]);
  });

  it('never turns Pro on for a suspended plan, an unknown state, or another product', () => {
    expect(entitlementFromPurchases([held({ isSuspendedAndroid: true })], NOW).entitlement).toBeNull();
    expect(entitlementFromPurchases([held({ purchaseState: 'unknown' })], NOW).entitlement).toBeNull();
    expect(entitlementFromPurchases([held({ productId: 'something.else' })], NOW).entitlement).toBeNull();
    expect(entitlementFromPurchases([held({ purchaseState: undefined })], NOW).entitlement).toBeNull();
  });

  it('lists every paid purchase that is not acknowledged yet, so Google does not refund it', () => {
    const open = held({ isAcknowledgedAndroid: false });
    const a = entitlementFromPurchases([open, held()], NOW);
    expect(a.unacknowledged).toEqual([open]);
    expect(entitlementFromPurchases([held({ isAcknowledgedAndroid: null })], NOW).unacknowledged).toHaveLength(1);
  });
});

describe('Google Play plans', () => {
  const phase = (price: string, micros: string, period: string) => ({ formattedPrice: price, priceAmountMicros: micros, billingPeriod: period, recurrenceMode: 1 });
  const base = (token: string, price: string, period: string) => ({ id: null, basePlanIdAndroid: 'p', offerTokenAndroid: token, pricingPhasesAndroid: { pricingPhaseList: [phase(price, '59990000', period)] } });
  const withTrial = {
    id: 'trial', basePlanIdAndroid: 'p', offerTokenAndroid: 'tok-trial',
    pricingPhasesAndroid: { pricingPhaseList: [phase('Free', '0', 'P7D'), phase('$59.99', '59990000', 'P1Y')] },
  };

  it('reads the period lengths Google uses', () => {
    expect(parseIsoPeriod('P7D')).toEqual({ count: 7, unit: 'day' });
    expect(parseIsoPeriod('P1W')).toEqual({ count: 7, unit: 'day' });
    expect(parseIsoPeriod('P1M')).toEqual({ count: 1, unit: 'month' });
    expect(parseIsoPeriod('P1Y')).toEqual({ count: 1, unit: 'year' });
    expect(parseIsoPeriod('nonsense')).toBeNull();
    expect(parseIsoPeriod(null)).toBeNull();
  });

  it('shows the regular price and a trial only when Google lists a trial offer for this person', () => {
    const eligible = playPlan({ id: PRO_ANNUAL, displayPrice: 'Free', subscriptionOffers: [base('tok-base', '$59.99', 'P1Y'), withTrial] });
    expect(eligible).toEqual({ id: PRO_ANNUAL, displayPrice: '$59.99', trial: { count: 7, unit: 'day' }, offerToken: 'tok-trial' });
    expect(planLine(eligible, true)).toBe('7 days free, then $59.99 a year');
    const used = playPlan({ id: PRO_ANNUAL, displayPrice: '$59.99', subscriptionOffers: [base('tok-base', '$59.99', 'P1Y')] });
    expect(used).toEqual({ id: PRO_ANNUAL, displayPrice: '$59.99', trial: null, offerToken: 'tok-base' });
    expect(planLine(used, true)).toBe('$59.99 a year');
  });

  it('buys the plain monthly plan with its own offer token', () => {
    const m = playPlan({ id: PRO_MONTHLY, displayPrice: '$7.99', subscriptionOffers: [base('tok-m', '$7.99', 'P1M')] });
    expect(m.offerToken).toBe('tok-m');
    expect(m.trial).toBeNull();
  });
});

describe('what the seller is told when a purchase stops', () => {
  it('always says whether they were charged, and never promises a trial or a charge it cannot know', () => {
    for (const code of ['user-cancelled', 'pending', 'deferred-payment', 'already-owned', 'network-error', 'billing-unavailable', 'unknown', undefined]) {
      const text = purchaseFailureMessage(code);
      expect(text).toMatch(/not charged|Restore purchases|waiting for approval/);
      expect(DASH_PATTERN.test(text)).toBe(false);
    }
    expect(purchaseFailureMessage('pending')).toMatch(/waiting for approval/);
  });

  it('words the terms for the store that sells', () => {
    expect(subscriptionTerms('android').join(' ')).toMatch(/Google Play/);
    expect(subscriptionTerms('android').join(' ')).not.toMatch(/Apple/);
    expect(subscriptionTerms('ios').join(' ')).toMatch(/Apple/);
    expect(termsUrl('android')).toContain('play.google.com');
    expect(termsUrl('ios')).toContain('apple.com');
    for (const t of [...subscriptionTerms('android'), ...subscriptionTerms('ios')]) expect(DASH_PATTERN.test(t)).toBe(false);
  });
});

describe('what Pro promises on each phone', () => {
  it('leaves Drive backup off the Android list until Android has it, and keeps it on iPhone and iPad', async () => {
    const { proPointsFor, PRO_POINTS } = await import('../src/core/pro');
    const { BACKUP_POINT } = await import('../src/core/backupCopy');
    expect(proPointsFor('ios')).toContain(BACKUP_POINT);
    expect(proPointsFor('android')).not.toContain(BACKUP_POINT);
    expect(proPointsFor('android')).toHaveLength(PRO_POINTS.length - 1);
  });
});
