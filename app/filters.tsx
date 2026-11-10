import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fonts, palette, space } from '@/constants/theme';
import { Banner, Body, Button, Card, Choice, Header, ListEditor, Screen, Section, Toggle } from '@/components/ui';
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
  const custom = p.lists.filter((u) => !LIST_PRESETS.some((l: any) => l.url === u));

  return (
    <Screen header={<Header title="Content filters" />} footer={admin ? <Button label="Save" icon="checkmark" loading={busy} onPress={save} /> : undefined}>
      <Banner kind="error">{error}</Banner>
      <Section>Always on</Section>
      <Card>
        {CORE_ROWS.map(([title, detail], i) => (
          <View key={title} style={[st.core, i < CORE_ROWS.length - 1 && st.divider]}>
            <View style={st.coreIcon}><Ionicons name="lock-closed" size={16} color={palette.accent} /></View>
            <View style={{ flex: 1 }}>
              <Text style={st.coreTitle}>{title}</Text>
              <Text style={st.coreDetail}>{detail}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Body muted>No lock, wait or partner code can turn these off.</Body>

      <Section>Installing apps</Section>
      <Body muted>
        {(policy?.installsOpenUntil ?? 0) > Date.now()
          ? `Install window open until ${new Date(policy!.installsOpenUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Updates always work.`
          : 'The store stays open, but new apps need a 15-minute install window. It opens after your lock (wait or partner). Apps in blocked categories never install. Updates always work.'}
      </Body>
      <Button label="Ask for an install window" kind="secondary" icon="download-outline" loading={busy} onPress={() => policy && commit({ ...policy, installsOpenUntil: installWindow(policy) })} />

      {!admin && (
        <>
          <Section>Something blocked that you need?</Section>
          <Body muted>Nikao keeps these lists up to date for you. If a site or word you need is blocked, ask for an exception.</Body>
          <Button label="Request an exception" kind="secondary" icon="checkmark-done-outline" onPress={() => router.push('/exceptions')} />
        </>
      )}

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

const CORE_ROWS = [
  ['Adult content', 'Built-in sites, words and search terms, plus big community lists'],
  ['VPNs, proxies and private DNS', 'The usual ways around a filter'],
  ['SafeSearch', 'Google, Bing, DuckDuckGo, Brave, Yandex, Pixabay; the setting to turn it off or blur is blocked'],
  ['YouTube Restricted Mode, strict', 'In the YouTube app and every browser; the switch is locked'],
  ['Install guard', 'No VPN, proxy, browser or blocked-category apps; no apps from files'],
  ['Browsers Nikao cannot read', 'Closed on the computer, blocked on the phone'],
] as const;

const st = StyleSheet.create({
  core: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  coreIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  coreTitle: { fontFamily: fonts.medium, fontSize: 15, color: palette.text },
  coreDetail: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary, marginTop: 2 },
});
