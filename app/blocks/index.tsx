import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, EmptyState, Header, Screen, StatusChip } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { BlockSheet, blockContents, blockStatus, useAddBlock } from '@/components/blocksheet';
import { fonts, palette, space } from '@/constants/theme';
import { compile, ruleActive } from '@/shared/engine.js';
import { describeSchedule } from '@/services/format';

/** A plain list of blocks with a status chip each (AppBlock / Opal rules list). */
export default function Blocks() {
  const { policy, commit, modal, busy } = usePolicy();
  const [sheet, setSheet] = useState(false);
  const add = useAddBlock(policy, commit);
  if (!policy) return null;
  const now = Date.now();
  const rules = new Map(compile(policy).rules.map((r: any) => [r.id, r]));

  return (
    <Screen header={<Header title="Blocks" />} footer={<Button label="Block something" icon="add" loading={busy} onPress={() => setSheet(true)} />}>
      {policy.blocks.length === 0 && (
        <EmptyState icon="layers-outline" title="No blocks yet" detail="Adult content, VPNs and SafeSearch are already on for you. Add a block for anything else: an app, a site, a word, a time of day." />
      )}
      {policy.blocks.length > 0 && (
        <Card>
          {policy.blocks.map((b, i) => {
            const r: any = rules.get(b.id);
            const s = blockStatus(b, !!r && ruleActive(r, now), now);
            return (
              <Pressable key={b.id} onPress={() => router.push(`/blocks/${b.id}`)} accessibilityRole="button"
                style={({ pressed, hovered }: any) => [st.row, i < policy.blocks.length - 1 && st.divider, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={st.title} numberOfLines={1}>{b.name}</Text>
                  <Text style={st.detail} numberOfLines={1}>{blockContents(b)}</Text>
                  <Text style={st.detail} numberOfLines={1}>{describeSchedule(b)}</Text>
                </View>
                <StatusChip tone={s.tone} label={s.label} />
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
              </Pressable>
            );
          })}
        </Card>
      )}
      <Text style={st.note}>Adding a block works at once. Turning one off or deleting it needs approval.</Text>
      {sheet && <BlockSheet onClose={() => setSheet(false)} add={add} />}
      {modal}
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text, letterSpacing: -0.2 },
  detail: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary },
  note: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: palette.textMuted, textAlign: 'center', paddingHorizontal: space.lg },
});
