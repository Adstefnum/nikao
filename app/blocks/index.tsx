import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Fab, Screen, Section } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { usePolicy } from '@/components/lockgate';
import { BlockSheet, blockContents, blockStatus, useAddBlock } from '@/components/blocksheet';
import { palette, space, type } from '@/constants/theme';
import { CATEGORIES, CORE, compile, ruleActive } from '@/shared/engine.js';
import { describeSchedule } from '@/services/format';

/** How many blocks run now, then the list with a status light each. */
export default function Blocks() {
  const { policy, commit, modal, busy } = usePolicy();
  const [sheet, setSheet] = useState(false);
  const add = useAddBlock(policy, commit);
  if (!policy) return null;
  const now = Date.now();
  const rules = new Map(compile(policy).rules.map((r: any) => [r.id, r]));

  const state = policy.blocks.map((b) => { const r: any = rules.get(b.id); return blockStatus(b, !!r && ruleActive(r, now), now); });
  // Nikao's own protections: the categories on this account, then the two guards. They are set on the filters page, not here.
  const builtin = [
    // The core categories are on for every account, whatever the stored policy says (engine.js enforce).
    ...Object.entries({ ...policy.categories, ...Object.fromEntries(CORE.categories.map((k: string) => [k, true])) }).filter(([k]) => k in CATEGORIES).map(([k, on]) => ({ name: (CATEGORIES as Record<string, { name: string }>)[k].name, on: !!on })),
    { name: 'SafeSearch', on: !!policy.safeSearch },
    { name: 'Install guard', on: !!policy.guardInstalls },
  ];
  const live = state.filter((s) => s.tone === 'on').length + builtin.filter((b) => b.on).length;

  return (
    <Screen
      fab={<Fab label="Block something" loading={busy} onPress={() => setSheet(true)}><Image source={require('@/assets/emblem/glyph-shield.png')} style={st.fabArt} /></Fab>}
      // The figure stays put; the list scrolls under it.
      header={
        <View style={st.hero}>
          <Text style={st.caption}>Blocking now</Text>
          <Text style={st.count}>{live}<Text style={st.of}> of {policy.blocks.length + builtin.length}</Text></Text>
        </View>
      }>
      <Section>Always on</Section>
      <View style={grid}>
        {builtin.map((b) => (
          <Tile key={b.name} small icons={['lock-closed-outline']} tone={b.on ? 'on' : 'off'} label={b.on ? 'On' : 'Off'} title={b.name} onPress={() => router.push('/filters')} />
        ))}
      </View>
      {policy.blocks.length > 0 && <Section>Your blocks</Section>}
      <View style={grid}>
        {policy.blocks.map((b, i) => {
          // What kind of thing it blocks, never which one.
          const kinds = ([[b.blockAll, 'planet-outline'], [b.frozen, 'snow-outline'], [b.apps.length, 'apps-outline'], [b.sites.length, 'globe-outline'], [b.keywords.length, 'text-outline']] as const).filter(([on]) => on).map(([, icon]) => icon);
          return <Tile key={b.id} icons={kinds.length ? kinds : ['ellipse-outline']} tone={state[i].tone} label={state[i].label} title={b.name} lines={[blockContents(b), describeSchedule(b)]} onPress={() => router.push(`/blocks/${b.id}`)} />;
        })}
      </View>
      {sheet && <BlockSheet onClose={() => setSheet(false)} add={add} policy={policy} commit={commit} />}
      {modal}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space.xl + space.lg, paddingBottom: space.xl },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, marginTop: space.xs, fontVariant: ['tabular-nums'] },
  of: { color: palette.textMuted },
  fabArt: { width: 44, height: 44 },
});
