import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Banner, Body, Button, Card, Choice, EmptyState, Field, Header, Screen, Section } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { when } from '@/services/format';
import { exceptions, type ExceptionRequest } from '@/services/policy';

const STATUS: Record<ExceptionRequest['status'], { label: string; color: string }> = {
  'pending-admin': { label: 'Nikao is checking it', color: palette.textSecondary },
  denied: { label: 'Not approved', color: palette.error },
  approved: { label: 'Waiting for your partner', color: palette.accent },
  'self-pending': { label: 'You approved it: it applies after 24 hours', color: palette.accent },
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
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title="Exceptions" />}>
      <Body muted>Nikao chooses what to block, so you do not have to. If something blocked is a site or a word you really need, ask here. Your accountability partner decides: they get a code on WhatsApp and see the request in their Nikao app.</Body>
      {!!loadError && (
        <>
          <Banner kind="error">{loadError}</Banner>
          <Button label="Set up sync" kind="secondary" icon="laptop-outline" onPress={() => router.push('/devices')} />
        </>
      )}
      {list && !list.hasPartner && (
        <Banner kind="info" icon="people-outline">You have no partner, so you approve this yourself. It applies after 24 hours, one change at a time, and Nikao keeps a record.</Banner>
      )}

      <Section>Request an exception</Section>
      <View style={st.kinds}>
        <Choice title="A site" selected={kind === 'domain'} onPress={() => setKind('domain')} style={st.kind} />
        <Choice title="A word" selected={kind === 'keyword'} onPress={() => setKind('keyword')} style={st.kind} />
      </View>
      <Field
        label={kind === 'domain' ? 'Site' : 'Word'}
        value={value}
        onChangeText={setValue}
        placeholder={kind === 'domain' ? 'docs.example.com' : 'sussex'}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Field label="Why do you need it?" value={reason} onChangeText={setReason} placeholder="For my work, my school, …" maxLength={300} multiline />
      {list && !list.hasPartner && (
        <Field label={`Type: ${list.sentence}`} value={sentence} onChangeText={(t) => setSentence(t.length - sentence.length > 2 ? sentence : t)} contextMenuHidden autoCorrect={false} multiline />
      )}
      <Banner kind="error">{error}</Banner>
      {sent && <Banner kind="success">{list?.hasPartner ? 'Sent to your partner.' : 'Saved. It applies after 24 hours.'}</Banner>}
      <Button label="Send request" icon="send-outline" loading={busy} disabled={!value.trim() || reason.trim().length < 3 || !!loadError || (!!list && !list.hasPartner && sentence.trim().toLowerCase() !== list.sentence.toLowerCase())} onPress={submit} />

      <Section>Your requests</Section>
      {list && list.requests.length === 0 && <EmptyState icon="checkmark-done-outline" title="No requests yet" detail="Requests you send show here, with what your partner decided." />}
      {list && list.requests.length > 0 && (
        <Card>
          {list.requests.map((r, i) => (
            <RequestRow key={r.id} r={r} last={i === list.requests.length - 1} onChange={reload} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function RequestRow({ r, last, onChange }: { r: ExceptionRequest; last: boolean; onChange: () => void }) {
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
    <View style={[st.row, !last && st.divider]}>
      <Text style={st.value}>{r.kind === 'domain' ? r.value : `"${r.value}"`}</Text>
      <Text style={st.detail}>{r.reason}</Text>
      <Text style={[st.status, { color: s.color }]}>{s.label} · {when(r.created)}</Text>
      {!!r.note && <Text style={st.detail}>Nikao: {r.note}</Text>}
      {r.status === 'approved' && (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <Body muted>{r.codeSent ? 'Your partner has a code on WhatsApp, or can approve it in their app. Talk to them, then enter the code.' : 'Send your partner the code request.'}</Body>
          {r.codeSent && (
            <>
              <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} style={st.input} placeholder="6-digit code" placeholderTextColor={palette.textMuted} />
              <Button label="Allow it" icon="checkmark" disabled={code.length !== 6} loading={busy} onPress={() => run(() => exceptions.apply(r.id, code))} />
            </>
          )}
          <Button label={r.codeSent ? 'Send my partner a new code' : 'Ask my partner'} kind={r.codeSent ? 'ghost' : 'secondary'} icon="logo-whatsapp" loading={busy && !code} onPress={() => run(() => exceptions.ask(r.id))} />
        </View>
      )}
      <Banner kind="error">{error}</Banner>
    </View>
  );
}

const st = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: space.sm },
  kind: { flex: 1 },
  row: { padding: space.lg, gap: 4 },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  value: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text },
  detail: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary },
  status: { fontFamily: fonts.medium, fontSize: 13 },
  input: { minHeight: 48, fontFamily: fonts.regular, fontSize: 16, color: palette.text, backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: space.md },
});
