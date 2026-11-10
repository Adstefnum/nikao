import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Body, Button, Card, EmptyState, Header, ListEditor, Row, Screen, Section } from '@/components/ui';
import { useIsAdmin } from '@/components/nav';
import { fonts, palette, radius, space } from '@/constants/theme';
import { CATEGORIES, CATEGORY_LISTS } from '@/shared/engine.js';
import { when } from '@/services/format';
import { admin, type ExceptionRequest, type GlobalLists, type SelfChange } from '@/services/policy';

const GLOBAL_EDITORS: { k: keyof GlobalLists; title: string; detail: string; placeholder: string }[] = [
  { k: 'allow', title: 'Allowed sites for everyone', detail: 'False positives. Every device allows these, over every filter.', placeholder: 'example.com' },
  { k: 'allowKeywords', title: 'Allowed words for everyone', detail: 'The blocked word is dropped from every filter.', placeholder: 'sussex' },
  { k: 'block', title: 'Extra blocked sites', detail: 'Blocked on every device, on top of the built-in lists. Patterns work.', placeholder: 'example.com or *.x.com/*nsfw*' },
  { k: 'blockKeywords', title: 'Extra blocked words', detail: 'Blocked in addresses, searches and typed text everywhere.', placeholder: 'word' },
];

/**
 * Nikao's admin panel: only for accounts in ADMIN_EMAILS (the relay checks every
 * call). Exception requests, global allow and block lists, the full block lists,
 * content filters and list subscriptions, and the safety agent.
 */
export default function Admin() {
  const isAdmin = useIsAdmin();
  const [data, setData] = useState<{ requests: ExceptionRequest[]; global: GlobalLists; selfLog: SelfChange[] } | null>(null);
  const [draft, setDraft] = useState<GlobalLists | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const reload = useCallback(() => {
    admin.list().then(
      (d) => (setData(d), setDraft(d.global), setError('')),
      (e) => setError(e.message),
    );
  }, []);
  useFocusEffect(reload);

  if (!isAdmin && !data)
    return (
      <Screen header={<Header title="Admin" />}>
        <EmptyState icon="key-outline" title="Admins only" detail="Sign in with Google on an admin account to see this panel." />
        <Banner kind="error">{error}</Banner>
      </Screen>
    );

  const saveGlobal = async () => {
    if (!draft) return;
    setBusy(true);
    setSaved('');
    setError('');
    try {
      const r = await admin.setGlobal(draft);
      setDraft(r.global);
      setSaved('Saved. Devices pick it up with their next catalog download (within a few hours).');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title="Admin" />}>
      <Banner kind="error">{error}</Banner>

      <Section>Exception requests</Section>
      {data && data.requests.length === 0 && <EmptyState icon="checkmark-done-outline" title="Nothing to review" detail="New requests from users show here." />}
      {data && data.requests.length > 0 && (
        <Card>
          {data.requests.map((r, i) => (
            <Pending key={r.id} r={r} last={i === data.requests.length - 1} onDone={reload} />
          ))}
        </Card>
      )}

      <Section>Changes users approved themselves (no partner)</Section>
      {data && data.selfLog.length === 0 && <Body muted>None yet.</Body>}
      {data && data.selfLog.length > 0 && (
        <Card style={{ padding: space.lg, gap: space.sm }}>
          {data.selfLog.map((h, i) => (
            <Text key={i} style={st.detail}>{when(h.at)} · {h.name || h.email || 'A user'}: {h.reasons.join(', ')}</Text>
          ))}
        </Card>
      )}

      <Section>Global lists</Section>
      {draft &&
        GLOBAL_EDITORS.map((e) => (
          <View key={e.k} style={{ gap: space.sm }}>
            <Text style={st.title}>{e.title}</Text>
            <Body muted>{e.detail}</Body>
            <ListEditor items={draft[e.k]} onChange={(v) => setDraft({ ...draft, [e.k]: v })} placeholder={e.placeholder} emptyText="Empty." />
          </View>
        ))}
      {saved ? <Banner kind="success">{saved}</Banner> : null}
      <Button label="Save global lists" icon="checkmark" loading={busy} disabled={!draft} onPress={saveGlobal} />

      <Section>Settings for this account</Section>
      <Card>
        <Row icon="bulb-outline" title="Block suggestions" detail="What users block for themselves; block it for everyone" onPress={() => router.push('/admin-suggestions')} />
        <Row icon="funnel-outline" title="Content filters and list subscriptions" detail="Categories, DNS resolver, community lists, allowed sites" onPress={() => router.push('/filters')} />
        <Row icon="pulse-outline" title="Safety agent" detail="Audit, pentest probes, the Claude agent over MCP" onPress={() => router.push('/safety')} />
        <Row icon="lock-closed-outline" title="Lock" detail="Partner lock, date lock" onPress={() => router.push('/lock')} last />
      </Card>

      <Section>Built-in block lists</Section>
      <Body muted>What every device blocks, by category. Changes come with a relay deploy (shared/lists.js) or through the global lists above.</Body>
      <Card>
        {Object.entries(CATEGORIES).map(([k, c]: [string, any], i, all) => {
          const on = open === k;
          return (
            <View key={k} style={i < all.length - 1 && st.divider}>
              <Pressable onPress={() => setOpen(on ? null : k)} style={st.catRow} accessibilityRole="button" accessibilityState={{ expanded: on }}>
                <View style={{ flex: 1 }}>
                  <Text style={st.title}>{c.name}</Text>
                  <Text style={st.detail}>
                    {c.domains?.length ?? 0} sites · {(c.keywords?.length ?? 0) + (c.words?.length ?? 0)} words · {c.apps?.length ?? 0} apps · {(CATEGORY_LISTS as any)[k]?.length ?? 0} lists
                  </Text>
                </View>
                <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={18} color={palette.textMuted} />
              </Pressable>
              {on && (
                <View style={st.catBody}>
                  <ListText title="Sites" items={c.domains} />
                  <ListText title="Keywords" items={[...(c.keywords ?? []), ...(c.words ?? []).map((w: string) => `"${w}"`)]} />
                  <ListText title="Apps" items={c.apps} />
                  <ListText title="Community lists" items={(CATEGORY_LISTS as any)[k]} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

function ListText({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <View style={{ gap: 2 }}>
      <Text style={st.listTitle}>{title} ({items.length})</Text>
      <Text style={st.mono} selectable>{items.join(', ')}</Text>
    </View>
  );
}

function Pending({ r, last, onDone }: { r: ExceptionRequest; last: boolean; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const decide = async (approve: boolean) => {
    setBusy(true);
    setError('');
    try {
      await admin.decide(r.id, approve, note.trim());
      onDone();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };
  const who = r.user?.name || r.user?.email || 'A user';
  const old = r.status === 'pending-admin'; // before partners decided on their own
  return (
    <View style={[st.req, !last && st.divider]}>
      <Text style={st.title}>{r.kind === 'domain' ? `Site: ${r.value}` : `Word: "${r.value}"`}</Text>
      <Text style={st.detail}>{who}{r.user?.email && r.user?.name ? ` (${r.user.email})` : ''} · {when(r.created)}{r.user && !r.user.hasPartner ? ' · no partner yet' : ''}</Text>
      <Text style={st.reason}>“{r.reason}”</Text>
      <TextInput value={note} onChangeText={setNote} placeholder="Note to the user (optional)" placeholderTextColor={palette.textMuted} style={st.input} maxLength={300} />
      <View style={st.actions}>
        {old && <View style={{ flex: 1 }}><Button label="Approve" icon="checkmark" loading={busy} onPress={() => decide(true)} /></View>}
        <View style={{ flex: 1 }}><Button label="Deny" kind="secondary" icon="close" disabled={busy} onPress={() => decide(false)} /></View>
      </View>
      <Body muted>{old ? 'Approve sends the partner a WhatsApp code.' : 'Waiting for the partner. You can still deny it before it applies.'}</Body>
      <Banner kind="error">{error}</Banner>
    </View>
  );
}

const st = StyleSheet.create({
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: palette.text },
  detail: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary },
  reason: { fontFamily: fonts.regular, fontSize: 14, color: palette.text },
  req: { padding: space.lg, gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  input: { minHeight: 44, fontFamily: fonts.regular, fontSize: 15, color: palette.text, backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: space.md },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  catBody: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
  listTitle: { fontFamily: fonts.medium, fontSize: 13, color: palette.textSecondary },
  mono: { fontFamily: 'monospace', fontSize: 12, lineHeight: 18, color: palette.textMuted },
});
