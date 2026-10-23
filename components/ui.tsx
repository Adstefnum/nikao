import { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, radius, space } from '@/constants/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Scrollable content with an optional footer pinned above the home indicator. */
export function Screen({ children, footer, header }: { children: ReactNode; footer?: ReactNode; header?: ReactNode }) {
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      {header}
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && <View style={s.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

export const Eyebrow = ({ children, color = palette.gold }: { children: ReactNode; color?: string }) => (
  <Text style={[s.eyebrow, { color }]}>{children}</Text>
);
export const Title = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <Text style={[s.title, center && { textAlign: 'center' }]}>{children}</Text>
);
export const Subtitle = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <Text style={[s.subtitle, center && { textAlign: 'center' }]}>{children}</Text>
);
export const Body = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <Text style={[s.body, muted && { color: palette.textSecondary }]}>{children}</Text>
);

export function Banner({ kind, icon, children }: { kind: 'error' | 'success' | 'info'; icon?: IconName; children: ReactNode }) {
  if (!children) return null;
  const c = { error: [palette.error, palette.errorSoft], success: [palette.success, palette.successSoft], info: [palette.gold, palette.goldSoft] }[kind];
  const fallback: IconName = kind === 'error' ? 'alert-circle' : kind === 'success' ? 'checkmark-circle' : 'information-circle';
  return (
    <View style={[s.banner, { backgroundColor: c[1] }]} accessibilityRole="alert">
      <Ionicons name={icon ?? fallback} size={20} color={c[0]} />
      <Text style={[s.bannerText, { color: c[0] }]}>{children}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
}) {
  const fg = kind === 'primary' ? palette.onGold : kind === 'ghost' ? palette.textSecondary : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' && s.primary,
        kind === 'secondary' && s.secondary,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 },
        disabled && (kind === 'primary' ? s.primaryDisabled : { opacity: 0.4 }),
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={disabled && kind === 'primary' ? palette.textMuted : fg} />}
          <Text style={[s.buttonText, { color: disabled && kind === 'primary' ? palette.textMuted : fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        selectionColor={palette.gold}
        style={[s.input, focused && { borderColor: palette.gold }, !!error && { borderColor: palette.error }]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
      {!!error && <Text style={[s.label, { color: palette.error }]}>{error}</Text>}
    </View>
  );
}

/** Selectable card (radio/checkbox). */
export function Choice({
  selected,
  onPress,
  title,
  detail,
  multi,
  style,
}: {
  selected: boolean;
  onPress: () => void;
  title: string;
  detail?: string;
  multi?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: selected } : { selected }}
      style={({ pressed }) => [s.choice, selected && s.choiceOn, pressed && { opacity: 0.85 }, style]}
    >
      <View style={{ flex: 1, gap: space.xs }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <View style={[s.tick, multi && { borderRadius: 7 }, selected && s.tickOn]}>
        {selected && <Ionicons name="checkmark" size={16} color={palette.onGold} />}
      </View>
    </Pressable>
  );
}

/** Tappable list row with leading icon and trailing chevron. */
export function Row({ icon, title, detail, onPress, last }: { icon: IconName; title: string; detail?: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, !last && s.rowDivider, pressed && { backgroundColor: palette.cardRaised }]}
    >
      <View style={s.rowIcon}>
        <Ionicons name={icon} size={20} color={palette.gold} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View style={[s.card, style]}>{children}</View>
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg, flexGrow: 1 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg, gap: space.md },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, color: palette.text },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: palette.textSecondary },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: palette.text },
  label: { fontFamily: fonts.medium, fontSize: 13, color: palette.textSecondary },
  banner: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', padding: space.lg, borderRadius: radius.md },
  bannerText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  button: {
    height: 56,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primary: { backgroundColor: palette.gold },
  primaryDisabled: { backgroundColor: palette.cardRaised },
  secondary: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  buttonText: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.2 },
  input: {
    height: 56,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: palette.text,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  choiceOn: { borderColor: palette.gold, backgroundColor: palette.goldSoft },
  choiceTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: palette.text, letterSpacing: -0.2 },
  choiceDetail: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: palette.textSecondary },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: palette.gold, borderColor: palette.gold },
  card: { backgroundColor: palette.card, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  rowIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: palette.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
