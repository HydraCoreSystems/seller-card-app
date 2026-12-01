import { DEFAULT_MARKET_ZONE, marketLabelOf, zoneLabelOf } from './marketTime';

/** Where feedback goes. It is Phil's own address, and the mail is addressed to him alone. */
export const FEEDBACK_TO = 'gatheringmossphil@gmail.com';

export const FEEDBACK_KINDS = [
  { value: 'bug', label: 'Bug' },
  { value: 'question', label: 'Question' },
  { value: 'idea', label: 'Idea' },
  { value: 'other', label: 'Something else' },
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]['value'];

/** Every word of the feedback screen. Plain words, US spelling, no dashes. */
export const FEEDBACK_COPY = {
  title: 'Send Feedback',
  entry: 'Send Feedback',
  entryNote: 'Found a bug, have a question, or want something changed? Tell the builder here.',
  intro: 'This goes to Phil, the builder of Skrybix, and only to him.',
  privateLine: 'Nothing here is posted to Facebook, the Commons, or anywhere public. Please send app feedback here and not in the group.',
  kindLabel: 'What kind is it?',
  messageLabel: 'Your message',
  messagePlaceholder: 'What happened, or what would help? For a bug, say what you tapped.',
  nameLabel: 'Your name (optional)',
  contactLabel: 'Email or phone so Phil can answer (optional)',
  factsTitle: 'The app adds these facts',
  factsNote: 'They help Phil find the problem. They are shown here so nothing goes out unseen. There is nothing else in it.',
  send: 'Send to Phil',
  sendNote: 'This opens your mail app with everything filled in. Tap Send there and it goes straight to Phil.',
  needMessage: 'Write a message first.',
  thanksTitle: 'Thank you',
  thanks: 'Your feedback is ready in your mail app. Tap Send there and Phil gets it. Thank you for helping make Skrybix better.',
  done: 'Back to what I was doing',
  noMail: `No mail app opened, so the feedback was copied. Paste it into an email to ${FEEDBACK_TO}.`,
};

export interface FeedbackFactsInput {
  appName: string;
  version: string;
  build: string;
  platform: string;
  device: string;
  deviceZone: string;
  profile: Parameters<typeof marketLabelOf>[0];
}

/** The facts the app attaches, as label and value pairs, in the order they are shown and sent. */
export function feedbackFacts(i: FeedbackFactsInput): { label: string; value: string }[] {
  return [
    { label: 'App', value: i.appName || 'Skrybix' },
    { label: 'Version', value: i.version ? `${i.version}${i.build ? ` (build ${i.build})` : ''}` : 'unknown' },
    { label: 'Platform', value: i.platform || 'unknown' },
    { label: 'Device', value: i.device || 'unknown' },
    { label: 'Phone time zone', value: i.deviceZone ? zoneLabelOf(i.deviceZone) : 'unknown' },
    { label: 'Market Time Zone setting', value: i.profile ? marketLabelOf(i.profile) : `${zoneLabelOf(DEFAULT_MARKET_ZONE)} (default)` },
  ];
}

export interface FeedbackDraft {
  kind: FeedbackKind;
  message: string;
  name: string;
  contact: string;
}

export function kindLabel(kind: FeedbackKind): string {
  return FEEDBACK_KINDS.find((k) => k.value === kind)?.label ?? 'Feedback';
}

export function canSendFeedback(d: FeedbackDraft): boolean {
  return d.message.trim().length > 0;
}

export function feedbackSubject(d: FeedbackDraft, appName: string): string {
  return `${appName || 'Skrybix'} feedback: ${kindLabel(d.kind)}`;
}

export function feedbackBody(d: FeedbackDraft, facts: { label: string; value: string }[]): string {
  const from = [d.name.trim() && `Name: ${d.name.trim()}`, d.contact.trim() && `Contact: ${d.contact.trim()}`].filter(Boolean) as string[];
  return [
    d.message.trim(),
    '',
    ...(from.length ? [...from, ''] : []),
    'Added by the app:',
    ...facts.map((f) => `${f.label}: ${f.value}`),
  ].join('\n');
}

/** The mail link: addressed to Phil, subject and body filled in. */
export function feedbackMailto(d: FeedbackDraft, facts: { label: string; value: string }[], appName: string): string {
  const q = `subject=${encodeURIComponent(feedbackSubject(d, appName))}&body=${encodeURIComponent(feedbackBody(d, facts))}`;
  return `mailto:${FEEDBACK_TO}?${q}`;
}
