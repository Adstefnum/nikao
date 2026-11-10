import { memo, useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock, { InstalledApp } from '@/modules/nikao-lock';
import { Button } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { ANDROID_BROWSERS, CATEGORIES } from '@/shared/engine.js';

/** package/app id (lowercase) → built-in category name, e.g. "VPNs, proxies and private DNS". */
const KNOWN = new Map<string, string>(
  Object.values(CATEGORIES).flatMap((c: any) => c.apps.map((a: string) => [a.toLowerCase(), c.name] as [string, string])),
);

async function installedApps(): Promise<InstalledApp[]> {
  if (Platform.OS === 'android') return NikaoLock.listApps();
  // Desktop dashboard: the daemon lists /Applications (or Start menu apps).
  const res = await fetch('/local/apps', { method: 'POST' }).catch(() => null);
  return res?.ok ? res.json() : [];
}

const FILTERS = ['All', 'Flagged', 'Browsers', 'Selected'] as const;

/**
 * Installed apps, identified: system/user, Android's own category, browser
 * (and whether Nikao can read its address bar), and flagged when a built-in
 * list knows it (VPNs, dating, social…).
 */
export function AppPicker({ selected, onDone, onClose }: { selected: string[]; onDone: (apps: string[]) => void; onClose: () => void }) {
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [sel, setSel] = useState(new Set(selected));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');

  useEffect(() => {
    installedApps().then(setApps);
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (apps ?? []).filter((a) => {
      if (t && !a.label.toLowerCase().includes(t) && !a.id.toLowerCase().includes(t)) return false;
      if (filter === 'Flagged') return KNOWN.has(a.id.toLowerCase());
      if (filter === 'Browsers') return a.browser;
      if (filter === 'Selected') return sel.has(a.id);
      return true;
    });
  }, [apps, q, filter, sel]);

  const toggle = (id: string) => {
    const next = new Set(sel);
    next.has(id) ? next.delete(id) : next.add(id);
    setSel(next);
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={st.screen}>
        <View style={st.top}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={palette.text} />
          </Pressable>
          <Text style={st.title}>Choose apps</Text>
          <Text style={st.count}>{sel.size}</Text>
        </View>
        <TextInput value={q} onChangeText={setQ} placeholder="Search apps" placeholderTextColor={palette.textMuted} style={st.search} autoCorrect={false} />
        <View style={st.filters}>
          {FILTERS.map((f) => (
            <Pressable key={f} onPress={() => setFilter(f)} style={[st.filter, filter === f && st.filterOn]}>
              <Text style={[st.filterText, filter === f && { color: palette.onAccent }]}>{f}</Text>
            </Pressable>
          ))}
        </View>
        <FlatList
          data={shown}
          keyExtractor={(a) => a.id}
          initialNumToRender={20}
          windowSize={7}
          ListEmptyComponent={<Text style={st.empty}>{apps ? 'No apps here.' : 'Reading installed apps…'}</Text>}
          renderItem={({ item }) => <AppRow app={item} on={sel.has(item.id)} onPress={() => toggle(item.id)} />}
        />
        <View style={st.footer}>
          <Button label={`Block ${sel.size} app${sel.size === 1 ? '' : 's'}`} onPress={() => onDone([...sel])} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const AppRow = memo(function AppRow({ app, on, onPress }: { app: InstalledApp; on: boolean; onPress: () => void }) {
  const icon = useMemo(() => (Platform.OS === 'android' ? NikaoLock.appIcon(app.id) : null), [app.id]);
  const flag = KNOWN.get(app.id.toLowerCase());
  const tags = [
    flag,
    app.browser && (app.id in ANDROID_BROWSERS || Platform.OS !== 'android' ? 'Browser' : 'Browser Nikao can’t read'),
    app.category,
    app.system && 'System',
  ].filter(Boolean);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, pressed && { backgroundColor: palette.card }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      {icon ? <Image source={{ uri: icon }} style={st.icon} /> : <View style={[st.icon, st.iconBlank]}><Ionicons name="apps" size={18} color={palette.textMuted} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={st.label} numberOfLines={1}>{app.label}</Text>
        <Text style={[st.meta, flag && { color: palette.error }]} numberOfLines={1}>{tags.join(' · ') || app.id}</Text>
      </View>
      <View style={[st.tick, on && st.tickOn]}>{on && <Ionicons name="checkmark" size={16} color={palette.onAccent} />}</View>
    </Pressable>
  );
});

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 20, color: palette.text },
  count: { fontFamily: fonts.semibold, fontSize: 16, color: palette.accent },
  search: { marginHorizontal: space.lg, height: 48, borderRadius: radius.md, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, paddingHorizontal: space.lg, color: palette.text, fontFamily: fonts.regular, fontSize: 16 },
  filters: { flexDirection: 'row', gap: space.sm, padding: space.lg },
  filter: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  filterOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  filterText: { fontFamily: fonts.medium, fontSize: 13, color: palette.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm + 2 },
  icon: { width: 40, height: 40, borderRadius: 10 },
  iconBlank: { backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: palette.text },
  meta: { fontFamily: fonts.regular, fontSize: 12, color: palette.textSecondary, marginTop: 2 },
  tick: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  empty: { fontFamily: fonts.regular, fontSize: 15, color: palette.textSecondary, textAlign: 'center', padding: space.xxl },
  footer: { padding: space.lg },
});
