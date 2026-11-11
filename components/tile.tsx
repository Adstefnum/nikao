import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { IconName } from '@/components/ui';
import { palette, radius, space, type } from '@/constants/theme';

// Widths in %, with the column gap left to space-between: a fixed gap plus two % widths wraps to one column on a narrow phone.
export const grid = { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md } as const;

/**
 * A thing you pick up, two to a line: what kind it is, its light (when it has a state), its name.
 * Blocks and the settings places use it. Wrap tiles in a View with the `grid` style.
 */
export function Tile({ icons, tone, label = '', title, lines = [], small, onPress }: { icons: readonly IconName[]; tone?: 'on' | 'wait' | 'off' | 'warn'; label?: string; title: string; lines?: string[]; small?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={[title, label || lines[0]].filter(Boolean).join(': ')}
      style={({ pressed, hovered }: any) => [st.tile, small && st.tileSmall, (pressed || hovered) && { backgroundColor: palette.cardRaised }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <View style={st.top}>
        <View style={st.kinds}>
          {icons.map((icon) => <Ionicons key={icon} name={icon} size={small ? 18 : 22} color={tone === 'on' && !small ? palette.text : palette.textMuted} />)}
        </View>
        {!!tone && tone !== 'on' && !!label && <Text style={st.state}>{label}</Text>}
        {/* One light, as on the protection page: green is on, red needs you, hollow is not running. */}
        {!!tone && <View style={[st.light, tone === 'on' ? st.lightOn : tone === 'warn' ? st.lightWarn : st.lightIdle]} />}
      </View>
      <View style={{ gap: 2 }}>
        <Text style={[st.title, small && { fontSize: 15, lineHeight: 20 }, tone === 'off' && { color: palette.textSecondary }]} numberOfLines={3}>{title}</Text>
        {lines.map((l, i) => <Text key={i} style={st.detail} numberOfLines={2}>{l}</Text>)}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  // Two to a line: a block is an object you pick up, not a line in a list.
  tile: { width: '48.2%', minHeight: 164, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, justifyContent: 'space-between', gap: space.xl },
  tileSmall: { minHeight: 104, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  kinds: { flex: 1, flexDirection: 'row', gap: space.sm },
  light: { width: 8, height: 8, borderRadius: 4 },
  lightOn: { backgroundColor: palette.accent, boxShadow: `0px 0px 8px ${palette.accentGlow}` },
  lightWarn: { backgroundColor: palette.error },
  lightIdle: { borderWidth: 1.5, borderColor: palette.textMuted },
  title: { ...type.row },
  detail: { ...type.detail },
  state: { ...type.caption, fontSize: 13 },
});
