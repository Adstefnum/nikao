import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Banner, Button, Choice, Header, Screen } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { palette, radius, space, type } from '@/constants/theme';
import { when } from '@/services/format';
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

  const dated = lock.type === 'until';

  return (
    <Screen
      header={<Header title="Lock" />}
      footer={admin && pick ? <Button label="Save lock" icon="lock-closed" loading={busy} onPress={async () => { if (await commit({ ...policy, lock: pick })) setPick(null); }} /> : undefined}
    >
      {/* What stands between the person and a looser block: the partner, a day's wait, or a date. */}
      <View style={st.hero}>
        <Text style={st.caption}>{dated ? 'Nothing loosens before' : 'To loosen a block, you need'}</Text>
        <Text style={st.figure}>{dated ? new Date(lock.until).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : partner?.linked ? 'Your partner' : '24 hours'}</Text>
      </View>
      <Banner kind="error">{error}</Banner>

      <View style={grid}>
        <Tile small icons={['people-outline']} tone={partner?.linked ? 'on' : 'warn'} title="Partner" lines={[partner?.linked ? 'Approves your changes' : 'Not set']} onPress={() => router.push('/partner')} />
        <Tile small icons={['checkmark-done-outline']} title="Exception" lines={['Ask for a site or word']} onPress={() => router.push('/exceptions')} />
      </View>

      {policy.pending && (
        <>
          <Head right={when(policy.pending.applyAt)}>Waiting to apply</Head>
          <View style={st.rows}>
            {policy.pending.reasons.map((r) => <View key={r} style={st.row}><Text style={st.rowText} numberOfLines={2}>{r}</Text></View>)}
          </View>
          <View style={st.center}><Button label="Cancel" kind="secondary" onPress={cancelPending} /></View>
        </>
      )}

      {history.length > 0 && (
        <>
          <Head>Approved by you</Head>
          <View style={st.rows}>
            {history.map((h) => (
              <View key={h.at} style={st.row}>
                <Text style={st.rowText} numberOfLines={2}>{h.reasons.join(', ')}</Text>
                <Text style={st.rowTime}>{when(h.at)}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {admin && (
        <>
          <Head>Admin: date lock</Head>
          <View style={grid}>
            <Choice title="No date" selected={chosen.type === 'partner'} onPress={() => setPick({ type: 'partner' })} style={st.cell} />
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

/** A section name, with an optional short figure at the right. */
const Head = ({ children, right }: { children: string; right?: string }) => (
  <View style={st.head}>
    <Text style={type.caption}>{children}</Text>
    {!!right && <Text style={[type.caption, { color: palette.textSecondary }]}>{right}</Text>}
  </View>
);

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  figure: { ...type.display, fontSize: 48, lineHeight: 56, letterSpacing: -1.6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.lg, marginBottom: -space.xs },
  rows: { gap: 6 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.md - 4, backgroundColor: palette.card },
  rowText: { ...type.row, fontSize: 15, flex: 1 },
  rowTime: { ...type.caption, fontSize: 12 },
  center: { alignItems: 'center' },
  cell: { width: '48.2%' },
});
