import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Body, Button, Card, Header, Screen, Section, Toggle } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { useA11yConsent } from '@/components/a11yconsent';
import { IosProtection } from '@/components/iossetup';
import { fonts, palette, space } from '@/constants/theme';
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
          if (running.current) next(st);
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
    next(read());
    setTimeout(() => setS(read()), 800);
  };

  return (
    <Screen header={<Header title="Protection setup" />}>
      <Banner kind="error">{error}</Banner>
      {done ? (
        <Banner kind="success" icon="shield-checkmark">Protection is on. Adult sites, VPNs, proxies and new browsers are blocked, with HaGeZi's lists kept up to date.</Banner>
      ) : (
        <Card style={{ padding: space.lg, gap: space.md }}>
          <Body>Android asks you to allow five things. Tap the button, allow each one, and come back. Nikao moves to the next step by itself.</Body>
          <Button label="Turn on protection" icon="shield-checkmark-outline" onPress={start} />
        </Card>
      )}
      <Step ok={s.battery} title="Always running" detail="Battery saver can't stop the blocker or the DNS filter." onPress={() => NikaoLock.requestBatteryUnrestricted()} />
      <Step ok={s.admin} title="Uninstall protection" detail="Android won't uninstall Nikao while this is on. Tap Activate." onPress={() => NikaoLock.requestAdmin()} />
      <Step ok={s.vpn} title="DNS filter" detail="Nikao's own VPN filters DNS for every app. Only DNS goes through it, not your traffic." onPress={() => (NikaoLock.startVpn(), setTimeout(() => setS(read()), 800))} />
      <Step ok={s.notif} title="Notification filter" detail="Removes notifications from blocked apps and ones with blocked words in them. Find Nikao and switch it on." onPress={() => NikaoLock.openNotifAccessSettings()} />
      <Step
        ok={s.a11y}
        title="Blocker"
        detail="Find Nikao blocker and switch it on. If it already shows on, switch it off and on again (Android stops it after a crash). If the switch is grey (Android 13+), open App info → ⋮ → Allow restricted settings, then try again."
        onPress={a11y.open}
        extra={!s.a11y ? { label: 'App info (restricted settings)', onPress: () => NikaoLock.openAppInfo() } : undefined}
      />

      <Section>Extra hold</Section>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <Body muted>VPN settings → gear next to Nikao → Always-on VPN and Block connections without VPN. Android only lets you switch these on by hand.</Body>
        <Button label="Open VPN settings" kind="secondary" onPress={() => NikaoLock.openVpnSettings()} />
        <Button label='Add the "Block this" tile' kind="ghost" icon="add-circle-outline" onPress={() => NikaoLock.addTile()} />
      </Card>

      <Section>Strict mode</Section>
      <Card>
        <Toggle
          title="Strict mode"
          detail="Closes Settings screens that could turn Nikao off: its app info and uninstall, the accessibility switch, VPN, Private DNS, developer options and safe mode. Turns on by itself when setup is done."
          value={policy.strict}
          disabled={!s.a11y}
          onChange={(strict) => commit({ ...policy, strict })}
          last
        />
      </Card>
      {modal}
      {a11y.modal}
    </Screen>
  );
}

function Step({ ok, title, detail, onPress, extra }: { ok: boolean; title: string; detail: string; onPress: () => void; extra?: { label: string; onPress: () => void } }) {
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={st.head}>
        <View style={[st.badge, { backgroundColor: ok ? palette.success : palette.error }]}>
          <Ionicons name={ok ? 'checkmark' : 'close'} size={16} color={palette.onAccent} />
        </View>
        <Text style={st.title}>{title}</Text>
        {!ok && <Text style={st.fix} onPress={onPress}>Fix</Text>}
      </View>
      <Body muted>{detail}</Body>
      {extra && <Button label={extra.label} kind="ghost" onPress={extra.onPress} />}
    </Card>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: palette.text },
  fix: { fontFamily: fonts.semibold, fontSize: 15, color: palette.accent, padding: space.xs },
});
