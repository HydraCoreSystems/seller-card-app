import { describe, expect, it } from 'vitest';
import { buttonLook, styleDefs } from '../src/ui/styleDefs';
import { COLORS, theme } from '../src/ui/theme';

describe('the one theme the app wears', () => {
  it('is the same palette in every build, whatever the environment says', () => {
    const keep = process.env.EXPO_PUBLIC_APP_VARIANT;
    try {
      process.env.EXPO_PUBLIC_APP_VARIANT = 'something else';
      expect(theme().colors).toEqual(COLORS);
    } finally {
      if (keep === undefined) delete process.env.EXPO_PUBLIC_APP_VARIANT;
      else process.env.EXPO_PUBLIC_APP_VARIANT = keep;
    }
    expect(theme().colors).toEqual(COLORS);
  });

  it('keeps the palette exactly as it shipped', () => {
    expect(COLORS).toEqual({
      bg: '#F6F4EE', card: '#FFFFFF', ink: '#1F2A1F', soft: '#5E6B5E', line: '#DCD8CC', moss: '#3E6B3A', mossDark: '#2C4F29',
      mossTint: '#E4EEDF', warn: '#9A5B00', warnTint: '#FFF1D6', danger: '#A33A2B',
    });
  });

  it('keeps every style exactly as it shipped', () => {
    const c = theme().colors;
    const lift = { shadowColor: '#1F2A1F', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 };
    expect(styleDefs(theme())).toStrictEqual({
      screen: { padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
      footer: { padding: 12, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card },
      h: { fontSize: 18, fontWeight: '700', color: c.ink, marginTop: 8, marginBottom: 10 },
      note: { fontSize: 14, color: c.soft, marginBottom: 12, lineHeight: 20 },
      label: { fontSize: 14, fontWeight: '600', color: c.ink, marginBottom: 6 },
      hint: { fontSize: 12, color: c.soft, marginTop: 4 },
      input: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: c.ink },
      btn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
      btnText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
      chip: { borderWidth: 1, borderColor: c.line, backgroundColor: c.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
      chipOn: { backgroundColor: c.moss, borderColor: c.moss },
      chipText: { fontSize: 14, color: c.ink, fontWeight: '500' },
      panel: { backgroundColor: c.card, borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 14, marginBottom: 12, ...lift },
      cardText: { backgroundColor: c.card, borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 14, marginBottom: 12, ...lift },
      cardBody: { fontSize: 15, lineHeight: 22, color: c.ink },
      thumb: { borderRadius: 8, backgroundColor: c.mossTint, alignItems: 'center', justifyContent: 'center' },
      checkbox: { width: 22, height: 22, borderRadius: 5, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
      checkboxOn: { backgroundColor: c.moss, borderColor: c.moss },
      checkboxMark: { color: '#fff', fontSize: 13, fontWeight: '700' },
    });
  });

  it('keeps the buttons exactly as they shipped', () => {
    const t = theme();
    const c = t.colors;
    expect(buttonLook(t, 'primary', false)).toStrictEqual({ box: { backgroundColor: c.moss }, text: { color: '#fff' } });
    expect(buttonLook(t, 'primary', true).box).toStrictEqual({ backgroundColor: c.mossDark });
    expect(buttonLook(t, 'secondary', false)).toStrictEqual({ box: { backgroundColor: c.card, borderColor: c.moss, borderWidth: 1.5 }, text: { color: c.moss } });
    expect(buttonLook(t, 'secondary', true).box).toStrictEqual({ backgroundColor: c.mossTint, borderColor: c.moss, borderWidth: 1.5 });
    expect(buttonLook(t, 'quiet', false)).toStrictEqual({ box: { backgroundColor: 'transparent', paddingHorizontal: 8 }, text: { color: c.moss } });
    expect(buttonLook(t, 'danger', false)).toStrictEqual({ box: { backgroundColor: 'transparent', borderColor: c.danger, borderWidth: 1 }, text: { color: c.danger } });
  });
});
