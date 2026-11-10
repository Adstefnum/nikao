import { useCallback, useState } from 'react';
import { Platform, Text, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Header, Row, Screen, Section } from '@/components/ui';
import { usePolicy } from '@/components/lockgate';
import { useIsAdmin } from '@/components/nav';
import { fonts, palette, space } from '@/constants/theme';
import { lockLabel } from '@/services/format';
import { store, Settings as S } from '@/services/store';
import { isWatching } from '@/services/partner';
import { HOSTED } from '@/services/hosted';

const android = Platform.OS === 'android';

/** Everything you set once and rarely open again. Loosening lives behind Lock and Partner. */
export default function SettingsScreen() {
  const { policy } = usePolicy();
  const admin = useIsAdmin();
  const [s, setS] = useState<S | null>(null);
  const [watching, setWatching] = useState(false);
  useFocusEffect(useCallback(() => void Promise.all([store.settings(), isWatching()]).then(([a, w]) => (setS(a), setWatching(w))), []));
  const go = (href: string) => () => router.push(href as any);

  return (
    <Screen header={<Header title="Settings" />}>
      <Section>Accountability</Section>
      <Card>
        <Row icon="people-outline" title={watching ? 'Partner view' : 'Partner'} detail={watching ? 'The people you support' : s?.token ? `${s.partnerName || 'Your partner'} approves your changes` : 'Invite someone to approve your changes'} onPress={go('/partner')} />
        <Row icon="lock-closed-outline" title="Lock" detail={policy ? lockLabel(policy.lock) : 'Who approves loosening'} onPress={go('/lock')} />
        <Row icon="checkmark-done-outline" title="Ask for an exception" detail="A site or word you need: your partner decides" onPress={go('/exceptions')} last={!android} />
        {android && <Row icon="options-outline" title="Edit setup" detail="Partner, voice, scriptures, length" onPress={go('/onboarding')} last />}
      </Card>

      <Section>Protection</Section>
      <Card>
        <Row icon="funnel-outline" title="Content filters" detail="Always on: adult, VPNs, SafeSearch, install guard" onPress={go('/filters')} />
        {android && <Row icon="construct-outline" title="Protection setup" detail="Blocker, DNS filter, strict mode" onPress={go('/protection')} />}
        <Row icon="phone-portrait-outline" title="Devices and sync" detail="Computer, iPhone, router, other browsers" onPress={go('/devices')} last />
      </Card>

      {admin && (
        <>
          <Section>Admin</Section>
          <Card>
            <Row icon="key-outline" title="Admin panel" detail="Requests, global lists, block lists" onPress={go('/admin')} />
            <Row icon="bulb-outline" title="Block suggestions" detail="Review items users suggest" onPress={go('/admin-suggestions')} last={HOSTED} />
            {!HOSTED && <Row icon="pulse-outline" title="Safety agent" detail="Check this device for gaps" onPress={go('/safety')} last />}
          </Card>
        </>
      )}
      <Text style={st.foot}>Easy to block. Hard to unblock.</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  foot: { fontFamily: fonts.regular, fontSize: 13, color: palette.textMuted, textAlign: 'center', marginTop: space.lg },
});
