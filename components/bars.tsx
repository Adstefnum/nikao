import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { palette, radius, space, type } from '@/constants/theme';

/**
 * Ranked bars: the bar is the row itself, with the name and the count written on it. Items come sorted, largest first.
 * `format` writes the value (a time, say); `icons` puts one picture at the start of each row.
 */
export function Bars({ items, format = String, icons }: { items: (readonly [string, number])[]; format?: (n: number) => string; icons?: ReactNode[] }) {
  const max = items[0]?.[1] || 1;
  return (
    <View style={st.list}>
      {items.map(([label, n], i) => (
        <View key={`${i}${label}`} style={st.row} accessible accessibilityLabel={`${label}: ${format(n)}`}>
          <View style={[st.fill, { width: `${Math.max((n / max) * 100, 4)}%` }]} />
          {icons && <View style={st.icon}>{icons[i]}</View>}
          <Text style={[st.label, icons && { marginLeft: 0 }]} numberOfLines={1}>{label}</Text>
          <Text style={st.n}>{format(n)}</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  list: { gap: 6 },
  row: { height: 44, borderRadius: radius.md - 4, backgroundColor: palette.card, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.md - 4, backgroundColor: palette.accentGlow },
  icon: { marginLeft: space.sm },
  // Margins, not row padding: Yoga sizes the fill's % width against the padded box.
  label: { ...type.row, fontSize: 15, flex: 1, marginLeft: space.lg },
  n: { ...type.row, fontSize: 15, fontVariant: ['tabular-nums'], marginRight: space.lg },
});
