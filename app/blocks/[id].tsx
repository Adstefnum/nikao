import { useEffect, useState } from 'react';
import { PermissionsAndroid, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Body, Button, Choice, Disclosure, Field, Header, ListEditor, Screen, Section, Toggle } from '@/components/ui';
import NikaoLock from '@/modules/nikao-lock';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { AppPicker } from '@/components/apppicker';
import { BulkImport } from '@/components/bulkimport';
import { fonts, palette, radius, space } from '@/constants/theme';
import { dayName, describeSchedule, fmtMin, when } from '@/services/format';
import type { Block } from '@/services/policy';
import { DEVICE_ONLY_NOTE, HOSTED } from '@/services/hosted';
import { SUGGEST_NOTE } from '@/services/suggest';

export default function BlockEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { policy, commit, modal, busy, error } = usePolicy();
  const admin = useIsAdmin();
  const [b, setB] = useState<Block | null>(null);
  const [picker, setPicker] = useState(false);
  const [importing, setImporting] = useState(false);
  const [placeError, setPlaceError] = useState('');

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

  return (
    <Screen
      header={<Header title={b.name || 'Block'} />}
      footer={<Button label="Save" icon="checkmark" loading={busy} onPress={() => saveBlock()} />}
    >
      <Banner kind="error">{error}</Banner>
      <Field label="Name" value={b.name} onChangeText={(name) => up({ name })} />

      <Disclosure title="What to block" open>
        <Text style={[st.label, { marginTop: 0 }]}>Apps</Text>
        {HOSTED ? (
          <>
            <Body muted>Type the app's package or name. {DEVICE_ONLY_NOTE} The app list is on your devices.</Body>
          </>
        ) : (
          <Pressable onPress={() => setPicker(true)} accessibilityRole="button" style={({ pressed }) => [st.pickRow, pressed && { opacity: 0.85 }]}>
            <Ionicons name="apps-outline" size={20} color={palette.accent} />
            <Text style={st.pickText}>{b.apps.length ? `${b.apps.length} app${b.apps.length === 1 ? '' : 's'} chosen` : 'Choose apps'}</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
        )}
        {HOSTED && <ListEditor items={b.apps} onChange={(apps) => up({ apps })} placeholder="package or app name" />}

        <Text style={st.label}>Websites</Text>
        <ListEditor items={b.sites} onChange={(sites) => up({ sites })} placeholder="example.com" emptyText="Domains block every subdomain. Paths and wildcards work: reddit.com/r/all" />

        <Text style={st.label}>Words</Text>
        <ListEditor items={b.keywords} onChange={(keywords) => up({ keywords })} placeholder="keyword" emptyText='Blocked in web addresses, searches and page titles. "Quotes" = whole word only.' />

        <View style={st.inner}>
          <Toggle title="The whole internet" detail="Everything except this block's exceptions" value={b.blockAll} onChange={(blockAll) => up({ blockAll })} />
          <Toggle title="Freeze the device" detail="Only calls and Nikao open while it runs" value={b.frozen} onChange={(frozen) => up({ frozen })} last />
        </View>
      </Disclosure>

      <Disclosure title="When" summary={describeSchedule(b)}>
        <Body muted>No time window and no timer = always on. Overnight works (22:00–06:00).</Body>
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
        <Button label="Add a time window" kind="secondary" icon="time-outline" onPress={() => up({ schedule: [...b.schedule, { days: [0, 1, 2, 3, 4, 5, 6], start: '21:00', end: '07:00' }] })} />

        <Text style={st.label}>{b.until > now ? `Timer: running until ${when(b.until)}` : 'Timer: run from now for'}</Text>
        <View style={st.chips}>
          {[60, 240, 1440, 10080].map((m) => (
            <Chip key={m} label={`${b.until > now ? '+' : ''}${fmtMin(m)}`} onPress={() => up({ until: Math.max(b.until, now) + m * 60_000 })} />
          ))}
        </View>

        <Field label="Daily allowance (minutes a day, then blocked; 0 = none)" value={String(b.limitMin || '')} onChangeText={(t) => up({ limitMin: Number(t.replace(/\D/g, '')) || 0 })} keyboardType="number-pad" placeholder="0" />
      </Disclosure>

      <Disclosure title="More options" summary="Exceptions, place, titles">
        <Text style={st.label}>Exceptions: always allowed, even when this block matches</Text>
        <ListEditor items={b.allow} onChange={(allow) => up({ allow })} placeholder="docs.google.com" emptyText="No exceptions." />

        <Text style={st.label}>Page titles (computer browsers)</Text>
        <ListEditor items={b.titles} onChange={(titles) => up({ titles })} placeholder="title word" emptyText="No title words." />

        <Text style={st.label}>Where</Text>
        <Body muted>
          {b.place
            ? `${b.place.when === 'near' ? 'Only within' : 'Everywhere except within'} ${b.place.radius} m of the saved place.`
            : 'Everywhere. Set a place to run this block only at home, or only away from it.'}
        </Body>
        {b.place && (
          <>
            <Choice title="Only at this place" selected={b.place.when === 'near'} onPress={() => up({ place: { ...b.place!, when: 'near' } })} />
            <Choice title="Everywhere except this place" selected={b.place.when === 'away'} onPress={() => up({ place: { ...b.place!, when: 'away' } })} />
            <View style={st.chips}>
              {[150, 300, 1000].map((m) => <Chip key={m} label={`${m} m${b.place!.radius === m ? ' ✓' : ''}`} onPress={() => up({ place: { ...b.place!, radius: m } })} />)}
              <Chip label="Everywhere" onPress={() => up({ place: null })} />
            </View>
          </>
        )}
        {!!placeError && <Banner kind="error">{placeError}</Banner>}
        <Button label={b.place ? 'Move the place to where I am' : 'Use where I am now'} kind="secondary" icon="location-outline" onPress={pickPlace} />

        {admin && <Button label="Bulk import (paste, file or URL)" kind="secondary" icon="cloud-download-outline" onPress={() => setImporting(true)} />}
        {admin && (
          <>
            <Text style={st.label}>Date lock on this block (admin)</Text>
            <Body muted>A date lock refuses loosening before the date, even with the partner's code.</Body>
            {LOCKS.map((l) => {
              const lock = l.days ? { type: 'until' as const, until: new Date(now + l.days * 86_400_000).setHours(23, 59, 0, 0) } : undefined;
              const selected = l.days ? (b.lock as any)?.type === 'until' && Math.abs((b.lock as any).until - lock!.until) < 60_000 : (b.lock as any)?.type !== 'until';
              return <Choice key={l.title} title={l.title} detail={l.detail} selected={selected} onPress={() => up({ lock })} />;
            })}
          </>
        )}
      </Disclosure>
      <Body muted>{SUGGEST_NOTE}</Body>

      <Section>Turn off or pause</Section>
      <Body muted>{b.pausedUntil > now ? `Paused until ${when(b.pausedUntil)}.` : 'These loosen the block, so your partner approves them.'}</Body>
      <View style={st.inner}>
        <Toggle title="Block is on" detail={describeSchedule(b)} value={b.enabled} onChange={(enabled) => up({ enabled })} last />
      </View>
      <View style={st.chips}>
        {[15, 60].map((m) => <Chip key={m} label={`Pause ${fmtMin(m)}`} onPress={() => saveBlock({ ...b, pausedUntil: now + m * 60_000 })} />)}
        {b.pausedUntil > now && <Chip label="Resume" onPress={() => saveBlock({ ...b, pausedUntil: 0 })} />}
      </View>
      <Button label="Delete block" kind="ghost" icon="trash-outline" onPress={remove} />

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
    </Screen>
  );
}

const LOCKS: { title: string; detail: string; days: number }[] = [
  { title: 'Partner only', detail: 'No date lock on this block.', days: 0 },
  { title: 'Locked for 7 days', detail: 'No loosening for a week, then the partner decides.', days: 7 },
  { title: 'Locked for 30 days', detail: 'No loosening for a month, then the partner decides.', days: 30 },
];

const Chip = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.chip, pressed && { opacity: 0.8 }]}>
    <Text style={st.chipText}>{label}</Text>
  </Pressable>
);

const st = StyleSheet.create({
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: palette.cardRaised },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: palette.text, marginTop: space.xs },
  inner: { borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, overflow: 'hidden' },
  pickText: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: palette.text },
  window: { gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.borderStrong },
  dayOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  dayText: { fontFamily: fonts.semibold, fontSize: 13, color: palette.text },
  times: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  time: { flex: 1, height: 44, fontFamily: fonts.medium, fontSize: 16, color: palette.text, textAlign: 'center', backgroundColor: palette.card, borderRadius: radius.md, borderWidth: 1, borderColor: palette.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.lg, paddingVertical: space.sm + 2, borderRadius: radius.pill, backgroundColor: palette.cardRaised, borderWidth: 1, borderColor: palette.borderStrong },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: palette.text },
});
