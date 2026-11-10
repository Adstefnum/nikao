import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Banner, Body, Button, Card, Choice, Header, Screen, Section } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { fonts, palette, space } from '@/constants/theme';
import { lockLabel, when } from '@/services/format';
import { exceptions, type Policy, type SelfChange } from '@/services/policy';
import { store } from '@/services/store';

type Lock = Policy['lock'];
const UNTIL_DAYS = [7, 30, 90, 365];

/**
 * One lock for everyone: the accountability partner approves every loosening. With
 * no partner, the user approves it (typed sentence, 24 hours, one at a time, kept in
 * a history). Adding blocks always works. The admin can also add a date lock on top
 * (nothing loosens before the date, even with the partner's code).
 */
export default function LockScreen() {
  const { policy, commit, modal, busy, error } = usePolicy();
  const admin = useIsAdmin();
  const [partner, setPartner] = useState<{ name: string; linked: boolean } | null>(null);
  const [history, setHistory] = useState<SelfChange[]>([]);
  const [pick, setPick] = useState<Lock | null>(null);
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const s = await store.settings();
        const r = await exceptions.list().catch(() => null);
        const linked = r ? r.hasPartner : !!s?.token;
        setHistory(r?.selfLog ?? []);
        setPartner({ name: s?.partnerName ?? '', linked });
      })();
    }, []),
  );
  if (!policy) return null;
  const lock = policy.lock as any;
  const chosen = (pick ?? lock) as any;
  const cancelPending = () => commit({ ...policy, pending: null });

  return (
    <Screen
      header={<Header title="Lock" />}
      footer={admin && pick ? <Button label="Save lock" icon="lock-closed" loading={busy} onPress={async () => { if (await commit({ ...policy, lock: pick })) setPick(null); }} /> : undefined}
    >
      <Banner kind="error">{error}</Banner>
      <Card style={{ padding: space.lg, gap: space.sm }}>
        <Text style={st.now}>{lockLabel(lock)}</Text>
        <Body>Your accountability partner approves every change that loosens your blocks.</Body>
        <Body muted>
          This covers removing or pausing a block, shortening a timer, an install window and changing your partner. Nikao sends your partner the list
          on WhatsApp with a code. No code, no change. Adding blocks always works at once.
        </Body>
      </Card>

      <Section>Your partner</Section>
      {partner?.linked ? (
        <Banner kind="success" icon="people">{partner.name ? `${partner.name} approves your changes.` : 'Your partner approves your changes.'}</Banner>
      ) : (
        <>
          <Banner kind="error" icon="people-outline">No partner yet. You approve changes yourself: you type a sentence, and the change applies after 24 hours. A partner is stronger.</Banner>
          <Button label="Add a partner" icon="people-outline" onPress={() => router.push('/onboarding')} />
        </>
      )}

      <Section>Something blocked that you need?</Section>
      <Body muted>Ask for an exception. Your partner decides.</Body>
      <Button label="Request an exception" kind="secondary" icon="checkmark-done-outline" onPress={() => router.push('/exceptions')} />

      {policy.pending && (
        <>
          <Section>Waiting to apply</Section>
          <Card style={{ padding: space.lg, gap: space.sm }}>
            {policy.pending.reasons.map((r) => <Text key={r} style={st.reason}>• {r}</Text>)}
            <Body muted>Applies {when(policy.pending.applyAt)}.</Body>
            <Button label="Cancel these changes" kind="secondary" onPress={cancelPending} />
          </Card>
        </>
      )}

      {history.length > 0 && (
        <>
          <Section>Changes you approved yourself</Section>
          <Card style={{ padding: space.lg, gap: space.sm }}>
            {history.map((h) => <Body key={h.at} muted>{when(h.at)}: {h.reasons.join(', ')}</Body>)}
          </Card>
        </>
      )}

      {admin && (
        <>
          <Section>Admin: date lock on top</Section>
          <Body muted>Nothing can be loosened before the date, not even with the partner's code. Afterwards the partner lock stays.</Body>
          <Choice title="Partner approves (no date)" selected={chosen.type === 'partner'} onPress={() => setPick({ type: 'partner' })} />
          <View style={st.grid}>
            {UNTIL_DAYS.map((d) => {
              const until = new Date(Date.now() + d * 86_400_000).setHours(23, 59, 0, 0);
              return <Choice key={d} title={`${d} days`} selected={chosen.type === 'until' && Math.abs(chosen.until - until) < 60_000} onPress={() => setPick({ type: 'until', until })} style={st.cell} />;
            })}
          </View>
        </>
      )}
      {modal}
    </Screen>
  );
}

const st = StyleSheet.create({
  now: { fontFamily: fonts.bold, fontSize: 18, color: palette.accent },
  reason: { fontFamily: fonts.medium, fontSize: 14, color: palette.error },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { width: '48%' },
});
