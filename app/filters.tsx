import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { palette, space, type } from '@/constants/theme';
import { Tile, grid } from '@/components/tile';
import { Banner, Body, Button, Card, Choice, Header, ListEditor, Screen, Section, Toggle, type IconName } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { router } from 'expo-router';
import { BulkImport } from '@/components/bulkimport';
import { CATEGORIES, CORE, LIST_PRESETS, UPSTREAMS, installWindow } from '@/shared/engine.js';
import { apply, type Policy } from '@/services/policy';

/**
 * Tech Lockdown's content policy: categories, SafeSearch, YouTube, DNS, lists, allow list.
 * Users only see what is always on and the install window: Nikao chooses what to
 * block. The category switches, lists and allow list are for the admin.
 */
export default function Filters() {
  const { policy, commit, modal, busy, error } = usePolicy();
  const admin = useIsAdmin();
  const [p, setP] = useState<Policy | null>(null);
  const [importing, setImporting] = useState(false);
  useEffect(() => {
    if (policy) setP(policy);
  }, [policy]);
  if (!p) return null;

  const up = (patch: Partial<Policy>) => setP({ ...p, ...patch });
  const save = async () => {
    const r = await commit(p);
    // New list subscriptions: fetch them now rather than on the daily refresh.
    if (r?.status === 'applied' && Platform.OS === 'android') apply(r.policy, true);
  };
  const open = (policy?.installsOpenUntil ?? 0) > Date.now();
  // The filters that the person chose (onboarding goals, or the admin's switches); the core ones are listed apart.
  const chosen = Object.entries(CATEGORIES as Record<string, { name: string }>).filter(([k]) => !CORE.categories.includes(k) && (p.categories as Record<string, boolean>)[k]).map(([, c]) => c.name);
  const custom = p.lists.filter((u) => !LIST_PRESETS.some((l: any) => l.url === u));

  return (
    <Screen header={<Header title="Content filters" />} footer={admin ? <Button label="Save" icon="checkmark" loading={busy} onPress={save} /> : undefined}>
      <Banner kind="error">{error}</Banner>
      {/* Admin only (Settings → Admin): what always holds, then the switches. Users see the same tiles on Blocks. */}
      <View style={st.hero}>
        <Text style={st.caption}>Always on</Text>
        <Text style={st.count}>{CORE_TILES.length + chosen.length}<Text style={{ color: palette.textMuted }}> filters</Text></Text>
      </View>
      <View style={grid}>
        {CORE_TILES.map(([icon, title, detail]) => <Tile key={title} small icons={[icon]} tone="on" title={title} lines={[detail]} />)}
        {chosen.map((name) => <Tile key={name} small icons={['funnel-outline']} tone="on" title={name} lines={['You chose this']} />)}
      </View>

      {admin && (<>

      <Section>More categories</Section>
      <Card>
        {Object.entries(CATEGORIES).filter(([k]) => !CORE.categories.includes(k)).map(([k, c]: [string, any], i, all) => (
          <Toggle key={k} title={c.name} detail={c.description} value={!!p.categories[k]} onChange={(v) => up({ categories: { ...p.categories, [k]: v } })} last={i === all.length - 1} />
        ))}
      </Card>

      <Section>Browser</Section>
      <Card>
        <Toggle title="Block DevTools" detail="Turns off Inspect in Chrome, Edge and Brave on the computer, so nobody can dig a video link out of a page. Leave off if you build websites." value={!!p.blockDevTools} onChange={(v) => up({ blockDevTools: v })} last />
      </Card>

      <Section>DNS filter</Section>
      <Body muted>Every device's DNS goes through Nikao first (your blocks), then to this resolver over encrypted DNS. Family resolvers block millions of adult sites on top.</Body>
      {Object.entries(UPSTREAMS).map(([k, u]: [string, any]) => (
        <Choice key={k} title={u.name} detail={u.doh} selected={p.upstream === k} onPress={() => up({ upstream: k })} />
      ))}

      <Section>Block list subscriptions</Section>
      <Body muted>Big community lists, fetched by each device and refreshed daily. Nothing to add by hand.</Body>
      <Card>
        {LIST_PRESETS.map((l: any, i: number) => (
          <Toggle
            key={l.url}
            title={l.name}
            value={p.lists.includes(l.url)}
            onChange={(v) => up({ lists: v ? [...p.lists, l.url] : p.lists.filter((x) => x !== l.url) })}
            last={i === LIST_PRESETS.length - 1}
          />
        ))}
      </Card>
      <ListEditor items={custom} onChange={(c) => up({ lists: [...p.lists.filter((u) => !custom.includes(u)), ...c] })} placeholder="https://…/hosts.txt" emptyText="No custom list URLs." />

      <Body muted>Want the whole store locked, or locked only at home? Make a block with the store app, then set its place and who can unlock it.</Body>

      <Section>Always allowed</Section>
      <Body muted>Overrides every filter and block on this account (admin only; users ask through Exceptions).</Body>
      <ListEditor items={p.allow} onChange={(allow) => up({ allow })} placeholder="docs.google.com" emptyText="Nothing allowed." />
      <Button label="Bulk import into allowed" kind="ghost" icon="cloud-download-outline" onPress={() => setImporting(true)} />
      {importing && <BulkImport onClose={() => setImporting(false)} onImport={({ sites }) => (up({ allow: [...new Set([...p.allow, ...sites])] }), setImporting(false))} />}
      </>)}
      {modal}
    </Screen>
  );
}

const CORE_TILES: [IconName, string, string][] = [
  ['eye-off-outline', 'Adult content', 'Sites, words, searches'],
  ['git-network-outline', 'VPNs and proxies', 'Ways around a filter'],
  ['search-outline', 'SafeSearch', 'Locked on'],
  ['logo-youtube', 'YouTube Restricted', 'Strict, locked on'],
  ['download-outline', 'Install guard', 'No bypass apps'],
  ['globe-outline', 'Unreadable browsers', 'Blocked'],
];

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'] },
});
