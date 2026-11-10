import { memo, useCallback, useMemo, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import { Body, Card, EmptyState, Header, Screen, Section } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

type Usage = Record<string, Record<string, number>>; // day → app → ms
type Event = { t: number; rule: string }; // never the site: there is no history to read

const today = () => new Date().toLocaleDateString('sv'); // yyyy-mm-dd
const hm = (ms: number) => {
  const m = Math.round(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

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
    const days = Object.keys(u).sort().slice(-7);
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
  const hardHours = byHour.map((n, h) => [h, n] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
  const blockedToday = data.events.filter((e) => new Date(e.t).toLocaleDateString('sv') === today()).length;
  // Private (incognito) tabs: today, 7 and 30 days, and the last 30 days' pace over a year.
  const priv = data.priv ?? {};
  const since = (n: number) => new Date(Date.now() - (n - 1) * 86_400_000).toLocaleDateString('sv');
  const privSum = (n: number) => Object.entries(priv).filter(([d]) => d >= since(n)).reduce((a, [, ms]) => a + ms, 0);
  const first = Object.keys(priv).sort()[0];
  const tracked = first ? Math.min(30, Math.max(1, Math.floor((Date.now() - new Date(`${first}T00:00`).getTime()) / 86_400_000) + 1)) : 1;
  const perYear = Math.round((privSum(30) / tracked) * 365 / 3_600_000);

  return (
    <Screen header={<Header title="Insights" />}>
      <View style={st.stats}>
        <Stat label="Screen time today" value={hm(total)} />
        <Stat label="Blocked today" value={String(blockedToday)} />
      </View>

      {week.length > 1 && (
        <>
          <Section>Last 7 days</Section>
          <Card style={st.chart}>
            {week.map(([d, ms]) => (
              <View key={d} style={st.barCol}>
                <View style={st.barTrack}>
                  <View style={[st.bar, { height: `${(ms / max) * 100}%` }]} />
                </View>
                <Text style={st.barLabel}>{new Date(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      <Section>Apps today</Section>
      <Card>
        {day.length === 0 && <EmptyState icon="time-outline" title="No app time yet" detail="The blocker records how long each app is open while it is on." />}
        {day.slice(0, 25).map(([pkg, ms], i) => (
          <AppTime key={pkg} pkg={pkg} label={data.labels[pkg.toLowerCase()] ?? pkg} ms={ms} share={ms / day[0][1]} last={i === Math.min(day.length, 25) - 1} />
        ))}
      </Card>

      {data.priv && (
        <>
          <Section>Time in private browsing</Section>
          <Card>
            {([['Today', privSum(1)], ['Last 7 days', privSum(7)], ['Last 30 days', privSum(30)]] as const).map(([label, ms], i) => (
              <View key={label} style={[st.appRow, i < 2 && st.divider]}>
                <Text style={st.app}>{label}</Text>
                <Text style={st.time}>{hm(ms)}</Text>
              </View>
            ))}
          </Card>
          <Body muted>{privSum(30) > 0 ? `At this rate: ${perYear > 1 ? `${perYear} hours` : 'about 1 hour'} a year.` : 'No time in private tabs recorded.'} Incognito and private tabs in Chrome, Samsung Internet, Firefox, Edge, Brave and others count here.</Body>
        </>
      )}

      <Section>Blocked this week</Section>
      <Card>
        {byRule.length === 0 && <EmptyState icon="shield-checkmark-outline" title="Nothing blocked this week" detail="Nikao counts what it stops, by rule. It never keeps which site or app it was." />}
        {byRule.map(([rule, n], i) => (
          <View key={rule} style={[st.appRow, i < byRule.length - 1 && st.divider]}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={st.appHead}>
                <Text style={st.app} numberOfLines={1}>{rule}</Text>
                <Text style={st.time}>{n}</Text>
              </View>
              <View style={st.track}><View style={[st.fill, { width: `${Math.max((n / byRule[0][1]) * 100, 2)}%` }]} /></View>
            </View>
          </View>
        ))}
      </Card>
      {hardHours.length > 0 && <Body muted>Hardest hours: {hardHours.map(([h]) => hourLabel(h)).join(', ')}. Plan something for then, or schedule a stricter block.</Body>}
      <Body muted>Your partner gets a weekly summary like this, and a message straight away if many tries come close together.</Body>
    </Screen>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <View style={st.stat}>
    <Text style={st.statValue}>{value}</Text>
    <Text style={st.meta}>{label}</Text>
  </View>
);

/** Forest-style row: icon, name and time, with a bar relative to the most used app. */
const AppTime = memo(function AppTime({ pkg, label, ms, share, last }: { pkg: string; label: string; ms: number; share: number; last: boolean }) {
  const icon = useMemo(() => (Platform.OS === 'android' ? NikaoLock.appIcon(pkg) : null), [pkg]);
  return (
    <View style={[st.appRow, !last && st.divider]}>
      {icon ? <Image source={{ uri: icon }} style={st.icon} /> : <View style={[st.icon, st.iconFallback]}><Ionicons name="apps-outline" size={18} color={palette.accent} /></View>}
      <View style={{ flex: 1, gap: 6 }}>
        <View style={st.appHead}>
          <Text style={st.app} numberOfLines={1}>{label}</Text>
          <Text style={st.time}>{hm(ms)}</Text>
        </View>
        <View style={st.track}><View style={[st.fill, { width: `${Math.max(share * 100, 2)}%` }]} /></View>
      </View>
    </View>
  );
});

const st = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, gap: 4 },
  statValue: { fontFamily: fonts.bold, fontSize: 24, color: palette.text },
  chart: { flexDirection: 'row', gap: space.sm, padding: space.lg, height: 160 },
  barCol: { flex: 1, alignItems: 'center', gap: space.xs },
  barTrack: { flex: 1, width: '70%', justifyContent: 'flex-end' },
  bar: { backgroundColor: palette.accent, borderRadius: 4, minHeight: 2 },
  barLabel: { fontFamily: fonts.medium, fontSize: 12, color: palette.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  appHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  count: { fontFamily: fonts.semibold, fontSize: 13, color: palette.textSecondary, backgroundColor: palette.cardRaised, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },
  icon: { width: 36, height: 36, borderRadius: 10 },
  iconFallback: { backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: palette.cardRaised, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: palette.accent },
  app: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: palette.text },
  time: { fontFamily: fonts.semibold, fontSize: 14, color: palette.accent },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: palette.textSecondary },
});
