import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { PRIVACY_URL } from '../core/brand';
import {
  PAYWALL_TITLE,
  PRO_ANNUAL,
  planLine,
  purchaseFailureMessage,
  subscriptionTerms,
  termsUrl,
  trialBadge,
  trialLength,
} from '../core/entitlement';
import { PAYWALL_OUTCOMES, PROOF_NOTE, paywallProof } from '../core/paywallProof';
import { proPointsFor, PRO_PRIVACY, PRO_TITLE } from '../core/pro';
import { buy, iapAvailable, loadPlans, manage, onPurchaseProblem, restore, storeName, type Plans } from '../lib/iap';
import { useStore } from '../lib/store';
import { Button, H, Note, Panel, Screen, colors } from '../ui/kit';

type Load = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; plans: Plans };

/** Where a locked checkout feature sends the seller: what Pro is, what it costs, and how to start or get back what they bought. */
export default function Paywall() {
  const store = useStore();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const available = iapAvailable();
  const proof = useMemo(() => paywallProof(), []);
  const platform = Platform.OS;

  useEffect(() => {
    if (!available) return;
    let live = true;
    loadPlans()
      .then((plans) => live && setLoad({ state: plans.products.length ? 'ready' : 'failed', plans } as Load))
      .catch(() => live && setLoad({ state: 'failed' }));
    return () => {
      live = false;
    };
  }, [available]);

  // Google Play and the App Store report a canceled, pending or failed purchase after the sheet closes, so the words arrive here.
  useEffect(() => {
    if (!available) return;
    return onPurchaseProblem((code) => {
      setBusy(null);
      setMessage(purchaseFailureMessage(code));
    });
  }, [available]);

  const start = async (sku: string, offerToken?: string | null) => {
    setBusy(sku);
    setMessage(null);
    try {
      await buy(sku, offerToken);
    } catch (e) {
      setMessage(purchaseFailureMessage((e as { code?: string })?.code));
    } finally {
      setBusy(null);
    }
  };

  const bring = async () => {
    setBusy('restore');
    setMessage(null);
    try {
      const found = await restore();
      setMessage(
        found.on
          ? 'Pro is back on.'
          : found.pending
            ? 'Your payment is waiting for approval. Pro turns on as soon as the store confirms it.'
            : `No Pro subscription was found on this ${platform === 'android' ? 'Google account' : 'Apple Account'}.`,
      );
    } catch {
      setMessage(`Could not reach ${storeName()}. Nothing was charged. Try again in a moment.`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen footer={<Button kind={store.pro ? 'primary' : 'secondary'} title={store.pro ? 'Done' : 'Not now'} onPress={() => router.back()} />}>
      <H>{PAYWALL_TITLE}</H>
      <Text style={{ fontWeight: '700', color: colors.ink, fontSize: 16, marginBottom: 6 }}>{PRO_TITLE}</Text>
      {PAYWALL_OUTCOMES.map((o) => (
        <Text key={o} style={{ color: colors.ink, fontWeight: '600', marginBottom: 4 }}>
          {'✓'} {o}
        </Text>
      ))}
      <Panel>
        <Text style={{ fontWeight: '700', color: colors.ink, marginBottom: 4 }}>Winners by lot</Text>
        {proof.rows.map((r) => (
          <Text key={r.lot} style={{ color: colors.ink, marginBottom: 2 }}>
            Lot {r.lot}, {r.name}, {r.price}: {r.winner}
            {r.alternates.length ? ` (next: ${r.alternates.join(', ')})` : ''}
          </Text>
        ))}
        <Text style={{ fontWeight: '700', color: colors.ink, marginTop: 8, marginBottom: 4 }}>What each buyer owes</Text>
        {proof.buyers.map((b) => (
          <Text key={b.name} style={{ color: colors.ink, marginBottom: 2 }}>
            {b.name}: {b.total} for {b.lots} {b.lots === 1 ? 'lot' : 'lots'}
          </Text>
        ))}
        <Note>{PROOF_NOTE}</Note>
      </Panel>
      <Text style={{ fontWeight: '700', color: colors.ink, marginTop: 8, marginBottom: 4 }}>Everything in Pro</Text>
      {proPointsFor(Platform.OS).map((p) => (
        <Text key={p} style={{ color: colors.ink, marginBottom: 4 }}>
          {'•'} {p}
        </Text>
      ))}
      <Text style={{ color: colors.mossDark, fontWeight: '600', marginVertical: 8 }}>{PRO_PRIVACY}</Text>
      <Note>Everything else in Skrybix stays free: your items, cards, announcements, claims and sales record.</Note>

      {store.pro ? (
        <Panel>
          <Text style={{ fontWeight: '700', color: colors.ink, fontSize: 16 }}>Pro is on.</Text>
          <Text style={{ color: colors.soft, marginBottom: 8 }}>Thank you. The checkout tools are unlocked.</Text>
          {available ? <Button kind="secondary" title="Manage subscription" onPress={() => manage().catch(() => undefined)} /> : null}
        </Panel>
      ) : !available ? (
        <Note>Pro subscriptions are not available on this device. Open Skrybix on a phone or tablet to subscribe.</Note>
      ) : load.state === 'loading' ? (
        <Note>{`Getting the plans from ${storeName()}.`}</Note>
      ) : load.state === 'failed' ? (
        <Note tone="warn">{`The plans could not be loaded from ${storeName()}. You were not charged. Check your connection and open this screen again.`}</Note>
      ) : (
        load.plans.products.map((p) => {
          const annual = p.id === PRO_ANNUAL;
          const trial = trialLength(p, load.plans.eligible) !== null;
          return (
            <Panel key={p.id}>
              <Text style={{ fontWeight: '700', color: colors.ink, fontSize: 16 }}>
                {annual ? 'Annual' : 'Monthly'}
                {trialBadge(p, load.plans.eligible) ? `, ${trialBadge(p, load.plans.eligible)}` : ''}
              </Text>
              <Text style={{ color: colors.soft, marginBottom: 8 }}>{planLine(p, load.plans.eligible)}</Text>
              <Button
                title={busy === p.id ? 'Working' : trial ? 'Start the free trial' : 'Subscribe'}
                disabled={busy !== null}
                onPress={() => start(p.id, p.offerToken)}
              />
            </Panel>
          );
        })
      )}

      {message ? <Note>{message}</Note> : null}
      {available && !store.pro ? (
        <Button kind="quiet" title={busy === 'restore' ? 'Checking' : 'Restore purchases'} disabled={busy !== null} onPress={bring} />
      ) : null}

      {available ? (
        <View style={{ marginTop: 10 }}>
          {subscriptionTerms(platform).map((t) => (
            <Text key={t} style={{ color: colors.soft, fontSize: 12, marginBottom: 4 }}>
              {t}
            </Text>
          ))}
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
            <Button kind="quiet" title="Terms of Use" onPress={() => Linking.openURL(termsUrl(platform)).catch(() => undefined)} />
            {PRIVACY_URL ? <Button kind="quiet" title="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_URL).catch(() => undefined)} /> : null}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
