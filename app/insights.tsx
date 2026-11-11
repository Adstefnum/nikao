import { memo, useCallback, useMemo, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import { Screen } from '@/components/ui';
import { fonts, palette, radius, space, type } from '@/constants/theme';
import { DeviceOnly } from '@/components/hosted';
import { Bars, BarsGhost } from '@/components/bars';
import { HOSTED } from '@/services/hosted';

// The week chart's shape while it is empty.
const GHOST = [0.45, 0.7, 0.35, 0.85, 0.55, 0.65, 0.4];

type Usage = Record<string, Record<string, number>>; // day → app → ms
type Event = { t: number; rule: string }; // never the site: there is no history to read

const today = () => new Date().toLocaleDateString('sv'); // yyyy-mm-dd
/** A duration as figure and unit pairs: 3h 12m, 12m. */
const parts = (ms: number): [number, string][] => {
  const m = Math.round(ms / 60_000);
  return m >= 60 ? [[Math.floor(m / 60), 'h'], [m % 60, 'm']] : [[m, 'm']];
};
const short = (ms: number) => parts(ms).map(([n, u]) => `${n}${u}`).join(' ');

async function read(): Promise<{ usage: Usage; events: Event[]; labels: Record<string, string>; priv?: Record<string, number> }> {
  if (Platform.OS === 'android') {
    const labels = Object.fromEntries(NikaoLock.listApps().map((a) => [a.id.toLowerCase(), a.label]));
    return { usage: JSON.parse(NikaoLock.usage()), events: JSON.parse(NikaoLock.events()), labels, priv: JSON.parse(NikaoLock.privateTime()) };
  }
  // ponytail: iOS can't read app time without Screen Time (DeviceActivity report extension); empty until then.
  if (Platform.OS === 'ios') return { usage: {}, events: [], labels: {} };
  const res = await fetch('/local/stats', { method: 'POST' }).catch(() => null);
  return res?.ok ? res.json() : { usage: {}, events: [], labels: {} };
}

/** AppBlock-style insights: app time today and this week, and what Nikao blocked. */
// Hosted web app: no device here (services/hosted.ts).
export default function InsightsRoute() {
  return HOSTED ? <DeviceOnly title="Insights" /> : <Insights />;
}

function Insights() {
  const [data, setData] = useState<Awaited<ReturnType<typeof read>> | null>(null);
  useFocusEffect(useCallback(() => void read().then(setData), []));

  const { day, week, total } = useMemo(() => {
    const u = data?.usage ?? {};
    // Only real apps (launcher icon or browser; not the keyboard, launcher or Nikao) with a minute or more.
    const labels = data?.labels ?? {};
    const known = Object.keys(labels).length > 0;
    const apps = (d: string) => Object.entries(u[d] ?? {}).filter(([pkg, ms]) => ms >= 60_000 && (!known || pkg.toLowerCase() in labels));
    const day = apps(today()).sort((a, b) => b[1] - a[1]);
    // The last seven calendar days, so the chart keeps its shape while the log is young.
    const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 86_400_000).toLocaleDateString('sv'));
    const week = days.map((d) => [d, apps(d).reduce((a, [, ms]) => a + ms, 0)] as const);
    return { day, week, total: day.reduce((a, [, ms]) => a + ms, 0) };
  }, [data]);
  if (!data) return null;
  const max = Math.max(1, ...week.map(([, ms]) => ms));
  // Stats only: which rules held this week and when the hard hours are.
  const weekAgo = Date.now() - 7 * 86_400_000;
  const thisWeek = data.events.filter((e) => e.t >= weekAgo);
  const byRule = Object.entries(thisWeek.reduce<Record<string, number>>((m, e) => ((m[e.rule] = (m[e.rule] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const byHour = Array.from({ length: 24 }, (_, h) => thisWeek.filter((e) => new Date(e.t).getHours() === h).length);
  const hourMax = Math.max(1, ...byHour);
  const hardHours = byHour.map((n, h) => [h, n] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
  const blockedToday = data.events.filter((e) => new Date(e.t).toLocaleDateString('sv') === today()).length;
  // Private (incognito) tabs: today, 7 and 30 days, and the last 30 days' pace over a year.
  const priv = data.priv ?? {};
  const since = (n: number) => new Date(Date.now() - (n - 1) * 86_400_000).toLocaleDateString('sv');
  const privSum = (n: number) => Object.entries(priv).filter(([d]) => d >= since(n)).reduce((a, [, ms]) => a + ms, 0);
  const first = Object.keys(priv).sort()[0];
  const tracked = first ? Math.min(30, Math.max(1, Math.floor((Date.now() - new Date(`${first}T00:00`).getTime()) / 86_400_000) + 1)) : 1;

  const yearHours = Math.round((privSum(30) / tracked) * 365 / 3_600_000);
  const todayKey = today();
  const apps = day.slice(0, 10);
  const empty = !week.some(([, ms]) => ms > 0); // no screen time yet: the chart shows its shape only

  return (
    <Screen hero>
      <View style={st.hero}>
        <Text style={st.caption}>Screen time today</Text>
        <Text style={st.count}>{parts(total).map(([n, u], i) => <Text key={u}>{i > 0 && ' '}{n}<Text style={st.unit}>{u}</Text></Text>)}</Text>
      </View>

      {/* The week: one bar a day, today in green. */}
      {(
        <View style={st.chart} accessible accessibilityLabel={`Screen time, last 7 days: ${week.map(([d, ms]) => `${new Date(d).toLocaleDateString(undefined, { weekday: 'long' })} ${short(ms)}`).join(', ')}`}>
          {week.map(([d, ms], i) => (
            <View key={d} style={st.barCol}>
              {/* Spacer, value, bar: the value sits on top of its bar. */}
              <View style={st.barTrack}>
                <View style={{ flex: 1 - (empty ? GHOST[i] : ms / max) }} />
                {ms > 0 && <Text style={[st.barValue, d === todayKey && { color: palette.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{short(ms)}</Text>}
                <View style={[st.bar, d === todayKey && !empty && st.barToday, { flex: empty ? GHOST[i] : ms / max }, empty && { backgroundColor: palette.card }]} />
              </View>
              <Text style={[st.barLabel, d === todayKey && { color: palette.text }]}>{new Date(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
            </View>
          ))}
        </View>
      )}

      <Head>Apps today</Head>
      {apps.length === 0 ? <BarsGhost rows={4} /> : (
        <>
          <Bars items={apps.map(([pkg, ms]) => [data.labels[pkg.toLowerCase()] ?? pkg, ms] as const)} format={short} icons={apps.map(([pkg]) => <AppIcon key={pkg} pkg={pkg} />)} />
        </>
      )}

      <Head right={byRule.length ? `${blockedToday} today` : undefined}>Blocked this week</Head>
      {byRule.length ? <Bars items={byRule} /> : <BarsGhost rows={3} />}

      {/* When the tries come: one cell an hour, brighter with more tries. */}
      {(
        <>
          <Head right={hardHours[0] ? `Most at ${hourLabel(hardHours[0][0])}` : undefined}>Hardest hours</Head>
          <View accessible accessibilityLabel={`Hardest hours: ${hardHours.map(([h]) => hourLabel(h)).join(', ')}`}>
            <View style={st.hours}>
              {byHour.map((n, h) => <View key={h} style={[st.hour, n > 0 && { backgroundColor: palette.accent, opacity: 0.25 + 0.75 * (n / hourMax) }]} />)}
            </View>
            <View style={st.hourLabels}>
              {[0, 6, 12, 18].map((h) => <Text key={h} style={st.hourLabel}>{hourLabel(h)}</Text>)}
            </View>
          </View>
        </>
      )}

      {data.priv && (
        <>
          <Head>Private browsing</Head>
          <View style={st.tiles}>
            {([['Today', short(privSum(1))], ['7 days', short(privSum(7))], ['30 days', short(privSum(30))], ['A year, at this rate', `${yearHours}h`]] as const).map(([label, value], i) => (
              <View key={label} style={st.tile}>
                <Text style={[st.tileValue, i === 3 && yearHours > 0 && { color: palette.error }]}>{value}</Text>
                <Text style={st.tileLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

/** A section name, with an optional short figure at the right. */
const Head = ({ children, right }: { children: string; right?: string }) => (
  <View style={st.head}>
    <Text style={type.caption}>{children}</Text>
    {!!right && <Text style={[type.caption, { color: palette.textSecondary }]}>{right}</Text>}
  </View>
);

const AppIcon = memo(function AppIcon({ pkg }: { pkg: string }) {
  const icon = useMemo(() => (Platform.OS === 'android' ? NikaoLock.appIcon(pkg) : null), [pkg]);
  return icon ? <Image source={{ uri: icon }} style={st.icon} /> : <View style={[st.icon, st.iconFallback]}><Ionicons name="apps-outline" size={16} color={palette.textSecondary} /></View>;
});

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space.lg, paddingBottom: space.sm },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, marginTop: space.xs, fontVariant: ['tabular-nums'] },
  unit: { color: palette.textMuted },
  chart: { flexDirection: 'row', gap: space.sm, height: 150 },
  barCol: { flex: 1, alignItems: 'center', gap: space.sm },
  barTrack: { flex: 1, alignSelf: 'stretch', justifyContent: 'flex-end' },
  bar: { backgroundColor: palette.cardRaised, borderRadius: 8, alignSelf: 'center', width: '100%', maxWidth: 30, minHeight: 3 },
  barValue: { ...type.caption, fontSize: 11, lineHeight: 14, textAlign: 'center', marginBottom: space.xs, fontVariant: ['tabular-nums'] },
  barToday: { backgroundColor: palette.accent },
  barLabel: { ...type.caption, fontSize: 13 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.lg, marginBottom: -space.xs },
  icon: { width: 28, height: 28, borderRadius: 8 },
  iconFallback: { backgroundColor: palette.cardRaised, alignItems: 'center', justifyContent: 'center' },
  hours: { flexDirection: 'row', gap: 3 },
  hour: { flex: 1, height: 40, borderRadius: 4, backgroundColor: palette.card },
  hourLabels: { flexDirection: 'row', marginTop: space.sm },
  hourLabel: { ...type.caption, fontSize: 12, flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tile: { width: '48.2%', padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, gap: 2 },
  tileValue: { ...type.title, fontFamily: fonts.light, fontVariant: ['tabular-nums'] },
  tileLabel: { ...type.detail },
});
