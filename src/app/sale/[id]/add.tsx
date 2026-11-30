import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ADD_PLANTS_COPY as C, addPlantsToSale, nextLotNumber, plantsToAdd } from '../../../core/sale';
import { formatPrice, plantDisplayName } from '../../../core/text';
import { useSale, useStore } from '../../../lib/store';
import { Button, Note, Screen, Thumb, colors } from '../../../ui/kit';

/** More plants on a showcase that already exists, before or after it is posted. */
export default function AddPlantsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const sale = useSale(id);
  const [picked, setPicked] = useState<string[]>([]);
  if (!sale) return <Screen><Note>This showcase is gone.</Note></Screen>;
  if (sale.closedAt) return <Screen><Note>{C.closed}</Note></Screen>;

  const choices = plantsToAdd(store.plants, sale);
  const toggle = (pid: string) => setPicked((p) => (p.includes(pid) ? p.filter((x) => x !== pid) : [...p, pid]));
  const chosen = picked.map((pid) => choices.find((p) => p.id === pid)).filter((p) => !!p);

  return (
    <Screen
      footer={
        <Button
          title={chosen.length ? C.confirm(chosen.length, nextLotNumber(sale)) : C.button}
          disabled={!chosen.length}
          onPress={() => {
            store.saveSale(addPlantsToSale(sale, chosen));
            router.replace(`/sale/${sale.id}`);
          }}
        />
      }
    >
      <Note>{C.intro}</Note>
      {choices.length ? (
        choices.map((p) => {
          const on = picked.includes(p.id);
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggle(p.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, backgroundColor: on ? colors.mossTint : colors.card, borderWidth: 1, borderColor: on ? colors.moss : colors.line, marginBottom: 8 }}
            >
              <Thumb uri={p.photoUri} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: colors.ink }} numberOfLines={1}>{plantDisplayName(p.name, p.noid) || 'Unnamed'}</Text>
                <Text style={{ color: p.price === null ? colors.warn : colors.soft }}>{p.price === null ? C.noPrice : formatPrice(p.price)}</Text>
              </View>
              <Text style={{ color: colors.moss, fontWeight: '700' }}>{on ? `Lot ${nextLotNumber(sale) + picked.indexOf(p.id)}` : ''}</Text>
            </Pressable>
          );
        })
      ) : (
        <Note>{C.empty}</Note>
      )}
      <Button kind="secondary" title={C.typeNew} onPress={() => router.replace(`/sale/${sale.id}/lot`)} style={{ marginTop: 8 }} />
    </Screen>
  );
}
