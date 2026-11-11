import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Banner, Button, Chip, Field, Header, ListEditor, Screen, Section, chips, type IconName } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { usePolicy } from '@/components/lockgate';
import { space, type } from '@/constants/theme';
import { CATEGORIES, newBlock } from '@/shared/engine.js';
import { fmtMin } from '@/services/format';

const DURATIONS = [25, 60, 120, 240, 480, 1440];
const PICKS = ['social', 'video', 'gaming', 'news', 'shopping', 'dating'] as const;

/** AppBlock's Quick Block and Cold Turkey's Frozen Turkey: start now, run for a time. */
export default function Quick() {
  const frozen = useLocalSearchParams<{ frozen?: string }>().frozen === '1';
  const { policy, commit, modal, busy, error } = usePolicy();
  const [minutes, setMinutes] = useState(60);
  const [custom, setCustom] = useState('');
  const [picks, setPicks] = useState<string[]>(['social', 'video']);
  const [sites, setSites] = useState<string[]>([]);
  const [blockAll, setBlockAll] = useState(false);
  if (!policy) return null;

  const mins = Number(custom) > 0 ? Number(custom) : minutes;
  const start = async () => {
    const cats = picks.map((k) => (CATEGORIES as any)[k]);
    const b = newBlock(frozen ? `Frozen ${fmtMin(mins)}` : `Quick block ${fmtMin(mins)}`, {
      until: Date.now() + mins * 60_000,
      frozen,
      blockAll: !frozen && blockAll,
      sites: frozen ? [] : [...cats.flatMap((c) => c.domains), ...sites],
      apps: frozen ? [] : cats.flatMap((c) => c.apps),
    });
    const r = await commit({ ...policy, blocks: [...policy.blocks, b] });
    if (r?.status === 'applied') router.back();
  };

  const what = frozen ? (Platform.OS === 'web' ? 'Freeze the computer for' : 'Freeze the phone for') : 'Block for';

  return (
    <Screen header={<Header title={frozen ? 'Freeze' : 'Quick block'} />} footer={<Button label="Start" icon={frozen ? 'snow' : 'flash'} loading={busy} onPress={start} />}>
      <View style={st.hero}>
        <Text style={st.caption}>{what}</Text>
        <Text style={st.count}>{fmtMin(mins)}</Text>
        {/* Frozen: what still opens. */}
        {frozen && Platform.OS !== 'web' && <Text style={st.caption}>Calls, WhatsApp and Nikao stay open</Text>}
      </View>
      <Banner kind="error">{error}</Banner>

      <View style={[chips, { justifyContent: 'center' }]}>
        {DURATIONS.map((d) => <Chip key={d} label={fmtMin(d)} on={!custom && minutes === d} onPress={() => (setMinutes(d), setCustom(''))} />)}
      </View>
      <Field label="Or minutes" value={custom} onChangeText={(t) => setCustom(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="90" />

      {!frozen && (
        <>
          <Section>What</Section>
          <View style={grid}>
            <Pick icon="globe-outline" title="The whole internet" on={blockAll} onPress={() => setBlockAll(!blockAll)} />
            {!blockAll && PICKS.map((k) => (
              <Pick key={k} icon={ICONS[k]} title={(CATEGORIES as any)[k].name} on={picks.includes(k)} onPress={() => setPicks(picks.includes(k) ? picks.filter((x) => x !== k) : [...picks, k])} />
            ))}
          </View>
          {!blockAll && (
            <>
              <Section>Sites too</Section>
              <ListEditor items={sites} onChange={setSites} placeholder="example.com" />
            </>
          )}
        </>
      )}
      {modal}
    </Screen>
  );
}

const ICONS: Record<(typeof PICKS)[number], IconName> = { social: 'chatbubbles-outline', video: 'film-outline', gaming: 'game-controller-outline', news: 'newspaper-outline', shopping: 'bag-handle-outline', dating: 'heart-outline' };

/** One thing to block, as a tile: its light is on while it is chosen. */
const Pick = ({ icon, title, on, onPress }: { icon: IconName; title: string; on: boolean; onPress: () => void }) => (
  <Tile small icons={[icon]} tone={on ? 'on' : 'off'} title={title} onPress={onPress} />
);

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.md },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'] },
});
