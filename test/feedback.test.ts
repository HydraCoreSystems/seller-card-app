import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FEEDBACK_COPY,
  FEEDBACK_KINDS,
  FEEDBACK_TO,
  canSendFeedback,
  feedbackBody,
  feedbackFacts,
  feedbackMailto,
  feedbackSubject,
} from '../src/core/feedback';
import { SHEET_COPY } from '../src/core/sheetCopy';
import { DASH_PATTERN } from '../src/core/text';

const input = { appName: 'Skrybix Phil', version: '1.0.0', build: '12', platform: 'Android 15', device: 'samsung SM-S911U', deviceZone: 'America/Los_Angeles', profile: { timeZone: '', marketZone: 'America/New_York' } };
const draft = { kind: 'bug' as const, message: 'The claims screen froze & I lost a lot.', name: 'Dee', contact: 'dee@example.com' };

describe('feedback', () => {
  it('offers the four kinds', () => {
    expect(FEEDBACK_KINDS.map((k) => k.label)).toEqual(['Bug', 'Question', 'Idea', 'Something else']);
  });
  it('lists every fact the brief names, in view order', () => {
    const f = feedbackFacts(input);
    expect(f.map((x) => x.label)).toEqual(['App', 'Version', 'Platform', 'Device', 'Phone time zone', 'Market Time Zone setting']);
    expect(f[1].value).toBe('1.0.0 (build 12)');
    expect(f[4].value).toBe('Pacific');
    expect(f[5].value).toBe('Eastern');
  });
  it('shows unknown rather than hiding a fact', () => {
    const f = feedbackFacts({ ...input, version: '', device: '', profile: null });
    expect(f[1].value).toBe('unknown');
    expect(f[3].value).toBe('unknown');
    expect(f[5].value).toContain('Eastern');
  });
  it('needs a message to send', () => {
    expect(canSendFeedback({ ...draft, message: '   ' })).toBe(false);
    expect(canSendFeedback(draft)).toBe(true);
  });
  it('builds a mail link to Phil with the facts the user saw', () => {
    const facts = feedbackFacts(input);
    const url = feedbackMailto(draft, facts, 'Skrybix Phil');
    expect(url.startsWith(`mailto:${FEEDBACK_TO}?`)).toBe(true);
    expect(FEEDBACK_TO).toBe('gatheringmossphil@gmail.com');
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('subject')).toBe(feedbackSubject(draft, 'Skrybix Phil'));
    expect(params.get('subject')).toBe('Skrybix Phil feedback: Bug');
    const body = params.get('body') ?? '';
    expect(body).toBe(feedbackBody(draft, facts));
    expect(body).toContain('The claims screen froze & I lost a lot.');
    expect(body).toContain('Name: Dee');
    expect(body).toContain('Contact: dee@example.com');
    for (const f of facts) expect(body).toContain(`${f.label}: ${f.value}`);
  });
  it('leaves the name and contact lines out when blank', () => {
    const body = feedbackBody({ ...draft, name: '', contact: ' ' }, feedbackFacts(input));
    expect(body).not.toContain('Name:');
    expect(body).not.toContain('Contact:');
  });
  it('says plainly that nothing goes public', () => {
    expect(FEEDBACK_COPY.privateLine).toMatch(/Facebook/);
    expect(FEEDBACK_COPY.privateLine).toMatch(/Commons/);
  });
  it('has no dashes in any copy', () => {
    const strings = (o: Record<string, unknown>): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.map(String) : []));
    for (const s of [...strings(FEEDBACK_COPY), ...strings(SHEET_COPY), ...FEEDBACK_KINDS.map((k) => k.label)]) expect(s).not.toMatch(DASH_PATTERN);
  });
  it('is reachable from Settings and from the profile help section', () => {
    expect(readFileSync('src/screens/SettingsScreen.tsx', 'utf8')).toContain("router.push('/feedback')");
    expect(readFileSync('src/ui/GuideEntries.tsx', 'utf8')).toContain("router.push('/feedback')");
    expect(readFileSync('src/app/_layout.tsx', 'utf8')).toContain('name="feedback"');
  });
});

describe('Sale Sheet get flow words', () => {
  it('tells the seller the share panel is how it gets saved and to choose Drive', () => {
    const all = SHEET_COPY.steps.join(' ');
    expect(all).toMatch(/share panel/);
    expect(all).toMatch(/how the sheet gets saved/);
    expect(all).toMatch(/Drive/);
  });
  it('the screen uses those words and the file name', () => {
    const src = readFileSync('src/app/sheet.tsx', 'utf8');
    expect(src).toContain('C.steps.map');
    expect(src).toContain('C.afterShare');
    expect(SHEET_COPY.afterShare).toContain('Sale_Sheet_blank.xlsx');
  });
});
