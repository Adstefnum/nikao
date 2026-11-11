import { useCallback, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import type { IconName } from '@/components/ui';
import { useA11yConsent } from '@/components/a11yconsent';
import { Tile, grid } from '@/components/tile';
import { apply } from '@/services/policy';

export type Layers = { a11y: boolean; battery: boolean; admin: boolean; vpn: boolean; notif: boolean };
const read = (): Layers => ({ a11y: NikaoLock.isServiceEnabled(), battery: NikaoLock.isBatteryUnrestricted(), admin: NikaoLock.isAdminOn(), vpn: NikaoLock.isVpnOn(), notif: NikaoLock.isNotifAccessOn() });

/**
 * Android's protection layers, and the walk that turns them on. Android needs the user's tap for each
 * permission, so `start` walks the steps in order (battery, uninstall protection, VPN, notifications,
 * accessibility) and picks up the next one each time the user comes back to Nikao. Accessibility goes
 * last, because strict mode (turned on at the end) closes the screens where the other switches live.
 */
export function useLayers() {
  const [s, setS] = useState<Layers>(read);
  const running = useRef(false);
  const asked = useRef(''); // the state when the walk last opened a settings screen
  const a11y = useA11yConsent();
  const refresh = () => setTimeout(() => setS(read()), 800);

  const next = (st: Layers) => {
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

  const start = () => {
    running.current = true;
    const st = read();
    asked.current = JSON.stringify(st);
    next(st);
    refresh();
  };
  const steps = [s.battery, s.admin, s.vpn, s.notif, s.a11y];
  return { s, a11y, start, refresh, total: steps.length, on: steps.filter(Boolean).length, done: steps.every(Boolean) };
}

/** One tile a layer. A tile that is off turns its layer on; the light says the rest. */
export function LayerTiles({ s, a11y, refresh }: Pick<ReturnType<typeof useLayers>, 's' | 'a11y' | 'refresh'>) {
  return (
    <View style={grid}>
      <Layer ok={s.battery} icon="battery-charging-outline" title="Always running" onPress={() => NikaoLock.requestBatteryUnrestricted()} />
      <Layer ok={s.admin} icon="trash-bin-outline" title="Uninstall protection" onPress={() => NikaoLock.requestAdmin()} />
      <Layer ok={s.vpn} icon="git-network-outline" title="DNS filter" onPress={() => (NikaoLock.startVpn(), refresh())} />
      <Layer ok={s.notif} icon="notifications-off-outline" title="Notification filter" onPress={() => NikaoLock.openNotifAccessSettings()} />
      <Layer ok={s.a11y} icon="shield-outline" title="Blocker" onPress={a11y.open} />
      {/* Some phones (Android 13+) grey the blocker's switch until restricted settings are allowed in App info. */}
      {!s.a11y && <Tile small icons={['help-circle-outline']} title="Switch is grey?" lines={['Restricted settings']} onPress={() => NikaoLock.openAppInfo()} />}
    </View>
  );
}

const Layer = ({ ok, icon, title, onPress }: { ok: boolean; icon: IconName; title: string; onPress: () => void }) => (
  <Tile small icons={[icon]} tone={ok ? 'on' : 'warn'} title={title} lines={[ok ? 'On' : 'Tap to turn on']} onPress={ok ? undefined : onPress} />
);
