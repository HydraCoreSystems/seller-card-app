import type { TextStyle, ViewStyle } from 'react-native';
import type { Theme } from './theme';

type Def = ViewStyle & TextStyle;
type Defs = Record<string, Def>;

// A soft lift so cards read as raised, not just outlined boxes.
const cardShadow = {
  shadowColor: '#1F2A1F',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.08,
  shadowRadius: 6,
  elevation: 2,
};

/** Every shared style of the app. */
export function styleDefs(t: Theme): Defs {
  const c = t.colors;
  return {
    screen: { padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
    footer: { padding: 12, borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card },
    h: { fontSize: 18, fontWeight: '700', color: c.ink, marginTop: 8, marginBottom: 10 },
    note: { fontSize: 14, color: c.soft, marginBottom: 12, lineHeight: 20 },
    label: { fontSize: 14, fontWeight: '600', color: c.ink, marginBottom: 6 },
    hint: { fontSize: 12, color: c.soft, marginTop: 4 },
    input: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: c.ink,
    },
    btn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
    btnText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
    chip: {
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    chipOn: { backgroundColor: c.moss, borderColor: c.moss },
    chipText: { fontSize: 14, color: c.ink, fontWeight: '500' },
    panel: {
      backgroundColor: c.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      padding: 14,
      marginBottom: 12,
      ...cardShadow,
    },
    cardText: {
      backgroundColor: c.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      padding: 14,
      marginBottom: 12,
      ...cardShadow,
    },
    cardBody: { fontSize: 15, lineHeight: 22, color: c.ink },
    thumb: { borderRadius: 8, backgroundColor: c.mossTint, alignItems: 'center', justifyContent: 'center' },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 5,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxOn: { backgroundColor: c.moss, borderColor: c.moss },
    checkboxMark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  };
}

export type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

/** How a button looks. */
export function buttonLook(t: Theme, kind: ButtonKind, pressed: boolean): { box: ViewStyle; text: TextStyle } {
  const c = t.colors;
  return {
    box:
      kind === 'primary'
        ? { backgroundColor: pressed ? c.mossDark : c.moss }
        : kind === 'secondary'
          ? { backgroundColor: pressed ? c.mossTint : c.card, borderColor: c.moss, borderWidth: 1.5 }
          : kind === 'quiet'
            ? { backgroundColor: 'transparent', paddingHorizontal: 8 }
            : { backgroundColor: 'transparent', borderColor: c.danger, borderWidth: 1 },
    text:
      kind === 'primary' ? { color: '#fff' } : kind === 'danger' ? { color: c.danger } : { color: c.moss },
  };
}
