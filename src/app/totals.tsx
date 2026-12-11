import { marketToday } from '../core/marketTime';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { flatShipping } from '../core/chase';
import { hasUncountedShipping, periodOf, seasonCsv, seasonTotals, type PeriodTotals, type Span } from '../core/season';
import { keptWords, profitPeriods, type PeriodMoney } from '../core/profit';
import { PROFIT_COUNTED, PROFIT_TEASER } from '../core/profitCopy';
import { formatPrice } from '../core/text';
import { shareTextFile } from '../lib/exportFile';
import { useStore } from '../lib/store';
import { Button, Choice, Note, Panel, Screen, colors } from '../ui/kit';

export default function TotalsScreen() {
  const { records, sales, profile, plants, pro } = useStore();
  const [span, setSpan] = useState<Span>('month');
  const fallback = flatShipping(profile?.shipping ?? '');
  const today = marketToday(profile);
  const year = today.slice(0, 4);
  const venue = profile?.venueName ?? '';
  const ship = { profileFlat: fallback, venueName: venue };
  const periods = seasonTotals(records, sales, span, fallback, venue);
  // The period you're in comes first, even before anything has sold in it.
  const now = periodOf(today, span);
  const current = periods.find((p) => p.key === now.key) ?? { ...now, plants: 0, gross: 0, shipping: 0, unpaid: 0 };
  const earlier = periods.filter((p) => p.key !== now.key);

  const money = pro ? profitPeriods(records, sales, plants, span, ship) : [];
  const moneyFor = (key: string) => money.find((m) => m.key === key);

  const exportYear = (y: string) => shareTextFile(`season_${y}.csv`, seasonCsv(records, sales, y, fallback, venue), 'text/csv');

  return (
    <Screen footer={<Button title={`Export the ${year} season`} disabled={!records.length} onPress={() => exportYear(year)} />}>
      <Choice<Span>
        value={span}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'season', label: 'Season' },
        ]}
        onChange={setSpan}
      />
      <View style={{ height: 12 }} />
      <PeriodPanel period={current} money={moneyFor(current.key)} big />
      {earlier.map((p) => (
        <PeriodPanel key={p.key} period={p} money={moneyFor(p.key)} onExport={span === 'season' ? () => exportYear(p.key) : undefined} />
      ))}
      {pro ? (
        <Note>{PROFIT_COUNTED}</Note>
      ) : (
        <Panel>
          <Note>{PROFIT_TEASER}</Note>
          <Button kind="secondary" title="See Skrybix Pro" onPress={() => router.push('/paywall')} />
        </Panel>
      )}
      {!records.length ? <Note>Nothing sold yet. Totals fill in as your sales close.</Note> : null}
      {hasUncountedShipping(records, sales, fallback, venue) ? (
        <Note>Some buyers’ shipping isn’t added up yet. Type what each one paid in that sale’s rundown and it counts here.</Note>
      ) : null}
      <Note>The export is your season month by month with a total at the bottom, ready for a tax preparer or a spreadsheet.</Note>
    </Screen>
  );
}

function PeriodPanel({ period, money, big, onExport }: { period: PeriodTotals; money?: PeriodMoney; big?: boolean; onExport?: () => void }) {
  const figures: [string, string][] = [
    ['Items sold', String(period.plants)],
    ['Gross taken', formatPrice(period.gross) || '$0'],
    ['Shipping collected', formatPrice(period.shipping) || '$0'],
    ['Unpaid', formatPrice(period.unpaid) || '$0'],
  ];
  return (
    <Panel>
      <Text style={{ fontWeight: '700', color: colors.ink, fontSize: big ? 18 : 15, marginBottom: 6 }}>{period.label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {figures.map(([label, value]) => (
          <View key={label} style={{ width: '50%', marginBottom: 6 }}>
            <Text style={{ color: label === 'Unpaid' && period.unpaid ? colors.warn : colors.ink, fontSize: big ? 20 : 16, fontWeight: '700' }}>
              {value}
            </Text>
            <Text style={{ color: colors.soft, fontSize: 13 }}>{label}</Text>
          </View>
        ))}
      </View>
      {money ? (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.mossTint, paddingTop: 8, marginTop: 2 }}>
          {([['Taken in', money.takenIn], ['Costs', money.costs], [keptWords(money), money.kept]] as [string, number][]).map(([label, value]) => (
            <View key={label} style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontSize: big ? 18 : 15, fontWeight: '700' }}>{formatPrice(value) || '$0'}</Text>
              <Text style={{ color: colors.soft, fontSize: 13 }}>{label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {onExport ? <Button kind="quiet" title="Export this season" onPress={onExport} /> : null}
    </Panel>
  );
}
