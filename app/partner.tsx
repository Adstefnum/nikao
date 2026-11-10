import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Banner, Body, Button, Card, Choice, EmptyState, Field, Header, Screen, Section } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { when } from '@/services/format';
import { account, pushSettings } from '@/services/policy';
import { partnerApi, type Pending, type Person } from '@/services/partner';
import { enableSound, registerPush, ring } from '@/services/push';
import { store, type Settings } from '@/services/store';

const web = Platform.OS === 'web';

/**
 * One app, two views. The person being protected invites their partner here. The
 * partner (signed in with Google from the invite link) sees each person they support:
 * tries, alerts (rule names only), approvals, the call alarm and a call button.
 */
export default function PartnerScreen() {
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [mine, setMine] = useState<Settings | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState('');
  const pushed = useRef(false);

  const reload = useCallback(async () => {
    const a = await account.get();
    setSignedIn(!!a);
    setMine(await store.settings());
    if (!a) return;
    if (invite) {
      try {
        setJoined((await partnerApi.accept(invite)).user.name);
      } catch (e: any) {
        setError(e.message);
      }
      router.setParams({ invite: undefined });
    }
    partnerApi.home().then((r) => setPeople(r.people), (e) => setError(e.message));
  }, [invite]);

  useFocusEffect(
    useCallback(() => {
      reload();
      const t = setInterval(() => partnerApi.home().then((r) => setPeople(r.people), () => {}), 15_000);
      return () => (clearInterval(t), ring(false, ''));
    }, [reload]),
  );

  // Phone: register for the alarm push once someone is linked. Web: ring while open.
  useEffect(() => {
    if (people?.length && !pushed.current) (pushed.current = true), registerPush();
    const alarm = people?.find((p) => p.alarm);
    ring(!!alarm, alarm ? `${alarm.name} has hit their blocks ${alarm.alarm!.n} times today. Call them now.` : '');
  }, [people]);

  const signIn = async () => {
    setError('');
    try {
      await account.create();
      reload();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (signedIn === false)
    return (
      <Screen header={<Header title="Partner" />} footer={<Button label="Get started" onPress={signIn} />}>
        <EmptyState icon="people-outline" title={invite ? 'You are invited as a partner' : 'Get started'} detail="Start an account to see the check-ins of the person you support and approve their requests." />
        <Banner kind="error">{error}</Banner>
      </Screen>
    );

  return (
    <Screen header={<Header title="Partner" />}>
      <Banner kind="error">{error}</Banner>
      {!!joined && <Banner kind="success" icon="people">You are now their partner in Nikao. Thank you for standing with them.</Banner>}
      {people?.map((p) => <PersonCard key={p.id} p={p} reload={reload} />)}
      {people?.length === 0 && !mine && (
        <EmptyState icon="people-outline" title="No one yet" detail="When someone invites you as their accountability partner, open their link here." />
      )}
      {!!mine && <InviteCard s={mine} />}
    </Screen>
  );
}

function PersonCard({ p, reload }: { p: Person; reload: () => void }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [sound, setSound] = useState(!web);
  const [give, setGive] = useState<{ kind: 'domain' | 'keyword'; value: string } | null>(null);
  const run = (id: string, f: () => Promise<unknown>) => async () => {
    setBusy(id);
    setError('');
    try {
      await f();
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };
  const call = () => p.phone && Linking.openURL(`tel:${p.phone}`);
  const callNow = run('ack', async () => {
    ring(false, '');
    await partnerApi.ack(p.id);
    call();
  });

  return (
    <View style={{ gap: space.md }}>
      <Section>{p.name}</Section>
      {p.alarm && (
        <View style={st.alarm}>
          <Text style={st.alarmTitle}>Call {p.name} now</Text>
          <Body>{p.name} has hit their blocks {p.alarm.n} times today ({when(p.alarm.at)}).</Body>
          <Button label="I'm calling now" icon="call" loading={busy === 'ack'} onPress={callNow} />
          {!sound && <Button label="Turn on the alarm sound" kind="secondary" icon="volume-high-outline" onPress={() => enableSound().then(setSound)} />}
        </View>
      )}
      <View style={st.stats}>
        <Stat n={p.today} label="tries today" />
        <Stat n={p.week} label="this week" />
      </View>
      {p.phone ? <Button label={`Call ${p.name}`} icon="call-outline" kind={p.alarm ? 'secondary' : 'primary'} onPress={call} /> : <Body muted>{p.name} has not shared a phone number yet.</Body>}
      {web && !p.alarm && !sound && <Button label="Ring here when they need a call" kind="ghost" icon="notifications-outline" onPress={() => enableSound().then(setSound)} />}
      <Banner kind="error">{error}</Banner>

      <Section>Waiting for you</Section>
      {p.pending.length === 0 && <Body muted>No requests.</Body>}
      {p.pending.map((x) => (
        <Request key={x.ref} x={x} busy={busy} onDecide={(yes) => run(x.ref, () => partnerApi.decide(p.id, x, yes))()} />
      ))}

      <Section>Give access</Section>
      {give ? (
        <Card style={{ padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Choice title="A site" selected={give.kind === 'domain'} onPress={() => setGive({ ...give, kind: 'domain' })} style={{ flex: 1 }} />
            <Choice title="A word" selected={give.kind === 'keyword'} onPress={() => setGive({ ...give, kind: 'keyword' })} style={{ flex: 1 }} />
          </View>
          <Field label={give.kind === 'domain' ? 'Site' : 'Word'} value={give.value} onChangeText={(value) => setGive({ ...give, value })} autoCapitalize="none" autoCorrect={false} placeholder={give.kind === 'domain' ? 'docs.example.com' : 'sussex'} />
          <Button label="Allow it" disabled={!give.value.trim()} loading={busy === 'give'} onPress={run('give', async () => (await partnerApi.allow(p.id, give.kind, give.value.trim()), setGive(null)))} />
          <Button label="Cancel" kind="ghost" onPress={() => setGive(null)} />
        </Card>
      ) : (
        <Button label={`Allow a site or word for ${p.name}`} kind="secondary" icon="checkmark-done-outline" onPress={() => setGive({ kind: 'domain', value: '' })} />
      )}
      <Body muted>Adult content, VPNs and SafeSearch always stay blocked. Nobody can turn them off.</Body>

      <Section>Recent alerts</Section>
      {p.alerts.length === 0 && <Body muted>Nothing yet.</Body>}
      <Card>
        {p.alerts.map((a, i) => (
          <View key={i} style={[st.alert, i === p.alerts.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={st.alertText}>{a.kind === 'try' ? `Blocked: ${a.text}` : a.text}</Text>
            <Text style={st.alertTime}>{when(a.at)}</Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

function Request({ x, busy, onDecide }: { x: Pending; busy: string; onDecide: (yes: boolean) => void }) {
  return (
    <Card style={{ padding: space.lg, gap: space.sm }}>
      {x.items.map((t) => <Text key={t} style={st.item}>• {t}</Text>)}
      {!!x.reason && <Body muted>Reason: {x.reason}</Body>}
      <Body muted>Talk with them first. {when(x.at)}</Body>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><Button label="Approve" loading={busy === x.ref} onPress={() => onDecide(true)} /></View>
        <View style={{ flex: 1 }}><Button label="Decline" kind="secondary" disabled={busy === x.ref} onPress={() => onDecide(false)} /></View>
      </View>
    </Card>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <View style={st.stat}>
    <Text style={st.statN}>{n}</Text>
    <Text style={st.statLabel}>{label}</Text>
  </View>
);

/** The person being protected: invite their WhatsApp partner to this view. */
function InviteCard({ s }: { s: Settings }) {
  const [phone, setPhone] = useState(s.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const clean = phone.replace(/[\s-]/g, '');
  const phoneOk = !clean || /^\+\d{8,15}$/.test(clean);
  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      if (clean !== (s.phone ?? '')) {
        const next = { ...s, phone: clean || undefined };
        await store.saveSettings(next);
        await pushSettings(next);
      }
      await partnerApi.invite();
      setMsg({ kind: 'success', text: `Sent. ${s.partnerName || 'Your partner'} gets a link on WhatsApp.` });
    } catch (e: any) {
      setMsg({ kind: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Section>Your partner in the app</Section>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <Body>
          Invite {s.partnerName || 'your partner'} to the Nikao partner view. They see your tries and alerts (never the sites), approve your requests,
          and get a loud alarm on the 3rd blocked try of a day.
        </Body>
        <Field label="Your phone number (for their Call button)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+370 612 34567" error={phoneOk ? undefined : 'Include the country code, e.g. +370…'} />
        {msg && <Banner kind={msg.kind}>{msg.text}</Banner>}
        <Button label={`Send ${s.partnerName || 'your partner'} the invite`} icon="logo-whatsapp" loading={busy} disabled={!phoneOk} onPress={send} />
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  alarm: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.errorSoft, borderWidth: 1, borderColor: palette.error },
  alarmTitle: { fontFamily: fonts.bold, fontSize: 22, color: palette.text },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  statN: { fontFamily: fonts.bold, fontSize: 30, color: palette.text },
  statLabel: { fontFamily: fonts.regular, fontSize: 13, color: palette.textSecondary },
  item: { fontFamily: fonts.medium, fontSize: 15, color: palette.text },
  alert: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: palette.border },
  alertText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: palette.text },
  alertTime: { fontFamily: fonts.regular, fontSize: 12, color: palette.textMuted },
});
