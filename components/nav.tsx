import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, space } from '@/constants/theme';
import type { IconName } from '@/components/ui';
import { HOSTED } from '@/services/hosted';

type Item = { href: string; label: string; icon: IconName };

// Phone: Brick-style text tabs on the desk, at most 4. Web: Peec-style sidebar.
/** Height of the tab row, without the bottom inset. */
export const TAB_BAR = 58;
const HOME: Item = { href: '/', label: 'Home', icon: 'shield-checkmark' };
const BLOCKS: Item = { href: '/blocks', label: 'Blocks', icon: 'albums' };
const INSIGHTS: Item = { href: '/insights', label: 'Insights', icon: 'bar-chart' };
const SETTINGS: Item = { href: '/settings', label: 'Settings', icon: 'settings' };
const PARTNER: Item = { href: '/partner', label: 'Partner', icon: 'people' };
const LOCK: Item = { href: '/lock', label: 'Lock', icon: 'lock-closed' };
const EXCEPTIONS: Item = { href: '/exceptions', label: 'Exceptions', icon: 'checkmark-done' };
// Hosted web app: no device here, so no Insights (device usage) and no Safety agent (local audit).
// Rare screens (lock, exceptions, devices, tags) live under Settings. The admin is on the web (relay /admin).
const tabsFor = (): Item[] => (HOSTED ? [HOME, BLOCKS, PARTNER, SETTINGS] : [HOME, BLOCKS, INSIGHTS, SETTINGS]);
const groupsFor = (): { title: string; items: Item[] }[] => [
  { title: '', items: HOSTED ? [HOME, BLOCKS] : [HOME, BLOCKS, INSIGHTS] },
  { title: 'Accountability', items: [PARTNER, LOCK, EXCEPTIONS] },
  { title: 'Account', items: [SETTINGS] },
];

/** A top-level place (tab, or sidebar link on wide web): no back arrow. */
export function useNavRoot() {
  const path = usePathname();
  const wide = useWide();
  return tabsFor().some((t) => t.href === path) || (wide && groupsFor().some((g) => g.items.some((i) => i.href === path)));
}

const active = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

/** Wide web window: the sidebar replaces the tab bar. */
export function useWide() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900;
}

/** True where the tab row shows (the screen's panel ends above it). */
export function useTabBar() {
  const path = usePathname();
  return !useWide() && tabsFor().some((t) => t.href === path);
}

export function Sidebar() {
  const path = usePathname();
  return (
    <View style={st.side}>
      <View style={st.brandRow}>
        <View style={st.logo}><Ionicons name="shield-checkmark" size={16} color={palette.onAccent} /></View>
        <Text style={st.brand}>Nikao</Text>
      </View>
      {groupsFor().map((g) => (
        <View key={g.title || 'main'} style={{ gap: 2 }}>
          {!!g.title && <Text style={st.group}>{g.title}</Text>}
          {g.items.map((i) => {
            const on = active(path, i.href);
            return (
              <Pressable key={i.label} onPress={() => router.navigate(i.href as any)} accessibilityRole="link" accessibilityState={{ selected: on }}
                style={({ hovered }: any) => [st.link, on ? st.linkOn : hovered && st.linkHover]}>
                <Ionicons name={(on ? i.icon : `${i.icon}-outline`) as IconName} size={18} color={on ? palette.text : palette.textSecondary} />
                <Text style={[st.linkText, on && { color: palette.text }]}>{i.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={st.foot}>Easy to block. Hard to unblock.</Text>
    </View>
  );
}

export function TabBar() {
  const path = usePathname();
  const { bottom } = useSafeAreaInsets();
  const shown = useTabBar();
  if (!shown) return null;
  // Words on the desk under the panel; a small green light marks where you are.
  return (
    <View style={[st.bar, { height: TAB_BAR + Math.max(bottom, space.sm), paddingBottom: Math.max(bottom, space.sm) }]}>
      {tabsFor().map((t) => {
        const on = active(path, t.href);
        return (
          <Pressable key={t.href} onPress={() => router.navigate(t.href as any)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
            style={({ pressed }) => [st.tab, pressed && { opacity: 0.7 }]}>
            <Text style={[st.tabText, on && { color: palette.text }]}>{t.label}</Text>
            <View style={[st.tabLight, on && st.tabLightOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  side: { width: 248, paddingHorizontal: space.md, paddingVertical: space.lg, gap: space.xl, backgroundColor: palette.base },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm },
  logo: { width: 26, height: 26, borderRadius: 8, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: fonts.medium, fontSize: 18, letterSpacing: -0.4, color: palette.text },
  group: { fontFamily: fonts.medium, fontSize: 13, color: palette.textMuted, paddingHorizontal: space.sm, marginBottom: space.xs },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm, paddingVertical: 9, borderRadius: 12 },
  linkOn: { backgroundColor: palette.card },
  linkHover: { backgroundColor: palette.bg },
  linkText: { fontFamily: fonts.medium, fontSize: 15, color: palette.textSecondary },
  foot: { marginTop: 'auto', fontFamily: fonts.regular, fontSize: 13, color: palette.textMuted, paddingHorizontal: space.sm },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: space.md },
  tab: { minWidth: 72, height: 48, alignItems: 'center', justifyContent: 'center', gap: 7 },
  tabText: { fontFamily: fonts.medium, fontSize: 15, letterSpacing: -0.1, color: palette.textMuted },
  tabLight: { width: 5, height: 5, borderRadius: 1.5, backgroundColor: 'transparent' },
  tabLightOn: { backgroundColor: palette.accent, boxShadow: `0px 0px 8px ${palette.accentGlow}` },
});
