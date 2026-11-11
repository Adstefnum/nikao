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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { TAB_BAR, useNavRoot, useTabBar, useWide } from '@/components/nav';
import { fonts, palette, radius, space, type } from '@/constants/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Pressable state; `hovered` comes from react-native-web (mouse), absent on phones. */
type Press = { pressed: boolean; hovered?: boolean };

/** Raised matte surface: a hairline of light on the top edge, a soft shadow under it. */
export const raised: ViewStyle = {
  backgroundColor: palette.card,
  borderTopWidth: 1,
  borderTopColor: palette.border,
  boxShadow: '0px 10px 24px rgba(0, 0, 0, 0.22)',
};

/**
 * Scrollable content with an optional footer pinned above the home indicator.
 * On a tab screen the panel ends in round corners and the tab labels sit on the desk under it.
 */
export function Screen({ children, footer, header, hero, fab }: { children?: ReactNode; footer?: ReactNode; header?: ReactNode; hero?: boolean; fab?: ReactNode }) {
  const tabs = useTabBar();
  const { bottom } = useSafeAreaInsets();
  const col = [s.column, useWide() && s.columnWide];
  return (
    <SafeAreaView style={[s.screen, tabs && { marginBottom: TAB_BAR + Math.max(bottom, space.sm), ...s.panel }]} edges={tabs ? ['top'] : ['top', 'bottom']}>
      {header && <View style={col}>{header}</View>}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={[s.content, ...col, (hero || (tabs && !header)) && { paddingTop: space.xl }, !!fab && { paddingBottom: 112 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && <View style={[s.footer, ...col]}>{footer}</View>}
      </KeyboardAvoidingView>
      {fab}
    </SafeAreaView>
  );
}

/** The screen's one main action: a round green button at the bottom right. Pass it to Screen's `fab`. */
export function Fab({ icon = 'add', label, onPress, onLongPress, loading, children }: { icon?: IconName; label: string; onPress: () => void; onLongPress?: () => void; loading?: boolean; children?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: loading }} disabled={loading} onPress={onPress} onLongPress={onLongPress} delayLongPress={600}
      style={({ pressed, hovered }: Press) => [s.fab, !!children && s.fabBig, hovered && { backgroundColor: palette.accentBright }, pressed && { transform: [{ scale: 0.94 }] }]}>
      {loading ? <ActivityIndicator color={palette.onAccent} /> : children ?? <Ionicons name={icon} size={28} color={palette.onAccent} />}
    </Pressable>
  );
}

/** A short line over a title. Sentence case, quiet: the title carries the weight. */
export const Eyebrow = ({ children, color = palette.textMuted }: { children: ReactNode; color?: string }) => (
  <Text style={[s.eyebrow, { color }]}>{children}</Text>
);
export const Title = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <Text style={[s.title, center && { textAlign: 'center' }]}>{children}</Text>
);
export const Subtitle = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <Text style={[s.subtitle, center && { textAlign: 'center' }]}>{children}</Text>
);
export const Body = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <Text style={[s.body, muted && s.bodyMuted]}>{children}</Text>
);

export function Banner({ kind, icon, children }: { kind: 'error' | 'success' | 'info'; icon?: IconName; children: ReactNode }) {
  if (!children) return null;
  const c = { error: palette.error, success: palette.success, info: palette.textSecondary }[kind];
  const fallback: IconName = kind === 'error' ? 'alert-circle' : kind === 'success' ? 'checkmark-circle' : 'information-circle';
  return (
    <View style={[s.banner, kind === 'error' && { backgroundColor: palette.errorSoft }]} accessibilityRole="alert">
      <Ionicons name={icon ?? fallback} size={20} color={c} style={{ marginTop: 1 }} />
      <Text style={[s.bannerText, kind === 'error' && { color: palette.text }]}>{children}</Text>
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
        hovered && !disabled && (kind === 'primary' ? { backgroundColor: palette.accentBright } : { backgroundColor: palette.card }),
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.88 },
        disabled && (kind === 'primary' ? s.primaryDisabled : { opacity: 0.4 }),
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={disabled && kind === 'primary' ? palette.textMuted : fg} />}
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
        cursorColor={palette.accent}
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
      style={({ pressed, hovered }: Press) => [s.choice, selected && s.choiceOn, pressed && { opacity: 0.85 }, style]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <View style={[s.tick, multi && { borderRadius: 8 }, selected && s.tickOn]}>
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
      style={({ pressed, hovered }: Press) => [s.row, (pressed || hovered) && { opacity: 0.6 }]}
    >
      <Ionicons name={icon} size={22} color={palette.textSecondary} style={s.rowIcon} />
      <View style={[s.rowBody, !last && s.rowDivider]}>
        <View style={{ flex: 1 }}>
          <Text style={s.choiceTitle}>{title}</Text>
          {detail && <Text style={s.choiceDetail}>{detail}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
      </View>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View style={[s.card, style]}>{children}</View>
);

/**
 * No page titles: the tab label names a tab screen, and the content names an inner one.
 * Inner screens keep a round back button (and `right`); `title` is the label for screen readers.
 */
export function Header({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const root = useNavRoot();
  if (root && !right) return null;
  return (
    <View style={s.header} accessibilityLabel={title}>
      {!root && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
          style={({ pressed, hovered }: Press) => [s.back, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
          <Ionicons name="chevron-back" size={22} color={palette.text} />
        </Pressable>
      )}
      <View style={s.headerRight}>{right}</View>
    </View>
  );
}

/** Empty list: what goes here and why it is empty, instead of a blank screen. */
export function EmptyState({ icon, title, detail }: { icon: IconName; title: string; detail: string }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={30} color={palette.textMuted} style={{ marginBottom: space.sm }} />
      <Text style={[type.heading, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[s.choiceDetail, { textAlign: 'center', maxWidth: 320 }]}>{detail}</Text>
    </View>
  );
}

export const Section = ({ children }: { children: ReactNode }) => <Text style={s.section}>{children}</Text>;

/** Section title with an optional link on the right ("See all"). */
export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionHead}>
      <Text style={[s.section, { marginTop: 0, flex: 1 }]}>{title}</Text>
      {action && (
        <Pressable onPress={onAction} hitSlop={14} accessibilityRole="link" style={({ pressed, hovered }: Press) => [(pressed || hovered) && { opacity: 0.7 }]}>
          <Text style={s.sectionAction}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export type ChipTone = 'on' | 'wait' | 'off' | 'warn';
/** Status: a small light and a word. Lit green only while a block is running. */
export function StatusChip({ tone, label }: { tone: ChipTone; label: string }) {
  const c = { on: palette.accent, wait: palette.textSecondary, off: palette.textMuted, warn: palette.error }[tone];
  return (
    <View style={s.status}>
      <View style={[s.statusDot, tone === 'on' ? { backgroundColor: c, boxShadow: `0px 0px 8px ${palette.accentGlow}` } : tone === 'warn' ? { backgroundColor: c } : { borderWidth: 1.5, borderColor: c }]} />
      <Text style={[s.statusText, { color: tone === 'on' ? palette.text : c }]}>{label}</Text>
    </View>
  );
}

/** Bottom sheet on phones, centred dialog on wide web. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const wide = useWide();
  return (
    <Modal transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[s.sheetWrap, wide && { justifyContent: 'center', alignItems: 'center' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <SafeAreaView edges={['bottom']} style={[s.sheet, wide && s.sheetWide]}>
          {!wide && <View style={s.grabber} />}
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={s.sheetClose}>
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
        style={({ pressed, hovered }: Press) => [s.discHead, (pressed || hovered) && { opacity: 0.6 }]}>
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
    <View style={[s.toggle, !last && s.rowDivider, disabled && { opacity: 0.5 }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail && <Text style={s.choiceDetail}>{detail}</Text>}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: palette.accentDeep, false: palette.cardRaised }}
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
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder={placeholder}
          placeholderTextColor={palette.textMuted}
          selectionColor={palette.accent}
          cursorColor={palette.accent}
          autoCapitalize="none"
          autoCorrect={false}
          style={[s.input, { flex: 1, height: 52 }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={add} style={({ pressed, hovered }: Press) => [s.addBtn, hovered && { backgroundColor: palette.cardRaised }, pressed && { opacity: 0.8 }]}>
          <Ionicons name="add" size={24} color={palette.accent} />
        </Pressable>
      </View>
      <View style={s.chips}>
        {items.length === 0 && !!emptyText && <Text style={s.choiceDetail}>{emptyText}</Text>}
        {items.slice(0, 300).map((it) => (
          <Pressable key={it} onPress={() => onChange(items.filter((x) => x !== it))} style={({ pressed, hovered }: Press) => [s.chip, (pressed || hovered) && { backgroundColor: palette.cardRaised }]} accessibilityLabel={`Remove ${it}`}>
            <Text style={s.chipText} numberOfLines={1}>{it}</Text>
            <Ionicons name="close" size={14} color={palette.textMuted} />
          </Pressable>
        ))}
        {items.length > 300 && <Text style={s.choiceDetail}>+{items.length - 300} more</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  panel: { borderBottomLeftRadius: radius.panel, borderBottomRightRadius: radius.panel, overflow: 'hidden' },
  // Readable column: full width on phones, centred on tablets and the desktop dashboard.
  column: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  columnWide: { maxWidth: 880 },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxxl, gap: space.lg, flexGrow: 1 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.lg, gap: space.md, alignItems: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' },
  headerRight: { flex: 1, alignItems: 'flex-end' },

  eyebrow: { ...type.caption },
  title: { ...type.title },
  subtitle: { ...type.body, color: palette.textSecondary },
  body: { ...type.body, fontSize: 15, lineHeight: 22 },
  bodyMuted: { color: palette.textSecondary, paddingHorizontal: space.xs },
  label: { ...type.caption, paddingLeft: space.xs },

  section: { ...type.caption, marginTop: space.md, paddingLeft: space.xs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginTop: space.md },
  sectionAction: { fontFamily: fonts.medium, fontSize: 14, color: palette.text },

  banner: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', padding: space.lg, borderRadius: radius.md, backgroundColor: palette.well, borderWidth: 1, borderColor: palette.border },
  bannerText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: palette.textSecondary },

  // Compact: a button is as wide as its label, never a full-width bar.
  button: { height: 48, minWidth: 132, alignSelf: 'center', borderRadius: radius.pill, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  primary: { backgroundColor: palette.accent },
  primaryDisabled: { backgroundColor: palette.card },
  secondary: { backgroundColor: palette.well, borderWidth: 1, borderColor: palette.border },
  buttonText: { fontFamily: fonts.medium, fontSize: 16, letterSpacing: -0.2 },

  input: { height: 58, fontFamily: fonts.regular, fontSize: 17, color: palette.text, backgroundColor: palette.well, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, paddingHorizontal: space.lg },
  addBtn: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', paddingLeft: space.md, paddingRight: 10, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: palette.card },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: palette.text, flexShrink: 1 },

  // Groups are not boxes: rows sit on the panel, divided by hairlines.
  card: {},
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, paddingHorizontal: space.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.borderStrong },
  choiceOn: {},
  choiceTitle: { ...type.row },
  choiceDetail: { ...type.detail },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: palette.accent, borderColor: palette.accent },

  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.xs },
  rowIcon: { width: 22, marginRight: space.lg },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 18, paddingRight: space.xs },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.borderStrong },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xs, paddingVertical: space.lg },

  disc: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.borderStrong },
  discHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xs, paddingVertical: 20 },
  discSummary: { flexShrink: 1, maxWidth: '50%', ...type.detail },
  discBody: { gap: space.md, paddingHorizontal: space.xs, paddingBottom: space.xl },

  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontFamily: fonts.medium, fontSize: 14 },

  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.62)' },
  sheet: { backgroundColor: palette.bg, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, borderTopWidth: 1, borderTopColor: palette.border, paddingHorizontal: space.lg, paddingBottom: space.xl, maxHeight: '90%' },
  sheetWide: { width: 480, borderRadius: radius.lg, paddingTop: space.sm },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: palette.borderStrong, marginTop: space.md },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingTop: space.lg, paddingBottom: space.md, paddingHorizontal: space.sm },
  sheetTitle: { flex: 1, ...type.heading, fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  sheetClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' },

  fabBig: { width: 72, height: 72, borderRadius: 36 },
  fab: { position: 'absolute', right: space.xl, bottom: space.xl, width: 60, height: 60, borderRadius: 30, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 12px 28px rgba(0, 0, 0, 0.45)' },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
});

/** A small pill for one choice of a few (a time, a radius). `on` marks the chosen one. Wrap chips in a View with the `chips` style. */
export const Chip = ({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={({ pressed }) => [chip.chip, on && chip.on, pressed && { opacity: 0.8 }]}>
    <Text style={[chip.text, on && { color: palette.onAccent }]}>{label}</Text>
  </Pressable>
);
export const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;
const chip = StyleSheet.create({
  chip: { paddingHorizontal: space.lg, paddingVertical: space.sm + 2, borderRadius: radius.pill, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  on: { backgroundColor: palette.accent, borderColor: palette.accent },
  text: { fontFamily: fonts.semibold, fontSize: 14, color: palette.text },
});
