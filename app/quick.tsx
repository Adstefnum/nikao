import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Banner, Button, Choice, Field, Header, ListEditor, Screen, Section, Subtitle } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { fonts, palette, space } from '@/constants/theme';
import { CATEGORIES, newBlock } from '@/shared/engine.js';
import { fmtMin } from '@/services/format';
import { HOSTED } from '@/services/hosted';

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

  return (
    <Screen header={<Header title={frozen ? (HOSTED ? 'Freeze devices' : Platform.OS === 'web' ? 'Freeze computer' : 'Freeze phone') : 'Quick block'} />} footer={<Button label={`Start for ${fmtMin(mins)}`} icon={frozen ? 'snow' : 'flash'} loading={busy} onPress={start} />}>
      {frozen ? (
        <Subtitle>
          Everything is locked for the time you pick. {Platform.OS === 'web' ? 'The computer locks its screen again and again' : 'Only calls, WhatsApp and Nikao open'}. It can't be stopped early unless your lock allows it.
        </Subtitle>
      ) : (
        <Subtitle>Starts now. Ending it early counts as loosening, so your lock decides.</Subtitle>
      )}
      <Banner kind="error">{error}</Banner>

      <Section>How long</Section>
      <View style={st.wrap}>
        {DURATIONS.map((d) => (
          <Choice key={d} title={fmtMin(d)} selected={!custom && minutes === d} onPress={() => (setMinutes(d), setCustom(''))} style={st.half} />
        ))}
      </View>
      <Field label="Or minutes" value={custom} onChangeText={(t) => setCustom(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="e.g. 90" />

      {!frozen && (
        <>
          <Section>What to block</Section>
          <Choice multi title="The whole internet" detail="Only Nikao's own services stay reachable." selected={blockAll} onPress={() => setBlockAll(!blockAll)} />
          {!blockAll &&
            PICKS.map((k) => (
              <Choice
                key={k}
                multi
                title={(CATEGORIES as any)[k].name}
                detail={(CATEGORIES as any)[k].description}
                selected={picks.includes(k)}
                onPress={() => setPicks(picks.includes(k) ? picks.filter((x) => x !== k) : [...picks, k])}
              />
            ))}
          <Text style={st.label}>Also block these sites</Text>
          <ListEditor items={sites} onChange={setSites} placeholder="example.com" />
        </>
      )}
      {modal}
    </Screen>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  half: { width: '48%' },
  label: { fontFamily: fonts.medium, fontSize: 13, color: palette.textSecondary },
});
