// iOS versions of the protection setup and the onboarding permission step.
// iOS has no accessibility blocker or VPN consent dialog; it has Screen Time
// (FamilyControls), a DNS-over-HTTPS profile and a Safari content blocker.
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Body, Button, Card, Header, Screen, Section, Subtitle, Title, Toggle } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { fonts, palette, space } from '@/constants/theme';
import Constants from 'expo-constants';
import { apply } from '@/services/policy';

// Builds without Apple's FamilyControls approval: DNS filter and Safari blocker only.
const SCREEN_TIME = Constants.expoConfig?.extra?.screenTime !== false;

type IosState = { screenTime: boolean; dns: { saved: boolean; enabled: boolean }; safari: boolean; apps: number; bypass: string[] };

async function readIos(): Promise<IosState> {
  const [dns, safari] = await Promise.all([NikaoLock.dnsStatus(), NikaoLock.isContentBlockerOn()]);
  return { screenTime: SCREEN_TIME && NikaoLock.isServiceEnabled(), dns, safari, apps: NikaoLock.shieldCount(), bypass: NikaoLock.bypassApps() };
}

/** Re-reads the state on focus and each time the user comes back from Settings. */
function useIosState() {
  const [s, setS] = useState<IosState>({ screenTime: false, dns: { saved: false, enabled: false }, safari: false, apps: 0, bypass: [] });
  const refresh = useCallback(() => readIos().then(setS, () => {}), []);
  useFocusEffect(
    useCallback(() => {
      refresh();
      const sub = AppState.addEventListener('change', (a) => a === 'active' && setTimeout(refresh, 500));
      return () => sub.remove();
    }, [refresh]),
  );
  return { s, refresh };
}

const DNS_PATH = 'Open Settings → General → VPN & Device Management → DNS, and select Nikao.';
const SAFARI_PATH = 'Open Settings → Apps → Safari → Extensions → Nikao, switch it on and allow it in Private Browsing.';

async function turnOnScreenTime(refresh: () => void) {
  if (await NikaoLock.requestScreenTime()) await apply();
  refresh();
}

/** iOS protection setup (app/protection.tsx renders this on iOS). */
export function IosProtection() {
  const { policy, commit, modal, error } = usePolicy();
  const { s, refresh } = useIosState();
  const done = (s.screenTime || !SCREEN_TIME) && s.dns.enabled && s.safari && !s.bypass.length;

  useEffect(() => {
    apply(); // make sure Screen Time, DNS and Safari have the latest policy
  }, []);
  // All on: strict mode, which stops iOS from deleting Nikao.
  useEffect(() => {
    if (!SCREEN_TIME || !done || !policy || policy.strict) return;
    commit({ ...policy, strict: true });
  }, [done, policy?.strict]);
  if (!policy) return null;

  return (
    <Screen header={<Header title="Protection setup" />}>
      <Banner kind="error">{error}</Banner>
      {done ? (
        <Banner kind="success" icon="shield-checkmark">Protection is on. Adult sites, VPNs and proxies are blocked in every app, and Safari checks every address.</Banner>
      ) : (
        <Card style={{ padding: space.lg, gap: space.md }}>
          <Body>iPhone and iPad need these steps. Do each one, then come back. The marks turn green by themselves.</Body>
        </Card>
      )}
      {SCREEN_TIME && <IosStep
        ok={s.screenTime}
        title="Screen Time access"
        detail="Lets Nikao use Apple's adult filter, block the sites you chose, shield apps and stop itself being deleted."
        action={{ label: 'Allow Screen Time', onPress: () => turnOnScreenTime(refresh) }}
      />}
      <IosStep
        ok={s.dns.enabled}
        title="DNS filter"
        detail={s.dns.saved ? DNS_PATH : 'Filters adult sites, VPNs and proxies for every app with encrypted DNS. Tap Add, allow it, then select it in Settings.'}
        action={s.dns.saved ? { label: 'Open Settings', onPress: () => NikaoLock.openSettings() } : { label: 'Add DNS filter', onPress: () => (NikaoLock.startVpn(), setTimeout(refresh, 1500)) }}
      />
      <IosStep ok={s.safari} title="Safari filter" detail={`Blocks pages and searches with blocked words. ${SAFARI_PATH}`} action={{ label: 'Open Settings', onPress: () => NikaoLock.openSettings() }} />

      {/* iOS cannot block an app by id, only hide it; a browser with a VPN inside, or a VPN app, gets around the DNS filter. */}
      <IosStep
        ok={!s.bypass.length}
        title="Other browsers and VPN apps"
        detail={s.bypass.length
          ? `Delete these apps: ${s.bypass.join(', ')}. For each one: swipe down on the home screen, type its name, hold its icon, tap Delete App. Safari and Chrome stay.`
          : 'None found. Safari and Chrome are the browsers Nikao filters, and new apps need an install window.'}
        action={{ label: 'Check again', onPress: refresh }}
      />

      {SCREEN_TIME && <>

      <Section>Apps</Section>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <Body muted>{s.apps ? `${s.apps} apps, categories or sites shielded. ` : ''}Pick apps to shield. Also pick any other browser or VPN app that the step above did not find. You can add more later, but not remove them here.</Body>
        <Button label="Choose apps to block" kind="secondary" icon="apps-outline" disabled={!s.screenTime} onPress={() => NikaoLock.pickApps().then(refresh)} />
      </Card>

      <Section>Strict mode</Section>
      <Card>
        <Toggle
          title="Strict mode"
          detail="iOS will not delete Nikao while this is on. Turns on by itself when setup is done."
          value={policy.strict}
          disabled={!s.screenTime}
          onChange={(strict) => commit({ ...policy, strict })}
          last
        />
      </Card>
      </>}
      {modal}
    </Screen>
  );
}

/** iOS onboarding permission step (app/onboarding.tsx renders this on iOS). */
export function IosPermissionsStep({ next, header }: { next: () => void; header: ReactNode }) {
  const { s, refresh } = useIosState();
  return (
    <Screen header={header} footer={<Button label="Finish setup" onPress={next} disabled={SCREEN_TIME ? !s.screenTime : !s.dns.saved} />}>
      <Title>Turn on the lock.</Title>
      <Subtitle>
        Nikao uses Apple's Screen Time to block adult sites and the apps you choose. Apple keeps what you do private: Nikao
        never sees your browsing.
      </Subtitle>
      {SCREEN_TIME && <IosStep
        ok={s.screenTime}
        title="Screen Time access"
        detail="Tap Allow, then Continue on Apple's screen."
        action={{ label: 'Allow Screen Time', onPress: () => turnOnScreenTime(refresh) }}
      />}
      <IosStep
        ok={s.dns.enabled}
        title="DNS filter (recommended)"
        detail={s.dns.saved ? DNS_PATH : 'Blocks adult sites in every app, not only Safari.'}
        action={s.dns.saved ? { label: 'Open Settings', onPress: () => NikaoLock.openSettings() } : { label: 'Add DNS filter', onPress: () => (NikaoLock.startVpn(), setTimeout(refresh, 1500)) }}
      />
    </Screen>
  );
}

function IosStep({ ok, title, detail, action }: { ok: boolean; title: string; detail: string; action: { label: string; onPress: () => void } }) {
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={st.head}>
        <View style={[st.badge, { backgroundColor: ok ? palette.success : palette.error }]}>
          <Ionicons name={ok ? 'checkmark' : 'close'} size={16} color={palette.onAccent} />
        </View>
        <Text style={st.title}>{title}</Text>
      </View>
      <Body muted>{detail}</Body>
      {!ok && <Button label={action.label} kind="secondary" onPress={action.onPress} />}
    </Card>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: palette.text },
});
