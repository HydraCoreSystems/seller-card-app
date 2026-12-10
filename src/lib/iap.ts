/**
 * In app purchase, through expo-iap. This is the only file that touches it.
 *
 * Apple on iPhone and iPad, Google Play on Android. The library loads only when a purchase is
 * needed, so the web never loads it. Pro comes only from the store's own answer, kept for offline
 * use with an end time. If the store cannot be reached, Pro stays as it was until that time and the
 * paywall says so.
 *
 * Google Play: a paid purchase must be acknowledged within three days or Google refunds it. This file
 * acknowledges each paid purchase it sees, from the purchase listener, and again each time it asks the
 * store what is held, so a purchase made while the app was closed is still finished.
 */
import { AppState, Platform } from 'react-native';
import {
  PRO_SKUS,
  canSell,
  entitlementFrom,
  entitlementFromPurchases,
  isEntitled,
  orderPlans,
  playPlan,
  type ActiveSub,
  type Entitlement,
  type PlanProduct,
} from '../core/entitlement';
import { loadJson, saveJson } from './storage';

type Iap = typeof import('expo-iap');
let loaded: Iap | null = null;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const iap = (): Iap => (loaded ??= require('expo-iap') as Iap);

const CACHE_KEY = 'entitlement.v1';

/** Screens that want to hear when a purchase is canceled, pending or failed after the store sheet closed. */
const problemListeners = new Set<(code?: string) => void>();
const tellProblem = (code?: string) => problemListeners.forEach((f) => f(code));
export function onPurchaseProblem(listener: (code?: string) => void): () => void {
  problemListeners.add(listener);
  return () => void problemListeners.delete(listener);
}

/** True when this build can sell Pro on this device. */
export const iapAvailable = (): boolean => canSell(Platform.OS);

/** What was last confirmed paid, so Pro stays on with no signal. */
export function cachedPro(now = Date.now()): boolean {
  if (!iapAvailable()) return false;
  return isEntitled(loadJson<Entitlement | null>(CACHE_KEY, null), now);
}

function remember(e: Entitlement | null): void {
  try {
    saveJson(CACHE_KEY, e);
  } catch {
    // Nothing to do. The store is asked again next time.
  }
}

const PACKAGE = 'com.gatheringmoss.sellercard';
const isPlay = (): boolean => Platform.OS === 'android';

/** Google Play: what is held right now. Finishes any paid purchase Google has not been told about. */
async function askPlay(): Promise<{ entitlement: Entitlement | null; pending: boolean }> {
  const held = (await iap().getAvailablePurchases()) as import('expo-iap').Purchase[];
  const answer = entitlementFromPurchases(held, Date.now());
  for (const purchase of answer.unacknowledged) {
    await iap().finishTransaction({ purchase, isConsumable: false }).catch(() => undefined);
  }
  remember(answer.entitlement);
  return answer;
}

/** Asks the store what is active. Returns null when there is none, and throws when the store can't be reached. */
async function ask(): Promise<Entitlement | null> {
  if (isPlay()) return (await askPlay()).entitlement;
  const subs = (await iap().getActiveSubscriptions([...PRO_SKUS])) as ActiveSub[];
  const e = entitlementFrom(subs, Date.now());
  remember(e);
  return e;
}

/**
 * Opens the store connection, keeps Pro in step with it, and returns a function that closes it.
 * `onChange` gets true or false each time the store gives a clear answer, and nothing when it can't be reached.
 */
export function startIap(onChange: (pro: boolean) => void): () => void {
  if (!iapAvailable()) return () => undefined;
  let live = true;
  const sync = () =>
    ask()
      .then((e) => live && onChange(!!e))
      .catch(() => undefined);

  const updated = iap().purchaseUpdatedListener((purchase) => {
    // A pending Google Play payment is never finished and never turns Pro on. It arrives again when Google confirms it.
    if (isPlay() && purchase.purchaseState !== 'purchased') {
      if (purchase.purchaseState === 'pending') tellProblem('pending');
      return;
    }
    // A purchase only counts once it is finished. Finishing it is how the store knows it was delivered.
    iap()
      .finishTransaction({ purchase, isConsumable: false })
      .catch(() => undefined)
      .then(sync);
  });
  const failed = iap().purchaseErrorListener((e) => tellProblem(e?.code));
  const awake = AppState.addEventListener('change', (s) => {
    if (s === 'active') sync();
  });

  iap()
    .initConnection()
    .then(sync)
    .catch(() => undefined);

  return () => {
    live = false;
    updated.remove();
    failed.remove();
    awake.remove();
    iap().endConnection().catch(() => undefined);
  };
}

export interface Plans {
  products: (PlanProduct & { title: string })[];
  /** Whether this person can still get the free trial. Only the store knows. */
  eligible: boolean;
}

/** The two plans with the store's own prices. Throws when the store can't be reached. */
export async function loadPlans(): Promise<Plans> {
  const lib = iap();
  await lib.initConnection();
  const found = ((await lib.fetchProducts({ skus: [...PRO_SKUS], type: 'subs' })) ?? []) as (PlanProduct & {
    title: string;
    subscriptionGroupIdIOS?: string | null;
  })[];
  if (isPlay()) {
    const played = orderPlans(found as unknown as { id: string; displayPrice: string; title: string; subscriptionOffers?: never[] }[]).map((f) => ({
      ...playPlan(f),
      title: f.title,
    }));
    // Google lists only the offers this person can use, so a trial that is there is a trial they can get.
    return { products: played, eligible: played.some((p) => p.trial) };
  }
  const products = orderPlans(found);
  // The trial is offered once per subscription group. Without a clear yes from the store, no trial is promised.
  let eligible = false;
  const group = products.find((p) => p.subscriptionGroupIdIOS)?.subscriptionGroupIdIOS;
  if (group) {
    try {
      eligible = await lib.isEligibleForIntroOfferIOS(group);
    } catch {
      eligible = false;
    }
  }
  return { products, eligible };
}

/** Starts a purchase. The answer arrives through the purchase listener started by startIap. */
export async function buy(sku: string, offerToken?: string | null): Promise<void> {
  if (isPlay()) {
    await iap().requestPurchase({
      request: { google: { skus: [sku], subscriptionOffers: offerToken ? [{ sku, offerToken }] : undefined } },
      type: 'subs',
    });
    return;
  }
  await iap().requestPurchase({ request: { apple: { sku } }, type: 'subs' });
}

/** What a restore found. `pending` is a Google Play payment that has not been approved yet. */
export interface Restored {
  on: boolean;
  pending: boolean;
}

/** Asks the store to bring back earlier purchases, then checks. Pro is on only when the store says so. */
export async function restore(): Promise<Restored> {
  await iap().initConnection();
  if (isPlay()) {
    const a = await askPlay();
    return { on: !!a.entitlement, pending: a.pending };
  }
  await iap().restorePurchases();
  return { on: !!(await ask()), pending: false };
}

/** Opens the store's page for managing or cancelling. */
export async function manage(): Promise<void> {
  if (isPlay()) {
    await iap().deepLinkToSubscriptions({ skuAndroid: PRO_SKUS[1], packageNameAndroid: PACKAGE });
    return;
  }
  await iap().deepLinkToSubscriptions({});
}

/** The name of the store this device buys from, for the words on the paywall. */
export const storeName = (): string => (isPlay() ? 'Google Play' : 'the App Store');
