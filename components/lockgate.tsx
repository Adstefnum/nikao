import { ReactNode, useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { Banner, Body, Button, Subtitle, Title } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { randomText, SELF_SENTENCE } from '@/shared/engine.js';
import { when } from '@/services/format';
import { EditResult, load, Policy, Proof, requestPartnerCode, save } from '@/services/policy';

/** Policy for a screen: reloaded on focus, saved through the lock. */
export function usePolicy() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loadError, setLoadError] = useState('');
  useFocusEffect(
    useCallback(() => {
      load().then(setPolicy, (e) => setLoadError(e.message));
    }, []),
  );
  const saver = useSaver((p) => setPolicy(p));
  return { policy, setPolicy, loadError, ...saver };
}

/**
 * Saving through the lock. `commit(next)` applies tightening at once; a loosening
 * needs the partner's yes, or with no partner the user's typed sentence and 24 hours.
 */
export function useSaver(onSaved: (p: Policy, r: EditResult) => void) {
  const [gate, setGate] = useState<{ next: Policy; r: EditResult } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function commit(next: Policy, proof?: Proof) {
    setBusy(true);
    setError('');
    try {
      const r = await save(next, proof);
      if (r.status === 'applied') setGate(null);
      else setGate({ next, r });
      onSaved(r.policy, r);
      return r;
    } catch (e: any) {
      setError(e.message);
      if (e.reasons && !proof) setGate({ next, r: { status: 'needs-partner', reasons: e.reasons, policy: next } as EditResult });
      return null;
    } finally {
      setBusy(false);
    }
  }

  const modal = gate && (
    <Modal transparent animationType="fade" visible onRequestClose={() => setGate(null)}>
      <View style={st.scrim}>
        <View style={st.sheet}>
          <Gate gate={gate} busy={busy} error={error} commit={commit} close={() => setGate(null)} />
        </View>
      </View>
    </Modal>
  );
  return { commit, modal, busy, error };
}

function Gate({ gate, busy, error, commit, close }: { gate: { next: Policy; r: EditResult }; busy: boolean; error: string; commit: (p: Policy, proof?: Proof) => Promise<EditResult | null>; close: () => void }) {
  const { r, next } = gate;
  const lock = r.policy.lock as any;
  const reasons = (
    <View style={{ gap: 4 }}>
      {r.reasons.map((x) => (
        <Text key={x} style={st.reason}>• {x}</Text>
      ))}
    </View>
  );

  if (r.status === 'pending')
    return (
      <>
        <Title>Waiting on the lock</Title>
        {reasons}
        <Subtitle>These changes apply on {when(r.policy.pending!.applyAt)}. Until then, everything stays blocked. You can cancel them on the Lock screen.</Subtitle>
        <Button label="OK" onPress={close} />
      </>
    );
  if (r.status === 'rejected')
    return (
      <>
        <Title>Locked</Title>
        {reasons}
        <Subtitle>Nothing can be loosened until {when(lock.until)}. Adding blocks still works.</Subtitle>
        <Button label="OK" onPress={close} />
      </>
    );
  if (r.status === 'busy')
    return (
      <>
        <Title>One change at a time</Title>
        {reasons}
        <Subtitle>A change you approved is still waiting to apply. Try again after it applies, or cancel it on the Lock screen.</Subtitle>
        <Button label="OK" onPress={close} />
      </>
    );
  if (r.status === 'needs-self') return <SelfGate reasons={reasons} busy={busy} error={error} onDone={(sentence) => commit(next, { sentence })} close={close} />;
  if (r.status === 'needs-random') return <RandomGate length={lock.length} reasons={reasons} busy={busy} onDone={() => commit(next, { random: true })} close={close} />;
  return <PartnerGate reasons={reasons} rawReasons={r.reasons} busy={busy} error={error} onCode={(nonce, code) => commit(next, { nonce, code })} close={close} />;
}

/** No partner: the user approves the change, with friction (a typed sentence and 24 hours). */
function SelfGate({ reasons, busy, error, onDone, close }: { reasons: ReactNode; busy: boolean; error: string; onDone: (sentence: string) => void; close: () => void }) {
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toLowerCase() === SELF_SENTENCE.toLowerCase();
  return (
    <>
      <Title>You have no partner yet</Title>
      {reasons}
      <Subtitle>You can approve this yourself. It applies after 24 hours, and only one change can wait at a time. Nikao keeps a record of it. Adding blocks always works at once.</Subtitle>
      <Body muted>Type this sentence:</Body>
      <Text style={st.reason}>{SELF_SENTENCE}</Text>
      <TextInput value={typed} onChangeText={(t) => setTyped(t.length - typed.length > 2 ? typed : t)} contextMenuHidden autoCorrect={false} multiline style={st.input} placeholder="Type it here" placeholderTextColor={palette.textMuted} />
      <Banner kind="error">{error}</Banner>
      <Button label="Approve it in 24 hours" disabled={!ok} loading={busy} onPress={() => onDone(typed)} />
      <Button label="Add a partner instead" kind="secondary" icon="people-outline" onPress={() => (close(), router.push('/onboarding?step=partner'))} />
      <Button label="Keep my blocks" kind="ghost" onPress={close} />
    </>
  );
}

function RandomGate({ length, reasons, busy, onDone, close }: { length: number; reasons: ReactNode; busy: boolean; onDone: () => void; close: () => void }) {
  const target = useMemo(() => randomText(length), [length]);
  const [typed, setTyped] = useState('');
  const ok = typed === target;
  const progress = [...typed].findIndex((ch, i) => ch !== target[i]);
  const correct = progress < 0 ? typed.length : progress;
  return (
    <>
      <Title>Type it to unlock</Title>
      {reasons}
      <Subtitle>Type the text below exactly. Pasting is off. Take the time to ask if you really want this.</Subtitle>
      <Text style={st.random} selectable={false}>
        <Text style={{ color: palette.success }}>{target.slice(0, correct)}</Text>
        {target.slice(correct)}
      </Text>
      <TextInput
        value={typed}
        onChangeText={(t) => setTyped(t.length - typed.length > 2 ? typed : t)} // ignore paste
        contextMenuHidden
        autoCorrect={false}
        autoCapitalize="none"
        multiline
        style={st.input}
        placeholder="Start typing…"
        placeholderTextColor={palette.textMuted}
      />
      <Body muted>{correct} / {target.length}</Body>
      <Button label="Unlock and save" disabled={!ok} loading={busy} onPress={onDone} />
      <Button label="Keep my blocks" kind="ghost" onPress={close} />
    </>
  );
}

function PartnerGate({ reasons, rawReasons, busy, error, onCode, close }: { reasons: ReactNode; rawReasons: string[]; busy: boolean; error: string; onCode: (nonce: string, code?: string) => void; close: () => void }) {
  const [nonce, setNonce] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    setErr('');
    try {
      setNonce(await requestPartnerCode(rawReasons));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  };
  return (
    <>
      <Title>Ask your partner</Title>
      {reasons}
      <Subtitle>Your partner gets this list on WhatsApp with a code, and in the Nikao partner view. Talk to them first. The code, or Approve in their app, is their yes.</Subtitle>
      <Banner kind="error">{err || error}</Banner>
      {!nonce ? (
        <Button label="Send request" icon="logo-whatsapp" loading={sending} onPress={send} />
      ) : (
        <>
          <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} style={st.input} placeholder="6-digit code" placeholderTextColor={palette.textMuted} />
          <Button label="Unlock and save" disabled={code.length !== 6} loading={busy} onPress={() => onCode(nonce, code)} />
          <Button label="My partner approved it in the app" kind="secondary" loading={busy} onPress={() => onCode(nonce)} />
        </>
      )}
      <Button label="Keep my blocks" kind="ghost" onPress={close} />
    </>
  );
}

const st = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.xl },
  sheet: { backgroundColor: palette.card, borderRadius: radius.lg, padding: space.xl, gap: space.lg, maxHeight: '90%', borderWidth: 1, borderColor: palette.border },
  reason: { fontFamily: fonts.medium, fontSize: 14, color: palette.error },
  random: { fontFamily: 'monospace', fontSize: 14, lineHeight: 20, color: palette.textSecondary, maxHeight: 160 },
  input: { minHeight: 56, maxHeight: 140, fontFamily: fonts.regular, fontSize: 16, color: palette.text, backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: space.md },
});
