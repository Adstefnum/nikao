import { useCallback, useState } from 'react';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { Body, Button, Screen, Title } from '@/components/ui';
import { store, Settings } from '@/services/store';
import NikaoLock from '@/modules/nikao-lock';

export default function Home() {
  const [state, setState] = useState<{ settings: Settings | null; active: boolean; lockOn: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const [settings, session] = await Promise.all([store.settings(), store.session()]);
        setState({
          settings,
          active: !!session && session.until > Date.now(),
          lockOn: NikaoLock.isServiceEnabled() && NikaoLock.isBatteryUnrestricted(),
        });
      })();
    }, []),
  );

  if (!state) return null;
  if (!state.settings) return <Redirect href="/onboarding" />;
  if (state.active) return <Redirect href="/sos" />;

  return (
    <Screen>
      <Title>Nikao</Title>
      <Body muted>Whatsoever is born of God overcometh the world. — 1 John 5:4</Body>
      <Body>
        Tap any of your Nikao tags when it hits. {state.settings.partnerName} hears from you straight away, and
        you get {state.settings.cooldownMin} minutes to let it pass.
      </Body>
      {!state.lockOn && (
        <>
          <Body>⚠️ The cooldown lock is off or could be stopped by your battery saver, so you could leave the cooldown screen.</Body>
          <Button label="Fix it" onPress={() => router.push('/onboarding?step=permissions')} />
        </>
      )}
      <Button label="Program tags" kind="secondary" onPress={() => router.push('/tags')} />
      <Button label="Test run (30 seconds)" kind="secondary" onPress={() => router.push('/sos?test=1')} />
      <Button label="Edit setup" kind="secondary" onPress={() => router.push('/onboarding')} />
    </Screen>
  );
}
