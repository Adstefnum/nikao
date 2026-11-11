import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Header, Screen, Section, type IconName } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { useA11yConsent } from '@/components/a11yconsent';
import { IosProtection } from '@/components/iossetup';
import { Tile, grid } from '@/components/tile';
import { palette, space, type } from '@/constants/theme';
import { apply } from '@/services/policy';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

type State = { a11y: boolean; battery: boolean; admin: boolean; vpn: boolean; notif: boolean };
const read = (): State => ({ a11y: NikaoLock.isServiceEnabled(), battery: NikaoLock.isBatteryUnrestricted(), admin: NikaoLock.isAdminOn(), vpn: NikaoLock.isVpnOn(), notif: NikaoLock.isNotifAccessOn() });

/**
 * Phone setup in one button. Android needs the user's tap for each permission, so
 * "Turn on protection" walks the steps in order (battery, uninstall protection, VPN, notifications, accessibility) and picks up the next one each time
 * the user comes back to Nikao. Accessibility goes last, because strict mode (turned
 * on at the end) closes the screens where the other switches live.
 */
// iOS has its own steps (Screen Time, DNS profile, Safari filter): components/iossetup.tsx.
export default function ProtectionScreen() {
  if (HOSTED) return <DeviceOnly title="Protection setup" />;
  return Platform.OS === 'ios' ? <IosProtection /> : <Protection />;
}

function Protection() {
  const { policy, commit, modal, error } = usePolicy();
  const [s, setS] = useState<State>(read);
  const running = useRef(false);
  const asked = useRef(''); // the state when the walk last opened a settings screen
  const a11y = useA11yConsent();

  const next = (st: State) => {
    if (!st.battery) return NikaoLock.requestBatteryUnrestricted();
    if (!st.admin) return NikaoLock.requestAdmin();
    // startVpn() is false while Android's consent dialog is up; true = on, keep going.
    if (!st.vpn && !NikaoLock.startVpn()) return;
    if (!st.notif) return NikaoLock.openNotifAccessSettings();
    if (!st.a11y) return a11y.open();
    running.current = false;
  };

  useFocusEffect(
    useCallback(() => {
      setS(read());
      apply(); // make sure the services have the latest policy
      const sub = AppState.addEventListener('change', (a) => {
        if (a !== 'active') return;
        setTimeout(() => {
          const st = read();
          setS(st);
          if (!running.current) return;
          // Back with nothing changed: the user left that step. Stop, or every return to Nikao opens Android settings again.
          const sig = JSON.stringify(st);
          if (sig === asked.current) return void (running.current = false);
          asked.current = sig;
          next(st);
        }, 500);
      });
      return () => sub.remove();
    }, []),
  );

  const done = s.a11y && s.battery && s.admin && s.vpn && s.notif;
  // All on: lock the door behind us (strict mode) and offer the "Block this" tile once.
  useEffect(() => {
    if (!done || !policy || policy.strict) return;
    commit({ ...policy, strict: true }).then(() => NikaoLock.addTile());
  }, [done, policy?.strict]);
  if (!policy) return null;

  const start = () => {
    running.current = true;
    const st = read();
    asked.current = JSON.stringify(st);
    next(st);
    setTimeout(() => setS(read()), 800);
  };

  const steps = [s.battery, s.admin, s.vpn, s.notif, s.a11y];
  const on = steps.filter(Boolean).length;

  return (
    <Screen header={<Header title="Protection setup" />}>
      <View style={st.hero}>
        <Text style={st.caption}>Protection layers on</Text>
        <Text style={st.count}>{on}<Text style={st.of}> of {steps.length}</Text></Text>
        {!done && <Button label="Turn on protection" onPress={start} />}
      </View>
      <Banner kind="error">{error}</Banner>

      {/* One tile a layer. A tile that is off turns its layer on; the light says the rest. */}
      <View style={grid}>
        <Layer ok={s.battery} icon="battery-charging-outline" title="Always running" onPress={() => NikaoLock.requestBatteryUnrestricted()} />
        <Layer ok={s.admin} icon="trash-bin-outline" title="Uninstall protection" onPress={() => NikaoLock.requestAdmin()} />
        <Layer ok={s.vpn} icon="git-network-outline" title="DNS filter" onPress={() => (NikaoLock.startVpn(), setTimeout(() => setS(read()), 800))} />
        <Layer ok={s.notif} icon="notifications-off-outline" title="Notification filter" onPress={() => NikaoLock.openNotifAccessSettings()} />
        <Layer ok={s.a11y} icon="shield-outline" title="Blocker" onPress={a11y.open} />
        {/* Android 13+ greys the blocker's switch until restricted settings are allowed in App info. */}
        {!s.a11y && <Tile small icons={['help-circle-outline']} title="Switch is grey?" lines={['Restricted settings']} onPress={() => NikaoLock.openAppInfo()} />}
      </View>

      {/* A line and more air: what follows is optional, not one of the five layers. */}
      <View style={st.rule} />
      <Section>Extra hold</Section>
      <View style={grid}>
        {/* Strict mode works through the blocker, so it waits for it: until then the tile says so and a tap starts the blocker step. Turning it off goes through the lock. */}
        <Tile small icons={['lock-closed-outline']} tone={policy.strict ? 'on' : 'off'} title="Strict mode" lines={[!s.a11y ? 'Turn on the Blocker first' : policy.strict ? 'On' : 'Tap to turn on']} onPress={s.a11y ? () => commit({ ...policy, strict: !policy.strict }) : a11y.open} />
        <Tile small icons={['infinite-outline']} title="Always-on VPN" lines={['Set it by hand']} onPress={() => NikaoLock.openVpnSettings()} />
        <Tile small icons={['add-circle-outline']} title="Quick tile" lines={['Add "Block this"']} onPress={() => NikaoLock.addTile()} />
      </View>
      {modal}
      {a11y.modal}
    </Screen>
  );
}

/** One protection layer: its light and its name. While it is off, a tap turns it on. */
const Layer = ({ ok, icon, title, onPress }: { ok: boolean; icon: IconName; title: string; onPress: () => void }) => (
  <Tile small icons={[icon]} tone={ok ? 'on' : 'warn'} title={title} lines={[ok ? 'On' : 'Tap to turn on']} onPress={ok ? undefined : onPress} />
);

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  count: { ...type.display, fontVariant: ['tabular-nums'], marginBottom: space.lg },
  of: { color: palette.textMuted },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.borderStrong, marginTop: space.xl, marginBottom: space.sm },
});
