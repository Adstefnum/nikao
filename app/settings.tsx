import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import NikaoLock from '@/modules/nikao-lock';
import { Screen, Section } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { fmtMin, when } from '@/services/format';
import { store, Settings as S } from '@/services/store';
import { isWatching } from '@/services/partner';
import { HOSTED } from '@/services/hosted';
import { installWindow } from '@/shared/engine.js';

const android = Platform.OS === 'android';

/** The lock in a few words, for a tile. */
const lockShort = (lock: any, partner: boolean) =>
  lock.type === 'none' ? 'Not locked'
  : lock.type === 'delay' ? `Waits ${fmtMin(lock.minutes)}`
  : lock.type === 'until' ? `Until ${when(lock.until)}`
  : lock.type === 'random' ? `${lock.length} random characters`
  // No partner: the person approves a change with a typed sentence, and it waits 24 hours.
  : partner ? 'Partner approves' : 'Waits 24 hours';

/** Everything you set once and rarely open again, as places with their state. Loosening lives behind Lock and Partner. */
export default function SettingsScreen() {
  const { policy, commit, modal } = usePolicy();
  const admin = useIsAdmin();
  const [s, setS] = useState<S | null>(null);
  const [watching, setWatching] = useState(false);
  const [layers, setLayers] = useState(0); // Android: protection layers that are on, of 5
  useFocusEffect(useCallback(() => {
    Promise.all([store.settings(), isWatching()]).then(([a, w]) => (setS(a), setWatching(w)));
    if (android) setLayers([NikaoLock.isBatteryUnrestricted(), NikaoLock.isAdminOn(), NikaoLock.isVpnOn(), NikaoLock.isNotifAccessOn(), NikaoLock.isServiceEnabled()].filter(Boolean).length);
  }, []));
  const open = (policy?.installsOpenUntil ?? 0) > Date.now();
  const go = (href: string) => () => router.push(href as any);

  return (
    <Screen hero>
      <Section>Accountability</Section>
      <View style={grid}>
        {watching
          ? <Tile small icons={['people-outline']} title="Partner view" lines={['The people you support']} onPress={go('/partner')} />
          : <Tile small icons={['people-outline']} tone={s?.token ? 'on' : 'off'} title="Partner" lines={[s?.token ? s.partnerName || 'Connected' : 'Not set']} onPress={go('/partner')} />}
        <Tile small icons={['lock-closed-outline']} tone={policy ? (policy.lock.type === 'none' ? 'off' : 'on') : undefined} title="Lock" lines={[policy ? lockShort(policy.lock, !!s?.token) : '']} onPress={go('/lock')} />
        <Tile small icons={['checkmark-done-outline']} title="Exceptions" lines={[s?.token ? 'Ask your partner' : 'You approve, 24 hours']} onPress={go('/exceptions')} />
        {android && <Tile small icons={['options-outline']} title="Edit setup" lines={['Voice, scriptures']} onPress={go('/onboarding')} />}
      </View>

      <Section>Protection</Section>
      <View style={grid}>
        {/* New apps need a 15-minute window, which opens through the lock; updates always work. */}
        {policy && <Tile small icons={['download-outline']} tone={open ? 'on' : undefined} title="Install an app" lines={[open ? `Open until ${new Date(policy.installsOpenUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Opens for 15 minutes']} onPress={open ? undefined : () => commit({ ...policy, installsOpenUntil: installWindow(policy) })} />}
        {android && <Tile small icons={['construct-outline']} tone={layers === 5 ? 'on' : 'warn'} title="Protection setup" lines={[`${layers} of 5 layers on`]} onPress={go('/protection')} />}
        <Tile small icons={['phone-portrait-outline']} title="Devices and sync" lines={['Phone, computer']} onPress={go('/devices')} />
      </View>

      {admin && (
        <>
          <Section>Admin</Section>
          <View style={grid}>
            <Tile small icons={['funnel-outline']} title="Content filters" lines={['Categories, lists']} onPress={go('/filters')} />
            <Tile small icons={['key-outline']} title="Admin panel" lines={['Requests, lists']} onPress={go('/admin')} />
            <Tile small icons={['bulb-outline']} title="Block suggestions" lines={['Review']} onPress={go('/admin-suggestions')} />
            {!HOSTED && <Tile small icons={['pulse-outline']} title="Safety agent" lines={['Check this device']} onPress={go('/safety')} />}
          </View>
        </>
      )}
      {modal}
    </Screen>
  );
}
