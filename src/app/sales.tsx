import { showcaseWord } from '../core/brand';
import { marketToday } from '../core/marketTime';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { searchRecords, recordsToCsv } from '../core/records';
import { formatDay, formatPrice, parsePrice } from '../core/text';
import { shareTextFile } from '../lib/exportFile';
import { useStore } from '../lib/store';
import { Button, Field, H, Note, Panel, Row, Screen, colors, styles } from '../ui/kit';


export default function SalesScreen() {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [plantName, setPlantName] = useState('');
  const [buyer, setBuyer] = useState('');
  const [price, setPrice] = useState('');
  const shown = searchRecords(store.records, query);
  const total = shown.reduce((sum, r) => sum + (r.price ?? 0), 0);
  // Empty means no price entered. A refused amount blocks the add instead of quietly becoming none.
  const badPrice = price.trim() !== '' && parsePrice(price) === null;

  return (
    <Screen>
      <Button title="Season totals" disabled={!store.records.length} onPress={() => router.push('/totals')} style={{ marginBottom: 12 }} />
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Item, buyer or date" />
      <Row style={{ marginBottom: 12 }}>
        <Button
          kind="secondary"
          title="Export file"
          disabled={!store.records.length}
          onPress={() => shareTextFile(`sales_${marketToday(store.profile)}.csv`, recordsToCsv(store.records), 'text/csv')}
          style={{ flex: 1 }}
        />
        <Button kind="secondary" title={adding ? 'Cancel' : 'Add by hand'} onPress={() => setAdding(!adding)} style={{ flex: 1 }} />
      </Row>

      {adding ? (
        <Panel>
          <Field label="Item" value={plantName} onChangeText={setPlantName} />
          <Field label="Buyer" value={buyer} onChangeText={setBuyer} />
          <Field label="Price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
          {badPrice ? <Note tone="warn">That price isn’t an amount the app can read, so nothing is added yet. Type it like 12.50, or leave it empty.</Note> : null}
          <Button
            title="Add to record"
            disabled={!plantName.trim() || !buyer.trim() || badPrice}
            onPress={() => {
              store.recordSold({
                saleId: null,
                lotNumber: null,
                plantName: plantName.trim(),
                buyer: buyer.trim(),
                price: parsePrice(price),
                date: marketToday(store.profile),
              });
              setPlantName('');
              setBuyer('');
              setPrice('');
              setAdding(false);
            }}
          />
        </Panel>
      ) : null}

      {shown.length ? (
        <Note>
          {shown.length} sold, {formatPrice(total) || '$0'} in all
        </Note>
      ) : (
        <Note>{store.records.length ? 'Nothing matches that search.' : 'Nothing sold yet. Sales you mark from the claim tracker show up here.'}</Note>
      )}
      {shown.map((r) => (
        <View key={r.id} style={[styles.panel, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: colors.ink }}>{r.plantName}</Text>
            <Text style={{ color: colors.soft }}>
              {r.buyer}
              {r.price !== null ? `, ${formatPrice(r.price)}` : ''}, {formatDay(r.date)}
              {r.lotNumber !== null ? `, lot ${r.lotNumber}` : ''}
              {r.payment === 'paid' ? ', paid' : r.payment === 'never' ? ', never paid' : ''}
            </Text>
          </View>
          <Button kind="quiet" title="Remove" onPress={() => store.deleteRecord(r.id)} />
        </View>
      ))}

      {store.sales.length ? (
        <>
          <H>Your sales</H>
          {store.sales.map((s) => (
            <Pressable key={s.id} accessibilityRole="button" onPress={() => router.push(`/sale/${s.id}`)} style={styles.panel}>
              <Text style={{ fontWeight: '600', color: colors.ink }}>
                {s.kind === 'auction' ? `${showcaseWord(s.formatId)} auction` : showcaseWord(s.formatId)} of {s.lots.length} lots
              </Text>
              <Text style={{ color: colors.soft }}>Made {formatDay(s.createdAt)}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
