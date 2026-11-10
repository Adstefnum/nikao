import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, radius, space } from '@/constants/theme';
import type { IconName } from '@/components/ui';
import { cachedIsAdmin, refreshIsAdmin } from '@/services/policy';
import { HOSTED } from '@/services/hosted';

type Item = { href: string; label: string; icon: IconName };

// ---- admin flag: Nikao's admin (ADMIN_EMAILS on the relay) also sees the admin panel,
// content filters, list subscriptions and the safety agent. The relay checks every admin call.
let adminFlag: boolean | null = null;
const adminSubs = new Set<(v: boolean) => void>();
const publishAdmin = (v: boolean) => ((adminFlag = v), adminSubs.forEach((f) => f(v)));
/** Ask the relay again (after Google sign-in, sync or unlink). */
export const recheckAdmin = () => refreshIsAdmin().then(publishAdmin, () => {});
export function useIsAdmin() {
  const [v, setV] = useState(adminFlag ?? false);
  useEffect(() => {
    adminSubs.add(setV);
    if (adminFlag === null) {
      adminFlag = false;
      cachedIsAdmin().then(publishAdmin).finally(recheckAdmin);
    } else setV(adminFlag);
    return () => void adminSubs.delete(setV);
  }, []);
  return v;
}

// Phone: Opal-style floating pill, at most 4 tabs. Web: Peec-style sidebar.
const HOME: Item = { href: '/', label: 'Home', icon: 'shield-checkmark' };
const BLOCKS: Item = { href: '/blocks', label: 'Blocks', icon: 'albums' };
const INSIGHTS: Item = { href: '/insights', label: 'Insights', icon: 'bar-chart' };
const SETTINGS: Item = { href: '/settings', label: 'Settings', icon: 'settings' };
const PARTNER: Item = { href: '/partner', label: 'Partner', icon: 'people' };
const LOCK: Item = { href: '/lock', label: 'Lock', icon: 'lock-closed' };
const EXCEPTIONS: Item = { href: '/exceptions', label: 'Exceptions', icon: 'checkmark-done' };
const ADMIN: Item = { href: '/admin', label: 'Admin', icon: 'key' };
const SAFETY: Item = { href: '/safety', label: 'Safety agent', icon: 'pulse' };
const SUGGESTIONS: Item = { href: '/admin-suggestions', label: 'Suggestions', icon: 'bulb' };
// Hosted web app: no device here, so no Insights (device usage) and no Safety agent (local audit).
// Rare screens (lock, exceptions, filters, devices, tags, admin) live under Settings.
const tabsFor = (_admin: boolean): Item[] => (HOSTED ? [HOME, BLOCKS, PARTNER, SETTINGS] : [HOME, BLOCKS, INSIGHTS, SETTINGS]);
const groupsFor = (admin: boolean): { title: string; items: Item[] }[] => [
  { title: '', items: HOSTED ? [HOME, BLOCKS] : [HOME, BLOCKS, INSIGHTS] },
  { title: 'Accountability', items: [PARTNER, LOCK, EXCEPTIONS] },
  { title: 'Account', items: [SETTINGS] },
  ...(admin ? [{ title: 'Admin', items: [ADMIN, SUGGESTIONS, ...(HOSTED ? [] : [SAFETY])] }] : []),
];

/** A top-level place (tab, or sidebar link on wide web): no back arrow. */
export function useNavRoot() {
  const path = usePathname();
  const wide = useWide();
  const admin = useIsAdmin();
  return tabsFor(admin).some((t) => t.href === path) || (wide && groupsFor(admin).some((g) => g.items.some((i) => i.href === path)));
}

const active = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

/** Wide web window: the sidebar replaces the tab bar. */
export function useWide() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 900;
}

/** True where the floating tab bar shows (screens pad their bottom for it). */
export function useTabBar() {
  const path = usePathname();
  const admin = useIsAdmin();
  return !useWide() && tabsFor(admin).some((t) => t.href === path);
}

export function Sidebar() {
  const path = usePathname();
  const admin = useIsAdmin();
  return (
    <View style={st.side}>
      <View style={st.brandRow}>
        <View style={st.logo}><Ionicons name="shield-checkmark" size={16} color={palette.onAccent} /></View>
        <Text style={st.brand}>Nikao</Text>
      </View>
      {groupsFor(admin).map((g) => (
        <View key={g.title || 'main'} style={{ gap: 2 }}>
          {!!g.title && <Text style={st.group}>{g.title}</Text>}
          {g.items.map((i) => {
            const on = active(path, i.href);
            return (
              <Pressable key={i.label} onPress={() => router.navigate(i.href as any)} accessibilityRole="link" accessibilityState={{ selected: on }}
                style={({ hovered }: any) => [st.link, on ? st.linkOn : hovered && st.linkHover]}>
                <Ionicons name={(on ? i.icon : `${i.icon}-outline`) as IconName} size={18} color={on ? palette.accent : palette.textSecondary} />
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
  const admin = useIsAdmin();
  const shown = useTabBar();
  if (!shown) return null;
  return (
    <View pointerEvents="box-none" style={[st.barWrap, { bottom: Math.max(bottom, space.md) }]}>
      <View style={st.bar}>
        {tabsFor(admin).map((t) => {
          const on = active(path, t.href);
          return (
            <Pressable key={t.href} onPress={() => router.navigate(t.href as any)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
              style={({ pressed }) => [st.tab, on && st.tabOn, pressed && { opacity: 0.8 }]}>
              <Ionicons name={(on ? t.icon : `${t.icon}-outline`) as IconName} size={22} color={on ? palette.accent : palette.textSecondary} />
              <Text style={[st.tabText, on && { color: palette.text }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  side: { width: 248, paddingHorizontal: space.md, paddingVertical: space.lg, gap: space.xl, borderRightWidth: 1, borderRightColor: palette.border, backgroundColor: palette.bg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm },
  logo: { width: 26, height: 26, borderRadius: 8, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: fonts.bold, fontSize: 17, letterSpacing: -0.4, color: palette.text },
  group: { fontFamily: fonts.medium, fontSize: 12, color: palette.textMuted, paddingHorizontal: space.sm, marginBottom: space.xs },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm, paddingVertical: 8, borderRadius: 10 },
  linkOn: { backgroundColor: palette.cardRaised },
  linkHover: { backgroundColor: palette.card },
  linkText: { fontFamily: fonts.medium, fontSize: 14, color: palette.textSecondary },
  foot: { marginTop: 'auto', fontFamily: fonts.regular, fontSize: 12, color: palette.textMuted, paddingHorizontal: space.sm },
  barWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row', gap: 4, padding: 6, borderRadius: radius.pill, backgroundColor: palette.cardRaised, borderWidth: 1, borderColor: palette.borderStrong, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  tab: { alignItems: 'center', justifyContent: 'center', gap: 2, minWidth: 76, paddingVertical: 8, paddingHorizontal: space.md, borderRadius: radius.pill },
  tabOn: { backgroundColor: palette.card },
  tabText: { fontFamily: fonts.medium, fontSize: 11, color: palette.textSecondary },
});
