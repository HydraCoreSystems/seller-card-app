import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Text } from 'react-native';
import { deviceZone } from '../core/marketTime';
import {
  FEEDBACK_COPY as C,
  FEEDBACK_KINDS,
  canSendFeedback,
  feedbackBody,
  feedbackFacts,
  feedbackMailto,
  type FeedbackKind,
} from '../core/feedback';
import { useStore } from '../lib/store';
import { Button, Choice, Field, H, Note, Panel, Screen, colors, useCopy } from '../ui/kit';

/** What the phone is, from what React Native already knows. No new library. */
function deviceName(): string {
  const k = Platform.constants as unknown as Record<string, string | undefined>;
  if (Platform.OS === 'android') return [k.Brand, k.Model].filter(Boolean).join(' ') || 'Android phone';
  return Platform.OS === 'ios' ? (Platform.isPad ? 'iPad' : 'iPhone') : Platform.OS;
}

/** Feedback to the builder: a short form, the facts shown, then the mail app with everything filled in. */
export default function FeedbackScreen() {
  const { profile } = useStore();
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [state, setState] = useState<'form' | 'sent' | 'nomail'>('form');
  const [, copy] = useCopy();

  const appName = Constants.expoConfig?.name ?? 'Skrybix';
  const facts = feedbackFacts({
    appName,
    version: Constants.expoConfig?.version ?? '',
    build: String(Constants.nativeBuildVersion ?? ''),
    platform: `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Platform.Version}`,
    device: deviceName(),
    deviceZone: deviceZone(),
    profile,
  });
  const draft = { kind, message, name, contact };

  const send = async () => {
    try {
      await Linking.openURL(feedbackMailto(draft, facts, appName));
      setState('sent');
    } catch {
      await copy('feedback', feedbackBody(draft, facts));
      setState('nomail');
    }
  };

  if (state !== 'form') {
    return (
      <Screen>
        <H>{C.thanksTitle}</H>
        <Note>{state === 'sent' ? C.thanks : C.noMail}</Note>
        <Button title={C.done} onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen
      footer={<Button title={C.send} disabled={!canSendFeedback(draft)} onPress={send} />}
    >
      <Note>{C.intro}</Note>
      <Text style={{ color: colors.moss, fontWeight: '700', marginBottom: 10 }}>{C.privateLine}</Text>
      <Choice label={C.kindLabel} value={kind} options={FEEDBACK_KINDS.map((k) => ({ value: k.value, label: k.label }))} onChange={setKind} />
      <Field label={C.messageLabel} value={message} onChangeText={setMessage} placeholder={C.messagePlaceholder} multiline />
      <Field label={C.nameLabel} value={name} onChangeText={setName} />
      <Field label={C.contactLabel} value={contact} onChangeText={setContact} autoCapitalize="none" />
      <H>{C.factsTitle}</H>
      <Panel>
        <Note>{C.factsNote}</Note>
        {facts.map((f) => (
          <Text key={f.label} style={{ color: colors.ink, marginBottom: 2 }}>
            {f.label}: {f.value}
          </Text>
        ))}
      </Panel>
      {canSendFeedback(draft) ? <Note>{C.sendNote}</Note> : <Note>{C.needMessage}</Note>}
    </Screen>
  );
}
