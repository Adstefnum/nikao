import { useEffect, useState } from 'react';
import { PermissionsAndroid, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Body, Button, Choice, Field, Header, ListEditor, Screen, Toggle } from '@/components/ui';
import NikaoLock from '@/modules/nikao-lock';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { AppPicker } from '@/components/apppicker';
import { BulkImport } from '@/components/bulkimport';
import { fonts, palette, radius, space, type } from '@/constants/theme';
import { dayName, describeSchedule, fmtMin, when } from '@/services/format';
import type { Block } from '@/services/policy';
import { HOSTED } from '@/services/hosted';
import { SUGGEST_NOTE } from '@/services/suggest';

export default function BlockEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { policy, commit, modal, busy, error } = usePolicy();
  const admin = useIsAdmin();
  const [b, setB] = useState<Block | null>(null);
  const [picker, setPicker] = useState(false);
  const [importing, setImporting] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [stage, setStage] = useState<Stage>('what');

  useEffect(() => {
    if (policy && !b) setB(policy.blocks.find((x) => x.id === id) ?? null);
  }, [policy]);
  if (!policy) return null;
  if (!b) return <Screen header={<Header title="Block" />}><Body muted>This block no longer exists.</Body></Screen>;

  const up = (patch: Partial<Block>) => setB({ ...b, ...patch });
  const saveBlock = async (next = b) => {
    const r = await commit({ ...policy, blocks: policy.blocks.map((x) => (x.id === next.id ? next : x)) });
    if (r?.status === 'applied') router.back();
  };
  const remove = async () => {
    const r = await commit({ ...policy, blocks: policy.blocks.filter((x) => x.id !== b.id) });
    if (r?.status === 'applied') router.back();
  };
  const now = Date.now();

  // Location only when a block needs it, "while using" only (no background location:
  // an old fix counts as unknown, which keeps the block on).
  const pickPlace = async () => {
    setPlaceError('');
    const P = PermissionsAndroid.PERMISSIONS;
    if ((await PermissionsAndroid.request(P.ACCESS_FINE_LOCATION)) !== 'granted') return setPlaceError('Nikao needs location to know where this block applies.');
    const here = NikaoLock.currentLocation();
    if (!here) return setPlaceError("Couldn't find your location yet. Open Maps once, then try again.");
    up({ place: { ...here, radius: b.place?.radius ?? 300, when: b.place?.when ?? 'near' } });
  };

  const overlays = (
    <>
      {picker && <AppPicker selected={b.apps} onClose={() => setPicker(false)} onDone={(apps) => (up({ apps }), setPicker(false))} />}
      {importing && (
        <BulkImport
          onClose={() => setImporting(false)}
          onImport={({ sites, keywords, apps }) => {
            up({ sites: [...new Set([...b.sites, ...sites])], keywords: [...new Set([...b.keywords, ...keywords])], apps: [...new Set([...b.apps, ...apps])] });
            setImporting(false);
          }}
        />
      )}
      {modal}
    </>
  );

  return (
    <Screen
      footer={<Button label="Save" icon="checkmark" loading={busy} onPress={() => saveBlock()} />}
      header={
        <>
          <Header title={b.name || 'Block'} />
          <TextInput value={b.name} onChangeText={(name) => up({ name })} placeholder="Name" placeholderTextColor={palette.textMuted} accessibilityLabel="Name" style={st.name} />
          {/* The stages by name: the one that is open has the green line, and a tap goes to any other. One Save for all of them. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs} accessibilityRole="tablist">
            {(Object.keys(STAGES) as Stage[]).filter((k) => admin || k !== 'admin').map((k) => (
              <Pressable key={k} onPress={() => setStage(k)} accessibilityRole="tab" accessibilityState={{ selected: k === stage }} style={st.tab}>
                <Text style={[st.tabText, k === stage && { color: palette.text }]}>{STAGES[k]}</Text>
                <View style={[st.tabLine, k === stage && { backgroundColor: palette.accent }]} />
              </Pressable>
            ))}
          </ScrollView>
        </>
      }>
      <Banner kind="error">{error}</Banner>

      {stage === 'what' && (
        <>
          <Text style={[st.label, { marginTop: 0 }]}>Apps</Text>
          {HOSTED
            ? <ListEditor items={b.apps} onChange={(apps) => up({ apps })} placeholder="package or app name" />
            : (
              <Pressable onPress={() => setPicker(true)} accessibilityRole="button" style={({ pressed }) => [st.pickRow, pressed && { opacity: 0.85 }]}>
                <Ionicons name="apps-outline" size={20} color={palette.textSecondary} />
                <Text style={st.pickText}>{b.apps.length ? `${b.apps.length} app${b.apps.length === 1 ? '' : 's'} chosen` : 'Choose apps'}</Text>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            )}
          <Text style={st.label}>Websites</Text>
          <ListEditor items={b.sites} onChange={(sites) => up({ sites })} placeholder="example.com" />
          <Text style={st.label}>Words</Text>
          <ListEditor items={b.keywords} onChange={(keywords) => up({ keywords })} placeholder="keyword" />
          <View>
            <Toggle title="The whole internet" value={b.blockAll} onChange={(blockAll) => up({ blockAll })} />
            <Toggle title="Freeze the device" value={b.frozen} onChange={(frozen) => up({ frozen })} last />
          </View>
          {/* A disclosure, so it stays: new items are shared without the user's name. */}
          <Text style={st.note}>{SUGGEST_NOTE}</Text>
        </>
      )}

      {stage === 'when' && (
        <>
          <Text style={st.label}>Time windows</Text>
          {b.schedule.map((w, i) => (
            <View key={i} style={st.window}>
              <View style={st.days}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const on = w.days.includes(d);
                  return (
                    <Pressable key={d} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={dayName(d)}
                      onPress={() => up({ schedule: b.schedule.map((x, j) => (j === i ? { ...x, days: on ? x.days.filter((y) => y !== d) : [...x.days, d] } : x)) })} style={[st.day, on && st.dayOn]}>
                      <Text style={[st.dayText, on && { color: palette.onAccent }]}>{dayName(d).slice(0, 2)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={st.times}>
                {(['start', 'end'] as const).map((k) => (
                  <TextInput
                    key={k}
                    value={w[k]}
                    onChangeText={(t) => up({ schedule: b.schedule.map((x, j) => (j === i ? { ...x, [k]: t } : x)) })}
                    placeholder="HH:MM"
                    placeholderTextColor={palette.textMuted}
                    style={st.time}
                    maxLength={5}
                  />
                ))}
                <Pressable onPress={() => up({ schedule: b.schedule.filter((_, j) => j !== i) })} hitSlop={10} accessibilityLabel="Remove window">
                  <Ionicons name="trash-outline" size={20} color={palette.error} />
                </Pressable>
              </View>
            </View>
          ))}
          <Button label="Add a window" kind="secondary" icon="add" onPress={() => up({ schedule: [...b.schedule, { days: [0, 1, 2, 3, 4, 5, 6], start: '21:00', end: '07:00' }] })} />

          <Text style={st.label}>{b.until > now ? `Timer, until ${when(b.until)}` : 'Timer, from now'}</Text>
          <View style={st.chips}>
            {[60, 240, 1440, 10080].map((m) => (
              <Chip key={m} label={`${b.until > now ? '+' : ''}${fmtMin(m)}`} onPress={() => up({ until: Math.max(b.until, now) + m * 60_000 })} />
            ))}
          </View>

          <Field label="Daily allowance, minutes" value={String(b.limitMin || '')} onChangeText={(t) => up({ limitMin: Number(t.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" placeholder="0" />
        </>
      )}

      {stage === 'allow' && <ListEditor items={b.allow} onChange={(allow) => up({ allow })} placeholder="docs.google.com" />}

      {stage === 'where' && (
        <>
          {b.place && (
            <>
              <View>
                <Choice title="Only at this place" selected={b.place.when === 'near'} onPress={() => up({ place: { ...b.place!, when: 'near' } })} />
                <Choice title="Everywhere except this place" selected={b.place.when === 'away'} onPress={() => up({ place: { ...b.place!, when: 'away' } })} />
              </View>
              <View style={st.chips}>
                {[150, 300, 1000].map((m) => <Chip key={m} label={`${m} m`} on={b.place!.radius === m} onPress={() => up({ place: { ...b.place!, radius: m } })} />)}
                <Chip label="Everywhere" onPress={() => up({ place: null })} />
              </View>
            </>
          )}
          {!!placeError && <Banner kind="error">{placeError}</Banner>}
          <Button label={b.place ? 'Move to where I am' : 'Use where I am now'} kind="secondary" icon="location-outline" onPress={pickPlace} />
        </>
      )}

      {stage === 'state' && (
        <>
          <Toggle title="Block is on" value={b.enabled} onChange={(enabled) => up({ enabled })} last />
          <Text style={st.label}>{b.pausedUntil > now ? `Paused until ${when(b.pausedUntil)}` : 'Pause'}</Text>
          <View style={st.chips}>
            {[15, 60].map((m) => <Chip key={m} label={fmtMin(m)} onPress={() => saveBlock({ ...b, pausedUntil: now + m * 60_000 })} />)}
            {b.pausedUntil > now && <Chip label="Resume" onPress={() => saveBlock({ ...b, pausedUntil: 0 })} />}
          </View>
          <View style={{ marginTop: space.xl }}>
            <Button label="Delete block" kind="ghost" icon="trash-outline" onPress={remove} />
          </View>
        </>
      )}

      {stage === 'admin' && (
        <>
          <Button label="Bulk import" kind="secondary" icon="cloud-download-outline" onPress={() => setImporting(true)} />
          <Text style={st.label}>Date lock</Text>
          <View>
            {LOCKS.map((l) => {
              const lock = l.days ? { type: 'until' as const, until: new Date(now + l.days * 86_400_000).setHours(23, 59, 0, 0) } : undefined;
              const selected = l.days ? (b.lock as any)?.type === 'until' && Math.abs((b.lock as any).until - lock!.until) < 60_000 : (b.lock as any)?.type !== 'until';
              return <Choice key={l.title} title={l.title} selected={selected} onPress={() => up({ lock })} />;
            })}
          </View>
          <Text style={st.label}>Page titles (computer browsers)</Text>
          <ListEditor items={b.titles} onChange={(titles) => up({ titles })} placeholder="title word" />
        </>
      )}
      {overlays}
    </Screen>
  );
}

type Stage = 'what' | 'when' | 'allow' | 'where' | 'state' | 'admin';
const STAGES: Record<Stage, string> = { what: 'What', when: 'When', allow: 'Exceptions', where: 'Where', state: 'On or off', admin: 'Admin' };

const LOCKS: { title: string; days: number }[] = [
  { title: 'Partner only', days: 0 },
  { title: 'Locked for 7 days', days: 7 },
  { title: 'Locked for 30 days', days: 30 },
];

const Chip = ({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={({ pressed }) => [st.chip, on && st.chipOn, pressed && { opacity: 0.8 }]}>
    <Text style={[st.chipText, on && { color: palette.onAccent }]}>{label}</Text>
  </Pressable>
);

const st = StyleSheet.create({
  name: { ...type.title, paddingHorizontal: space.xl, paddingVertical: space.sm },
  tabs: { paddingHorizontal: space.xl, gap: 18, paddingTop: space.sm },
  tab: { height: 44, justifyContent: 'center', gap: 6 },
  tabText: { ...type.row, fontSize: 16, color: palette.textMuted },
  tabLine: { height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  note: { ...type.detail, color: palette.textMuted },
  chipOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: palette.card },
  label: { ...type.caption, marginTop: space.md },
  pickText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: palette.text },
  window: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.borderStrong },
  dayOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  dayText: { fontFamily: fonts.semibold, fontSize: 13, color: palette.text },
  times: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  time: { flex: 1, height: 44, fontFamily: fonts.medium, fontSize: 16, color: palette.text, textAlign: 'center', backgroundColor: palette.well, borderRadius: radius.md, borderWidth: 1, borderColor: palette.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.lg, paddingVertical: space.sm + 2, borderRadius: radius.pill, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: palette.text },
});
