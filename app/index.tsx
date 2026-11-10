import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Card, Screen, SectionHead, StatusChip } from '@/components/ui';
import { BlockSheet, blockStatus, useAddBlock } from '@/components/blocksheet';
import { usePolicy } from '@/components/lockgate';
import { describeSchedule, lockLabel, when } from '@/services/format';
import { fonts, palette, radius, space } from '@/constants/theme';
import { ruleActive, compile } from '@/shared/engine.js';
import { store, Settings } from '@/services/store';
import { load, save } from '@/services/policy';
import { useWide } from '@/components/nav';
import { HOSTED, DEVICE_ONLY_NOTE } from '@/services/hosted';
import { isWatching } from '@/services/partner';

const android = Platform.OS === 'android';
const ios = Platform.OS === 'ios'; // a phone like Android, not a computer with a daemon
// Zero setup: the first time Home opens with protection off, go straight to setup.
let setupShown = false;

export default function Home() {
  const { policy, commit, modal, busy, loadError } = usePolicy();
  const add = useAddBlock(policy, commit);
  const wide = useWide();
  const [sheet, setSheet] = useState(false);
  const [tries, setTries] = useState<number | null>(null);
  const [gaps, setGaps] = useState<string[]>([]); // computer: failed safety checks
  const [state, setState] = useState<{ settings: Settings | null; active: boolean; a11y: boolean; battery: boolean; vpn: boolean; watching: boolean } | null>(null);
  // A deep link (block screen) can open on top of Home; Home's redirects must not replace it.
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => (setFocused(true), () => setFocused(false)), []));

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const [settings, session, watching] = await Promise.all([store.settings(), store.session(), isWatching()]);
        triesToday().then(setTries, () => {});
        // iOS: the Safari blocker stands in for Android's blocker service, the DNS profile for its VPN.
        const [dns, safari] = ios ? await Promise.all([NikaoLock.dnsStatus(), NikaoLock.isContentBlockerOn()]).catch(() => [{ enabled: false }, false] as const) : [null, false];
        const off = android ? !(NikaoLock.isServiceEnabled() && NikaoLock.isBatteryUnrestricted() && NikaoLock.isVpnOn()) : ios && !(dns?.enabled && safari);
        if (off && settings && !setupShown) (setupShown = true), router.push('/protection');
        if (!android && !ios && !HOSTED)
          fetch('/local/audit', { method: 'POST' })
            .then((r) => (r.ok ? r.json() : { findings: [{ ok: false, title: 'Nikao daemon not reachable' }] }))
            .then((a) => setGaps(a.findings.filter((f: any) => !f.ok).map((f: any) => f.title)))
            .catch(() => {});
        // Everything on → strict mode closes the door behind it (tightening, so no lock gate).
        if (android && !off) load().then((p) => { if (!p.strict) return save({ ...p, strict: true }); }).catch(() => {});
        setState({
          settings,
          active: !!session && session.until > Date.now(),
          a11y: ios ? safari : !android || NikaoLock.isServiceEnabled(),
          battery: !android || NikaoLock.isBatteryUnrestricted(),
          vpn: ios ? !!dns?.enabled : !android || NikaoLock.isVpnOn(),
          watching,
        });
      })();
    }, []),
  );

  if (loadError && !policy) return <Screen><Banner kind="error" icon="cloud-offline-outline">Could not load your blocks: {loadError}</Banner></Screen>;
  if (!state || !policy) return null;
  if (!focused && (!state.settings || state.active)) return null;
  // Onboarding once per account: a Google sign-in to a finished account restores the answers (services/policy.ts).
  // A partner who has no blocks of their own lands on the partner view.
  if (!state.settings && state.watching) return <Redirect href="/partner" />;
  if (!state.settings) return <Redirect href="/onboarding" />;
  if (state.active) return <Redirect href="/sos" />;
  const { settings, a11y, battery, vpn } = state;
  const protectedOk = a11y && battery && vpn && gaps.length === 0;

  const now = Date.now();
  const rules = new Map(compile(policy).rules.map((r: any) => [r.id, r]));
  const isLive = (id: string) => { const r: any = rules.get(id); return !!r && ruleActive(r, now); };
  const liveCount = policy.blocks.filter((b) => isLive(b.id)).length;
  const cats = Object.values(policy.categories).filter(Boolean).length;
  const lock = policy.lock as any;
  // Running first, then waiting, then off.
  const rank = (b: (typeof policy.blocks)[number]) => (!b.enabled ? 2 : isLive(b.id) ? 0 : 1);
  const shown = [...policy.blocks].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const fix = (android || ios) && !protectedOk ? () => router.push('/protection') : gaps.length ? () => router.push('/safety') : undefined;

  return (
    <Screen>
      {!wide && (
        <View style={st.header}>
          <Text style={st.brand}>Nikao</Text>
          <Text style={st.greek}>νικάω</Text>
        </View>
      )}

      {/* Status: a calm card, red only when something needs fixing. */}
      <Pressable disabled={!fix} onPress={fix} accessibilityRole={fix ? 'button' : undefined}
        style={({ pressed }) => [st.status, !protectedOk && st.statusBad, pressed && { opacity: 0.9 }]}>
        <View style={[st.disc, !protectedOk && { backgroundColor: palette.error }]}>
          <Ionicons name={protectedOk ? 'shield-checkmark' : 'shield-outline'} size={26} color={palette.onAccent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={st.statusTitle}>{HOSTED ? 'Your account' : protectedOk ? 'You are protected' : 'Protection is not complete'}</Text>
          <Text style={st.statusText}>
            {!protectedOk && (android || ios)
              ? [!a11y && (ios ? 'Safari blocker off' : 'Blocker off'), !vpn && 'DNS filter off', !battery && 'Battery saver on'].filter(Boolean).join(' · ') + '. Tap to fix.'
              : !protectedOk && gaps.length
                ? `${gaps.length} gap${gaps.length === 1 ? '' : 's'} on this computer. Tap to see the fixes.`
                : `${cats} filter${cats === 1 ? '' : 's'} on · ${liveCount} block${liveCount === 1 ? '' : 's'} running${policy.strict ? ' · strict' : ''}`}
          </Text>
        </View>
        {fix && <Ionicons name="chevron-forward" size={18} color={palette.error} />}
      </Pressable>

      {HOSTED && <Banner kind="info" icon="phone-portrait-outline">{DEVICE_ONLY_NOTE} Changes made here reach every device on your account.</Banner>}
      {policy.pending && (
        <Pressable onPress={() => router.push('/lock')}>
          <Banner kind="info" icon="hourglass-outline">A change applies {when(policy.pending.applyAt)}. Tap to see or cancel it.</Banner>
        </Pressable>
      )}

      <Button label="Block something" icon="add" loading={busy} onPress={() => setSheet(true)} />

      <SectionHead title="Active blocks" action={policy.blocks.length ? 'See all' : undefined} onAction={() => router.push('/blocks')} />
      {policy.blocks.length === 0 ? (
        <Card style={{ padding: space.lg }}>
          <Text style={st.muted}>Adult content, VPNs and SafeSearch are always on. Add a block for an app, a site or a time of day.</Text>
        </Card>
      ) : (
        <Card>
          {shown.map((b, i) => {
            const s = blockStatus(b, isLive(b.id), now);
            return (
              <Pressable key={b.id} onPress={() => router.push(`/blocks/${b.id}`)} accessibilityRole="button"
                style={({ pressed, hovered }: any) => [st.row, i < shown.length - 1 && st.divider, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={st.rowTitle} numberOfLines={1}>{b.name}</Text>
                  <Text style={st.muted} numberOfLines={1}>{describeSchedule(b)}</Text>
                </View>
                <StatusChip tone={s.tone} label={s.label} />
              </Pressable>
            );
          })}
        </Card>
      )}

      <View style={[st.pair, !wide && { flexDirection: 'column' }]}>
        {tries !== null && (
          <Pressable onPress={() => router.push('/insights')} accessibilityRole="button" style={({ pressed, hovered }: any) => [st.tile, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
            <Text style={st.tileLabel}>Today</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
              <Text style={st.big}>{tries}</Text>
              <Text style={st.muted}>blocked {tries === 1 ? 'try' : 'tries'}</Text>
            </View>
            <Text style={st.muted}>{tries === 0 ? 'A clean day so far.' : 'Each one was stopped.'}</Text>
          </Pressable>
        )}
        <Pressable onPress={() => router.push('/partner')} accessibilityRole="button" style={({ pressed, hovered }: any) => [st.tile, (pressed || hovered) && { backgroundColor: palette.cardRaised }]}>
          <Text style={st.tileLabel}>{state.watching ? 'Partner view' : 'Your partner'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={st.avatar}>
              {settings.token ? <Text style={st.avatarText}>{(settings.partnerName || 'P').slice(0, 1).toUpperCase()}</Text> : <Ionicons name="person-add-outline" size={20} color={palette.accent} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={st.rowTitle} numberOfLines={1}>{state.watching ? 'The people you support' : settings.token ? settings.partnerName || 'Your partner' : 'No partner yet'}</Text>
              <Text style={st.muted} numberOfLines={2}>{settings.token ? 'Approves every change that loosens a block' : 'Invite someone to approve your changes'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </View>
        </Pressable>
      </View>

      <Pressable onPress={() => router.push('/lock')} accessibilityRole="link" style={st.lockLink}>
        <Ionicons name="lock-closed-outline" size={14} color={palette.textMuted} />
        <Text style={st.lockText}>{lockLabel(lock)}</Text>
      </Pressable>

      <Text style={st.verse}>"Whatsoever is born of God overcometh the world."{'\n'}1 John 5:4</Text>
      {sheet && <BlockSheet onClose={() => setSheet(false)} add={add} />}
      {modal}
    </Screen>
  );
}

/** Blocked tries today: Android's private log or the desktop daemon (times and rule names only). */
async function triesToday(): Promise<number | null> {
  const day = new Date().toLocaleDateString('sv');
  const count = (events: { t: number }[]) => events.filter((e) => new Date(e.t).toLocaleDateString('sv') === day).length;
  if (android) return count(JSON.parse(NikaoLock.events() || '[]'));
  if (ios) return JSON.parse(NikaoLock.triesToday()).today ?? 0; // counted by the shield (Screen Time builds)
  if (HOSTED) return null;
  const r = await fetch('/local/stats', { method: 'POST' }).catch(() => null);
  return r?.ok ? count((await r.json()).events ?? []) : null;
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: space.sm },
  brand: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5, color: palette.text },
  greek: { fontFamily: fonts.serifItalic, fontSize: 18, color: palette.accent },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.accentSoft, borderWidth: 1, borderColor: 'rgba(52, 199, 123, 0.22)' },
  statusBad: { backgroundColor: palette.errorSoft, borderColor: 'rgba(229, 122, 110, 0.3)' },
  disc: { width: 52, height: 52, borderRadius: 26, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.4, color: palette.text },
  statusText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: palette.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md + 2 },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.border },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text, letterSpacing: -0.2 },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: palette.textSecondary },
  pair: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  tileLabel: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: palette.textMuted },
  big: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -1, color: palette.text, fontVariant: ['tabular-nums'] },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.cardRaised, borderWidth: 1, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bold, fontSize: 18, color: palette.accent },
  lockLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.sm },
  lockText: { fontFamily: fonts.medium, fontSize: 13, color: palette.textMuted },
  verse: { fontFamily: fonts.serifItalic, fontSize: 14, lineHeight: 22, color: palette.textMuted, textAlign: 'center', paddingTop: space.sm },
});
