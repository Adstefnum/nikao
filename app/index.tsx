import { useCallback, useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Fab, Screen } from '@/components/ui';
import { Seal } from '@/components/seal';
import { Bars, BarsGhost } from '@/components/bars';
import { usePolicy } from '@/components/lockgate';
import { when } from '@/services/format';
import { palette, radius, space, type } from '@/constants/theme';
import { ruleActive, compile } from '@/shared/engine.js';
import { store, Settings } from '@/services/store';
import { lastTry, load, save } from '@/services/policy';
import { HOSTED, DEVICE_ONLY_NOTE } from '@/services/hosted';
import { isWatching } from '@/services/partner';
import { panic } from '@/services/session';

const android = Platform.OS === 'android';
const ios = Platform.OS === 'ios'; // a phone like Android, not a computer with a daemon

export default function Home() {
  const { policy, modal, loadError } = usePolicy();
  const [tries, setTries] = useState<number | null>(null); // iPhone: today's count is all the shield keeps
  const [events, setEvents] = useState<Event[]>([]);
  const [shared, setShared] = useState<number | null>(null); // the relay's newest try across all devices
  const { height } = useWindowDimensions(); // a short phone gets a smaller emblem, so the list under it keeps its room
  const [hint, setHint] = useState(0); // taps on the panic button; each one shows the hint again for a moment
  useEffect(() => { if (!hint) return; const t = setTimeout(() => setHint(0), 2500); return () => clearTimeout(t); }, [hint]);
  const [gaps, setGaps] = useState<string[]>([]); // computer: failed safety checks
  const [state, setState] = useState<{ settings: Settings | null; active: boolean; a11y: boolean; battery: boolean; vpn: boolean; watching: boolean } | null>(null);
  // A deep link (block screen) can open on top of Home; Home's redirects must not replace it.
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => (setFocused(true), () => setFocused(false)), []));

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const [settings, session, watching] = await Promise.all([store.settings(), store.session(), isWatching()]);
        if (ios) setTries(JSON.parse(NikaoLock.triesToday()).today ?? 0); // counted by the shield (Screen Time builds)
        else blocked().then(setEvents, () => {});
        lastTry().then(setShared, () => setShared(null)); // ponytail: offline falls back to this device's own log
        // iOS: the Safari blocker stands in for Android's blocker service, the DNS profile for its VPN.
        const [dns, safari] = ios ? await Promise.all([NikaoLock.dnsStatus(), NikaoLock.isContentBlockerOn()]).catch(() => [{ enabled: false }, false] as const) : [null, false];
        const off = android ? !(NikaoLock.isServiceEnabled() && NikaoLock.isBatteryUnrestricted() && NikaoLock.isVpnOn()) : ios && !(dns?.enabled && safari);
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
  const { a11y, battery, vpn } = state;

  const now = Date.now();
  const rules = new Map(compile(policy).rules.map((r: any) => [r.id, r]));
  const isLive = (id: string) => { const r: any = rules.get(id); return !!r && ruleActive(r, now); };
  const liveCount = policy.blocks.filter((b) => isLive(b.id)).length;
  // The emblem opens protection setup (the partner lives there too).
  const fix = android || ios ? () => router.push('/protection') : undefined;

  // The figure: time since the last blocked try on any device. Before the first try a count stands in.
  // The relay's value wins (all devices, iPhone included). This device's log only when the relay can't be reached
  // or has no try yet (it keeps them from Dec 2026 on).
  const last = shared || events.reduce((m, e) => Math.max(m, e.t), 0);
  const figure: [string | number, string][] = last ? clean(now - last) : tries !== null ? [[tries, tries === 1 ? ' try' : ' tries']] : [[liveCount, liveCount === 1 ? ' block' : ' blocks']];
  // Rule names and counts only, as on Insights.
  const top = Object.entries(events.filter((e) => e.t >= now - 7 * 86_400_000).reduce<Record<string, number>>((m, e) => ((m[e.rule] = (m[e.rule] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <Screen
      fab={!HOSTED && (
        // The panic button: locks the phone for the cooldown and tells the partner, as a tag tap does.
        // Hold starts it; a tap only says so, so a stray touch cannot lock the phone.
        <>
          <Fab label="Panic: hold to lock now and alert my partner" onPress={() => setHint((n) => n + 1)} onLongPress={() => { panic.armed = true; router.push('/sos'); }}>
            <Image source={require('@/assets/emblem/glyph-sword.png')} style={st.fabArt} />
          </Fab>
          {hint > 0 && <View style={st.hint} accessibilityLiveRegion="polite"><Text style={st.hintText}>Hold to lock and alert your partner</Text></View>}
        </>
      )}
      // The hero stays put; only the list under it scrolls.
      header={
        <>
          {/* How long since the last try, and the emblem. Its light is the state of protection. */}
          <Pressable disabled={!fix} onPress={fix} accessibilityRole={fix ? 'button' : undefined} accessibilityHint={fix ? 'Opens protection setup' : undefined} style={({ pressed }) => [st.hero, pressed && { opacity: 0.85 }]}>
            <Text style={st.caption}>{last ? 'Clean for' : tries !== null ? 'Stopped today' : 'Running now'}</Text>
            <Text style={st.count}>{figure.map(([n, u], i) => <Text key={u}>{i > 0 && ' '}{n}<Text style={st.unit}>{u}</Text></Text>)}</Text>
            <View style={st.seal}><Seal size={Math.min(400, Math.max(220, height * 0.44))} ok={a11y && battery && vpn && gaps.length === 0} /></View>
          </Pressable>
          {/* iPhone keeps no log of tries, so it has no list. */}
          {!ios && <Text style={st.topCaption}>Blocked this week</Text>}
        </>
      }>
      {/* ponytail: Screen pads 112 under the content for the button; the list ends at the panel edge, so take most of it back. */}
      {!ios && <View style={st.list}>{top.length ? <Bars items={top} /> : <BarsGhost />}</View>}

      {HOSTED && <Banner kind="info" icon="phone-portrait-outline">{DEVICE_ONLY_NOTE} Changes made here reach every device on your account.</Banner>}
      {policy.pending && (
        <Pressable onPress={() => router.push('/lock')}>
          <Banner kind="info" icon="hourglass-outline">A change applies {when(policy.pending.applyAt)}. Tap to see or cancel it.</Banner>
        </Pressable>
      )}

      {modal}
    </Screen>
  );
}

type Event = { t: number; rule: string };

/** Blocked tries: Android's private log or the desktop daemon (times and rule names only). */
async function blocked(): Promise<Event[]> {
  if (android) return JSON.parse(NikaoLock.events() || '[]');
  if (HOSTED) return [];
  const r = await fetch('/local/stats', { method: 'POST' }).catch(() => null);
  return r?.ok ? (await r.json()).events ?? [] : [];
}

/** The two largest units of a duration: 2d 4h, 4h 12m, 12m. */
function clean(ms: number): [number, string][] {
  const min = Math.floor(ms / 60_000), d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? [[d, 'd'], [h, 'h']] : h ? [[h, 'h'], [m, 'm']] : [[m, 'm']];
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: space.xl + space.lg, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, marginTop: space.xs, fontVariant: ['tabular-nums'] },
  unit: { color: palette.textMuted },
  seal: { marginTop: space.xl },
  topCaption: { ...type.caption, paddingHorizontal: space.xl, paddingBottom: space.xs },
  list: { marginBottom: -96 },
  fabArt: { width: 54, height: 54 },
  hint: { position: 'absolute', right: space.xl + 72 + space.md, bottom: space.xl + 14, height: 44, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: palette.cardRaised, borderWidth: 1, borderColor: palette.borderStrong },
  hintText: { ...type.detail, color: palette.text },
});
