import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Banner, Button, Choice, EmptyState, Field, Header, Screen, Section, Sheet } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { BarsGhost } from '@/components/bars';
import { fonts, palette, radius, space, type } from '@/constants/theme';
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
    setMine(await store.settings());
    setSignedIn(!!a);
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

  if (signedIn === null) return null;
  // No account and no setup of their own: someone who comes to be a partner.
  if (!signedIn && !mine)
    return (
      <Screen header={<Header title="Partner" />} footer={<Button label="Get started" onPress={signIn} />}>
        <EmptyState icon="people-outline" title={invite ? 'You are invited as a partner' : 'Partner view'} detail="See the person you support and approve their requests." />
        <Banner kind="error">{error}</Banner>
      </Screen>
    );

  return (
    <Screen header={<Header title="Partner" />}>
      <Banner kind="error">{error}</Banner>
      {!!joined && <Banner kind="success" icon="people">You are now their partner.</Banner>}
      {people?.map((p) => <PersonView key={p.id} p={p} reload={reload} />)}
      {people?.length === 0 && !mine && <EmptyState icon="people-outline" title="No one yet" detail="Open the invite link of the person you support." />}
      {!!mine && <Mine s={mine} />}
    </Screen>
  );
}

/** One person the partner supports: tries today as the figure, then what the partner can do, as tiles. */
function PersonView({ p, reload }: { p: Person; reload: () => void }) {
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
      <View style={st.hero}>
        <Text style={st.caption}>{p.name}, tries today</Text>
        <Text style={[st.count, !!p.alarm && { color: palette.error }]}>{p.today}</Text>
        {p.alarm && <Button label={`Call ${p.name} now`} icon="call" loading={busy === 'ack'} onPress={callNow} />}
      </View>
      <Banner kind="error">{error}</Banner>

      <View style={grid}>
        <View style={st.stat}>
          <Text style={st.statN}>{p.week}</Text>
          <Text style={st.statLabel}>This week</Text>
        </View>
        <Tile small icons={['call-outline']} title={p.phone ? `Call ${p.name}` : 'No phone number'} lines={p.phone ? [p.phone] : []} onPress={p.phone ? call : undefined} />
        <Tile small icons={['checkmark-done-outline']} title="Allow a site or word" onPress={() => setGive({ kind: 'domain', value: '' })} />
        {!sound && <Tile small icons={['volume-high-outline']} tone="off" title="Alarm sound" lines={['Tap to turn on']} onPress={() => enableSound().then(setSound)} />}
      </View>

      {p.pending.length > 0 && <Section>Waiting for you</Section>}
      {p.pending.map((x) => (
        <Request key={x.ref} x={x} busy={busy} onDecide={(yes) => run(x.ref, () => partnerApi.decide(p.id, x, yes))()} />
      ))}

      {/* Rule names and times only, never the sites. */}
      <Section>Recent alerts</Section>
      {p.alerts.length === 0 ? <BarsGhost rows={3} /> : (
        <View style={{ gap: 6 }}>
          {p.alerts.map((a, i) => (
            <View key={i} style={st.alert}>
              <Text style={st.alertText} numberOfLines={1}>{a.kind === 'try' ? `Blocked: ${a.text}` : a.text}</Text>
              <Text style={st.alertTime}>{when(a.at)}</Text>
            </View>
          ))}
        </View>
      )}

      {give && (
        <Sheet title={`Allow for ${p.name}`} onClose={() => setGive(null)}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Choice title="A site" selected={give.kind === 'domain'} onPress={() => setGive({ ...give, kind: 'domain' })} style={{ flex: 1 }} />
            <Choice title="A word" selected={give.kind === 'keyword'} onPress={() => setGive({ ...give, kind: 'keyword' })} style={{ flex: 1 }} />
          </View>
          <Field label={give.kind === 'domain' ? 'Site' : 'Word'} value={give.value} onChangeText={(value) => setGive({ ...give, value })} autoCapitalize="none" autoCorrect={false} placeholder={give.kind === 'domain' ? 'docs.example.com' : 'sussex'} />
          <Button label="Allow it" disabled={!give.value.trim()} loading={busy === 'give'} onPress={run('give', async () => (await partnerApi.allow(p.id, give.kind, give.value.trim()), setGive(null)))} />
        </Sheet>
      )}
    </View>
  );
}

function Request({ x, busy, onDecide }: { x: Pending; busy: string; onDecide: (yes: boolean) => void }) {
  return (
    <View style={st.request}>
      {x.items.map((t) => <Text key={t} style={st.item}>{t}</Text>)}
      <Text style={st.alertTime}>{[x.reason, when(x.at)].filter(Boolean).join(' · ')}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Button label="Approve" loading={busy === x.ref} onPress={() => onDecide(true)} />
        <Button label="Decline" kind="secondary" disabled={busy === x.ref} onPress={() => onDecide(false)} />
      </View>
    </View>
  );
}

/** The person being protected: who their partner is, and the invite to this view. */
function Mine({ s }: { s: Settings }) {
  const [phone, setPhone] = useState(s.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const clean = phone.replace(/[\s-]/g, '');
  const phoneOk = !clean || /^\+\d{8,15}$/.test(clean);
  const has = !!s.token;
  const edit = () => router.push('/onboarding?step=partner');
  const send = async () => {
    if (busy || !phoneOk) return;
    setBusy(true);
    setError('');
    try {
      if (clean !== (s.phone ?? '')) {
        const next = { ...s, phone: clean || undefined };
        await store.saveSettings(next);
        await pushSettings(next);
      }
      if (!(await account.get())) await account.create(); // the invite links two accounts
      await partnerApi.invite();
      setSent(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View style={st.hero}>
        <Text style={st.caption}>Your partner</Text>
        <View style={st.who}>
          <View style={[st.light, has ? st.lightOn : st.lightOff]} />
          <Text style={st.whoText}>{has ? s.partnerPhone : 'Not set'}</Text>
        </View>
        {!has && <Button label="Add a partner" icon="people-outline" onPress={edit} />}
      </View>
      {has && (
        <>
          <View style={grid}>
            <Tile small icons={['swap-horizontal-outline']} title="Change partner" onPress={edit} />
            {/* The invite goes to the partner on WhatsApp; in the app they see tries and alerts, never the sites. */}
            <Tile small icons={['logo-whatsapp']} tone={sent ? 'on' : undefined} title="Invite to the app" lines={[sent ? 'Sent' : busy ? 'Sending' : 'They see your tries']} onPress={send} />
          </View>
          <Field label="Your number, for their Call button" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+370 612 34567" error={phoneOk ? undefined : 'Include the country code'} />
          <Banner kind="error">{error}</Banner>
        </>
      )}
    </>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'], marginBottom: space.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs, marginBottom: space.lg },
  whoText: { ...type.title, fontFamily: fonts.light, fontVariant: ['tabular-nums'] },
  light: { width: 10, height: 10, borderRadius: 5 },
  lightOn: { backgroundColor: palette.accent, boxShadow: `0px 0px 8px ${palette.accentGlow}` },
  lightOff: { backgroundColor: palette.error },
  stat: { width: '48.2%', minHeight: 104, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, justifyContent: 'space-between' },
  statN: { ...type.title, fontFamily: fonts.light, fontVariant: ['tabular-nums'] },
  statLabel: { ...type.detail },
  request: { padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, gap: space.xs },
  item: { ...type.row, fontSize: 15 },
  alert: { height: 44, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, borderRadius: radius.md - 4, backgroundColor: palette.card },
  alertText: { ...type.row, fontSize: 15, flex: 1 },
  alertTime: { ...type.caption, fontSize: 12 },
});
