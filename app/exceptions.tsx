import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Banner, Button, Choice, Fab, Field, Header, Screen, Sheet } from '@/components/ui';
import { BarsGhost } from '@/components/bars';
import { fonts, palette, radius, space, type } from '@/constants/theme';
import { when } from '@/services/format';
import { exceptions, type ExceptionRequest } from '@/services/policy';

const STATUS: Record<ExceptionRequest['status'], { label: string; color: string }> = {
  'pending-admin': { label: 'Nikao checks it', color: palette.textSecondary },
  denied: { label: 'Not approved', color: palette.error },
  approved: { label: 'Waiting for your partner', color: palette.accent },
  'self-pending': { label: 'Applies after 24 hours', color: palette.accent },
  applied: { label: 'Allowed', color: palette.success },
};

/**
 * Nikao decides what to block. If something blocked is needed (a work site, a word
 * that hits a harmless page), ask for an exception: the accountability partner
 * decides (a WhatsApp code, or Approve in the partner view). With no partner the
 * user approves it with a typed sentence, and it applies after 24 hours.
 */
export default function Exceptions() {
  const [list, setList] = useState<{ requests: ExceptionRequest[]; hasPartner: boolean; sentence: string } | null>(null);
  const [sentence, setSentence] = useState('');
  const [loadError, setLoadError] = useState('');
  const [kind, setKind] = useState<'domain' | 'keyword'>('domain');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [asking, setAsking] = useState(false);

  const reload = useCallback(() => {
    exceptions.list().then((r) => (setList(r), setLoadError('')), (e) => setLoadError(e.message));
  }, []);
  useFocusEffect(reload);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await exceptions.create(kind, value.trim(), reason.trim(), list?.hasPartner ? undefined : sentence);
      setValue('');
      setSentence('');
      setReason('');
      setSent(true);
      setAsking(false);
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const self = !!list && !list.hasPartner;
  const allowed = list?.requests.filter((r) => r.status === 'applied').length ?? 0;

  return (
    <Screen header={<Header title="Exceptions" />} fab={!loadError && <Fab label="Ask for an exception" onPress={() => (setSent(false), setAsking(true))} />}>
      <View style={st.hero}>
        <Text style={st.caption}>Exceptions</Text>
        <Text style={st.count}>{allowed}<Text style={{ color: palette.textMuted }}> allowed</Text></Text>
      </View>
      {!!loadError && (
        <>
          <Banner kind="error">{loadError}</Banner>
          <View style={st.center}><Button label="Set up sync" kind="secondary" icon="laptop-outline" onPress={() => router.push('/devices')} /></View>
        </>
      )}
      {sent && <Banner kind="success">{self ? 'Saved. It applies after 24 hours.' : 'Sent to your partner.'}</Banner>}

      {/* Before the first request: the shape of the list. */}
      {list?.requests.length === 0 && <BarsGhost rows={3} />}
      {list?.requests.map((r) => <RequestRow key={r.id} r={r} onChange={reload} />)}

      {asking && (
        <Sheet title="Ask for an exception" onClose={() => setAsking(false)}>
          <View style={st.kinds}>
            <Choice title="A site" selected={kind === 'domain'} onPress={() => setKind('domain')} style={st.kind} />
            <Choice title="A word" selected={kind === 'keyword'} onPress={() => setKind('keyword')} style={st.kind} />
          </View>
          <Field label={kind === 'domain' ? 'Site' : 'Word'} value={value} onChangeText={setValue} placeholder={kind === 'domain' ? 'docs.example.com' : 'sussex'} autoCapitalize="none" autoCorrect={false} />
          <Field label="Why do you need it?" value={reason} onChangeText={setReason} placeholder="For my work" maxLength={300} multiline />
          {/* No partner: the person approves it with a typed sentence, and it waits 24 hours. */}
          {self && (
            <>
              <Text style={st.sentence}>{list!.sentence}</Text>
              <Field label="Type the sentence. It applies after 24 hours." value={sentence} onChangeText={(t) => setSentence(t.length - sentence.length > 2 ? sentence : t)} contextMenuHidden autoCorrect={false} multiline />
            </>
          )}
          <Banner kind="error">{error}</Banner>
          <Button label={self ? 'Approve' : 'Send to my partner'} icon="send-outline" loading={busy} disabled={!value.trim() || reason.trim().length < 3 || (self && sentence.trim().toLowerCase() !== list!.sentence.toLowerCase())} onPress={submit} />
        </Sheet>
      )}
    </Screen>
  );
}

function RequestRow({ r, onChange }: { r: ExceptionRequest; onChange: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const s = STATUS[r.status];
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      onChange();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={st.row}>
      <View style={st.rowTop}>
        <Text style={st.value} numberOfLines={1}>{r.kind === 'domain' ? r.value : `"${r.value}"`}</Text>
        <Text style={st.time}>{when(r.created)}</Text>
      </View>
      <View style={st.rowTop}>
        <View style={[st.light, { backgroundColor: s.color }]} />
        <Text style={st.detail}>{s.label}</Text>
      </View>
      {!!r.note && <Text style={st.detail}>Nikao: {r.note}</Text>}
      {r.status === 'approved' && (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          {r.codeSent && <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} style={st.input} placeholder="Code from your partner" placeholderTextColor={palette.textMuted} />}
          <View style={st.pills}>
            {r.codeSent && <Button label="Allow it" icon="checkmark" disabled={code.length !== 6} loading={busy} onPress={() => run(() => exceptions.apply(r.id, code))} />}
            <Button label={r.codeSent ? 'New code' : 'Ask my partner'} kind="secondary" icon="logo-whatsapp" loading={busy && !code} onPress={() => run(() => exceptions.ask(r.id))} />
          </View>
        </View>
      )}
      <Banner kind="error">{error}</Banner>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'] },
  center: { alignItems: 'center' },
  kinds: { flexDirection: 'row', gap: space.sm },
  kind: { flex: 1 },
  sentence: { fontFamily: fonts.serifItalic, fontSize: 17, lineHeight: 26, color: palette.text },
  row: { padding: space.lg, gap: space.xs, borderRadius: radius.lg, backgroundColor: palette.card },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  light: { width: 8, height: 8, borderRadius: 4 },
  value: { ...type.row, flex: 1 },
  time: { ...type.caption, fontSize: 12 },
  detail: { ...type.detail },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { minHeight: 48, fontFamily: fonts.regular, fontSize: 16, color: palette.text, backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: space.md },
});
