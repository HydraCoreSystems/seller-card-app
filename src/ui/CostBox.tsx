import { useState } from 'react';
import { Text } from 'react-native';
import { parsePrice } from '../core/text';
import { Field, colors } from './kit';

/** One cost box. It saves as the seller types, so there is no save step to forget. */
export function CostBox({ label, value, onValue, hint }: { label: string; value: number | null | undefined; onValue: (n: number | null) => void; hint?: string }) {
  const [t, setT] = useState(value == null ? '' : String(value));
  const refused = t.trim() !== '' && parsePrice(t) === null;
  return (
    <>
      <Field
        label={label}
        value={t}
        placeholder="Not entered"
        keyboardType="decimal-pad"
        hint={hint}
        onChangeText={(v) => {
          setT(v);
          // Empty means none. A refused amount is said out loud below and saves nothing,
          // so whatever cost was already kept stays kept until a readable amount replaces it.
          if (v.trim() === '') onValue(null);
          else {
            const n = parsePrice(v);
            if (n !== null) onValue(n);
          }
        }}
      />
      {refused ? <Text style={{ color: colors.warn, fontSize: 13, marginTop: -8, marginBottom: 12 }}>That isn’t an amount the app can read, so it was not saved. Type it like 12.50.</Text> : null}
    </>
  );
}
