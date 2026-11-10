import { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useNavRoot, useTabBar, useWide } from '@/components/nav';
import { fonts, palette, radius, space } from '@/constants/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Pressable state; `hovered` comes from react-native-web (mouse), absent on phones. */
type Press = { pressed: boolean; hovered?: boolean };

/** Scrollable content with an optional footer pinned above the home indicator. */
export function Screen({ children, footer, header }: { children: ReactNode; footer?: ReactNode; header?: ReactNode }) {
  const tabs = useTabBar(); // room for the floating tab bar
  const col = [s.column, useWide() && s.columnWide];
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      {header && <View style={col}>{header}</View>}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={[s.content, ...col, tabs && { paddingBottom: 112 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && <View style={[s.footer, ...col, tabs && { paddingBottom: 96 }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export const Eyebrow = ({ children, color = palette.accent }: { children: ReactNode; color?: string }) => (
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
  const c = { error: [palette.error, palette.errorSoft], success: [palette.success, palette.successSoft], info: [palette.accent, palette.accentSoft] }[kind];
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
  const fg = kind === 'primary' ? palette.onAccent : kind === 'ghost' ? palette.textSecondary : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed, hovered }: Press) => [
        s.button,
        kind === 'primary' && s.primary,
        kind === 'secondary' && s.secondary,
        hovered && !disabled && (kind === 'primary' ? { backgroundColor: palette.accentBright } : { backgroundColor: palette.cardRaised }),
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
        selectionColor={palette.accent}
        style={[s.input, focused && { borderColor: palette.accent }, !!error && { borderColor: palette.error }]}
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
      style={({ pressed, hovered }: Press) => [s.choice, hovered && !selected && { borderColor: palette.borderStrong }, selected && s.choiceOn, pressed && { opacity: 0.85 }, style]}
    >
      <View style={{ flex: 1, gap: space.xs }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <View style={[s.tick, multi && { borderRadius: 7 }, selected && s.tickOn]}>
        {selected && <Ionicons name="checkmark" size={16} color={palette.onAccent} />}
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
      style={({ pressed, hovered }: Press) => [s.row, !last && s.rowDivider, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}
    >
      <View style={s.rowIcon}>
        <Ionicons name={icon} size={20} color={palette.accent} />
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

/** Top bar for inner screens: back chevron + title. */
export function Header({ title, right }: { title: string; right?: ReactNode }) {
  const root = useNavRoot();
  return (
    <View style={s.header}>
      {!root && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </Pressable>
      )}
      <Text style={[s.headerTitle, root && s.headerTitleRoot]} numberOfLines={1}>{title}</Text>
      <View style={{ minWidth: 26, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

/** Empty list: what goes here and why it is empty, instead of a blank screen. */
export function EmptyState({ icon, title, detail }: { icon: IconName; title: string; detail: string }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={24} color={palette.accent} />
      </View>
      <Text style={[s.choiceTitle, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[s.choiceDetail, { textAlign: 'center', maxWidth: 360 }]}>{detail}</Text>
    </View>
  );
}

export const Section = ({ children }: { children: ReactNode }) => <Text style={s.section}>{children}</Text>;

/** Section title with an optional link on the right ("See all"). */
export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionHead}>
      <Text style={[s.section, { marginTop: 0 }]}>{title}</Text>
      {action && (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="link" style={({ pressed, hovered }: Press) => [(pressed || hovered) && { opacity: 0.7 }]}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export type ChipTone = 'on' | 'wait' | 'off' | 'warn';
/** Small status chip: dimmed fill, bright text (dark mode). */
export function StatusChip({ tone, label }: { tone: ChipTone; label: string }) {
  const c = { on: [palette.success, palette.successSoft], wait: [palette.textSecondary, palette.cardRaised], off: [palette.textMuted, 'transparent'], warn: [palette.error, palette.errorSoft] }[tone];
  return (
    <View style={[s.status, { backgroundColor: c[1] }, tone === 'off' && { borderWidth: 1, borderColor: palette.border }]}>
      {tone === 'on' && <View style={[s.statusDot, { backgroundColor: c[0] }]} />}
      <Text style={[s.statusText, { color: c[0] }]}>{label}</Text>
    </View>
  );
}

/** Bottom sheet on phones, centred dialog on wide web. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const wide = useWide();
  return (
    <Modal transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <View style={[s.sheetWrap, wide && { justifyContent: 'center', alignItems: 'center' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <SafeAreaView edges={['bottom']} style={[s.sheet, wide && s.sheetWide]}>
          {!wide && <View style={s.grabber} />}
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={s.sheetClose}>
              <Ionicons name="close" size={20} color={palette.textSecondary} />
            </Pressable>
          </View>
          {children}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Collapsible group (Jomo-style): title + summary when closed. */
export function Disclosure({ title, summary, open: initial = false, children }: { title: string; summary?: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <View style={s.disc}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={({ pressed, hovered }: Press) => [s.discHead, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
        <Text style={[s.choiceTitle, { flex: 1 }]}>{title}</Text>
        {!open && !!summary && <Text style={s.discSummary} numberOfLines={1}>{summary}</Text>}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={palette.textMuted} />
      </Pressable>
      {open && <View style={s.discBody}>{children}</View>}
    </View>
  );
}

/** Row with a switch. Rows go inside a Card. */
export function Toggle({ title, detail, value, onChange, last, disabled }: { title: string; detail?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean; disabled?: boolean }) {
  return (
    <View style={[s.row, !last && s.rowDivider, disabled && { opacity: 0.5 }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: palette.accent, false: palette.cardRaised }}
        thumbColor={palette.text}
        {...({ activeThumbColor: palette.text } as object) /* web; RN web defaults to teal */}
        accessibilityLabel={title}
      />
    </View>
  );
}

/** Editable list of strings: add box + removable chips. */
export function ListEditor({ items, onChange, placeholder, emptyText }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; emptyText?: string }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
    if (parts.length) onChange([...new Set([...items, ...parts])]);
    setDraft('');
  };
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder={placeholder}
          placeholderTextColor={palette.textMuted}
          selectionColor={palette.accent}
          autoCapitalize="none"
          autoCorrect={false}
          style={[s.input, { flex: 1, height: 48 }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={add} style={({ pressed, hovered }: Press) => [s.addBtn, hovered && { backgroundColor: palette.accentBright }, pressed && { opacity: 0.8 }]}>
          <Ionicons name="add" size={24} color={palette.onAccent} />
        </Pressable>
      </View>
      <View style={s.chips}>
        {items.length === 0 && !!emptyText && <Text style={s.choiceDetail}>{emptyText}</Text>}
        {items.slice(0, 300).map((it) => (
          <Pressable key={it} onPress={() => onChange(items.filter((x) => x !== it))} style={({ pressed, hovered }: Press) => [s.chip, (pressed || hovered) && { borderColor: palette.borderStrong }]} accessibilityLabel={`Remove ${it}`}>
            <Text style={s.chipText} numberOfLines={1}>{it}</Text>
            <Ionicons name="close" size={14} color={palette.textSecondary} />
          </Pressable>
        ))}
        {items.length > 300 && <Text style={s.choiceDetail}>+{items.length - 300} more</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  headerTitleRoot: { textAlign: 'left', fontSize: 28, letterSpacing: -0.8 },
  headerTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.4, color: palette.text },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  sectionAction: { fontFamily: fonts.semibold, fontSize: 14, color: palette.accent },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontFamily: fonts.semibold, fontSize: 12 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: palette.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: palette.border, paddingHorizontal: space.lg, paddingBottom: space.xl, maxHeight: '90%' },
  sheetWide: { width: 480, borderRadius: radius.lg, paddingTop: space.sm },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: palette.borderStrong, marginTop: space.sm },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingTop: space.lg, paddingBottom: space.md, paddingHorizontal: space.xs },
  sheetTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5, color: palette.text },
  sheetClose: { width: 32, height: 32, borderRadius: 16, backgroundColor: palette.cardRaised, alignItems: 'center', justifyContent: 'center' },
  disc: { backgroundColor: palette.card, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, overflow: 'hidden' },
  discHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.lg },
  discSummary: { flexShrink: 1, maxWidth: '50%', fontFamily: fonts.regular, fontSize: 14, color: palette.textSecondary },
  discBody: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.lg },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: palette.textMuted, marginTop: space.sm },
  addBtn: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: palette.cardRaised, borderWidth: 1, borderColor: palette.border },
  chipText: { fontFamily: fonts.medium, fontSize: 13, color: palette.text, flexShrink: 1 },
  screen: { flex: 1, backgroundColor: palette.bg },
  // Readable column: full width on phones, centred on tablets and the desktop dashboard.
  column: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  columnWide: { maxWidth: 880 },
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
  primary: { backgroundColor: palette.accent },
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
  choiceOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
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
  tickOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  card: { backgroundColor: palette.card, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.xl },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  rowIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
