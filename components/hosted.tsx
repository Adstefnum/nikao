// Hosted web app (services/hosted.ts): sign-in first, and a note on device-only screens.
import { ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Banner, Button, EmptyState, Eyebrow, Field, Header, Screen, Subtitle, Title } from '@/components/ui';
import { recheckAdmin } from '@/components/nav';
import { fonts, palette, space } from '@/constants/theme';
import { account, link } from '@/services/policy';
import { DEVICE_ONLY_NOTE, HOSTED } from '@/services/hosted';

/** Hosted: the app shows only for a signed-in account. Elsewhere: the children as they are. */
export function HostedGate({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(HOSTED ? null : true);
  useEffect(() => {
    if (HOSTED) account.get().then((a) => setSignedIn(!!a), () => setSignedIn(false));
  }, []);
  if (signedIn === null) return null;
  if (!signedIn) return <SignIn onDone={() => (recheckAdmin(), setSignedIn(true))} />;
  return <>{children}</>;
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);
  // Partner invite link (relay WhatsApps it): /app/partner?invite=…
  const invited = typeof location !== 'undefined' && /[?&]invite=/.test(location.search);
  const run = (f: () => Promise<unknown>) => async () => {
    setBusy(true);
    setError('');
    try {
      if ((await f()) !== undefined || (await account.get())) onDone();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  // Signed-out visitor: a clean welcome. The link code (from another device) is one tap away.
  return (
    <Screen
      footer={
        <>
          <Button label="Get started" loading={busy} onPress={run(account.create)} />
          {!showCode && <Button label="I have a link code" kind="ghost" onPress={() => setShowCode(true)} disabled={busy} />}
        </>
      }>
      <View style={st.wrap}>
        <Text style={st.wordmark}>νικάω</Text>
        <Eyebrow>to overcome · 1 John 5:4</Eyebrow>
        {invited ? (
          <>
            <Title center>You are invited as an accountability partner.</Title>
            <Subtitle center>Tap Get started to accept. You will see their check-ins (never the sites), approve their requests and get an alarm when they need a call.</Subtitle>
          </>
        ) : (
          <>
            <Title center>Set up once. Protected everywhere.</Title>
            <Subtitle center>Your setup, blocks, lock and partner follow you to every phone and computer.</Subtitle>
          </>
        )}
        <Banner kind="error">{error}</Banner>
        {showCode && (
          <>
            <Field label="Link code from another device" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} placeholder="xxxx.yyyy" />
            <Button label="Link" kind="secondary" disabled={!code.includes('.')} loading={busy} onPress={run(() => { const [id, key] = code.trim().split('.'); return link({ id, key }); })} />
          </>
        )}
      </View>
    </Screen>
  );
}

/** Hosted: a screen that only works on a device with Nikao installed. */
export function DeviceOnly({ title }: { title: string }) {
  return (
    <Screen header={<Header title={title} />}>
      <EmptyState icon="phone-portrait-outline" title="Only on your devices" detail={DEVICE_ONLY_NOTE} />
      <Button label="Devices and sync" kind="secondary" icon="laptop-outline" onPress={() => router.push('/devices')} />
    </Screen>
  );
}

const st = StyleSheet.create({
  wrap: { gap: space.md, paddingTop: space.xxl },
  wordmark: { fontFamily: fonts.serifItalic, fontSize: 40, color: palette.accent, textAlign: 'center' },
});
