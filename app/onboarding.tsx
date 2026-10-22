import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import NikaoLock from '@/modules/nikao-lock';
import { Body, Button, ErrorText, Input, Screen, Title } from '@/components/ui';
import { CONFESSIONS } from '@/constants/confessions';
import { fonts, palette } from '@/constants/theme';
import { relay } from '@/services/relay';
import { Settings, store } from '@/services/store';

const STEPS = ['name', 'partner', 'voice', 'confessions', 'length', 'permissions'] as const;
const MAX_VOICE_MS = 120_000;

const EMPTY: Settings = {
  name: '',
  partnerName: '',
  partnerPhone: '',
  token: '',
  voiceUri: null,
  confessionIds: CONFESSIONS.map((c) => c.id),
  cooldownMin: 15,
};

export default function Onboarding() {
  const params = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState(Math.max(0, STEPS.indexOf(params.step as any)));
  const [s, setS] = useState<Settings>(EMPTY);
  const update = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    store.settings().then((saved) => saved && setS(saved));
  }, []);

  const next = async () => {
    if (step < STEPS.length - 1) return setStep(step + 1);
    await store.saveSettings(s);
    router.replace(params.step ? '/' : '/tags?onboarding=1');
  };
  const back = step > 0 ? () => setStep(step - 1) : undefined;
  const props = { s, update, next, back };

  switch (STEPS[step]) {
    case 'name': return <NameStep {...props} />;
    case 'partner': return <PartnerStep {...props} />;
    case 'voice': return <VoiceStep {...props} />;
    case 'confessions': return <ConfessionsStep {...props} />;
    case 'length': return <LengthStep {...props} />;
    case 'permissions': return <PermissionsStep {...props} />;
  }
}

type StepProps = { s: Settings; update: (p: Partial<Settings>) => void; next: () => void; back?: () => void };

function Nav({ next, back, canNext = true, label = 'Next' }: Pick<StepProps, 'next' | 'back'> & { canNext?: boolean; label?: string }) {
  return (
    <View style={{ gap: 12, marginTop: 'auto' }}>
      <Button label={label} onPress={next} disabled={!canNext} />
      {back && <Button label="Back" kind="secondary" onPress={back} />}
    </View>
  );
}

function NameStep({ s, update, next, back }: StepProps) {
  return (
    <Screen>
      <Title>Nikao</Title>
      <Body>
        νικάω, "to overcome." When the urge hits, you tap a tag. Nothing to decide, nothing to remember. You set it
        all up now, while you're calm.
      </Body>
      <Body muted>What's your first name? Your partner will see it.</Body>
      <Input value={s.name} onChangeText={(name) => update({ name })} placeholder="First name" autoFocus />
      <Nav next={next} back={back} canNext={!!s.name.trim()} />
    </Screen>
  );
}

function PartnerStep({ s, update, next, back }: StepProps) {
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [nonce, setNonce] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const phone = s.partnerPhone.replace(/[\s-]/g, '');
  const phoneOk = /^\+\d{8,15}$/.test(phone);
  const verified = !!s.token && !sentTo; // editing the number clears the token

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e: any) { setError(e.message ?? 'Something went wrong'); }
    setBusy(false);
  };

  const sendCode = () =>
    run(async () => {
      const r = await relay.startPartner(s.name.trim(), s.partnerName.trim(), phone);
      setNonce(r.nonce);
      setSentTo(phone);
    });
  const verify = () =>
    run(async () => {
      const { token } = await relay.verifyPartner(nonce, code.trim());
      update({ partnerPhone: phone, token });
      setSentTo('');
    });

  return (
    <Screen>
      <Title>Your accountability partner</Title>
      <Body>
        When you tap a tag, they get a WhatsApp message straight away: "{s.name || 'You'} is having a rough moment.
        Please call them if you can." No confirmation step, ever.
      </Body>
      <Body muted>Talk to them first. They agree once, now, by giving you the code we send them.</Body>
      <Input value={s.partnerName} onChangeText={(partnerName) => update({ partnerName })} placeholder="Their name" />
      <Input
        value={s.partnerPhone}
        onChangeText={(partnerPhone) => update({ partnerPhone, token: '' })}
        placeholder="WhatsApp number, e.g. +370 612 34567"
        keyboardType="phone-pad"
      />
      {verified ? (
        <Body>✓ {s.partnerName} has agreed.</Body>
      ) : sentTo ? (
        <>
          <Body muted>Code sent to {sentTo} on WhatsApp. Ask {s.partnerName} for it.</Body>
          <Input value={code} onChangeText={setCode} placeholder="6-digit code" keyboardType="number-pad" maxLength={6} />
          <Button label="Confirm code" onPress={verify} disabled={busy || code.trim().length !== 6} />
          <Button label="Send again" kind="secondary" onPress={sendCode} disabled={busy} />
        </>
      ) : (
        <Button label="Send them a code" onPress={sendCode} disabled={busy || !phoneOk || !s.partnerName.trim()} />
      )}
      <ErrorText>{error}</ErrorText>
      <Nav next={next} back={back} canNext={verified} />
    </Screen>
  );
}

function VoiceStep({ s, update, next, back }: StepProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder, 250);
  const player = useAudioPlayer(s.voiceUri);
  const [error, setError] = useState('');

  const start = async () => {
    setError('');
    if (!(await requestRecordingPermissionsAsync()).granted) return setError('Nikao needs the microphone to record this.');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stop = async () => {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (!recorder.uri) return;
    // New filename each time so the player reloads; drop the previous take.
    const dest = `${FileSystem.documentDirectory}voice-${Date.now()}.m4a`;
    await FileSystem.copyAsync({ from: recorder.uri, to: dest });
    if (s.voiceUri) await FileSystem.deleteAsync(s.voiceUri, { idempotent: true });
    update({ voiceUri: dest });
  };

  useEffect(() => {
    if (rec.isRecording && rec.durationMillis >= MAX_VOICE_MS) stop();
  }, [rec.durationMillis]);

  const secs = Math.floor(rec.durationMillis / 1000);
  return (
    <Screen>
      <Title>A message from you, to you</Title>
      <Body>
        Record what you need to hear in that moment: why you made this commitment, who you are, what you'll lose. It
        plays automatically every time you tap.
      </Body>
      <Body muted>Up to 2 minutes.</Body>
      {rec.isRecording ? (
        <Button label={`Stop  ·  ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`} onPress={stop} />
      ) : (
        <Button label={s.voiceUri ? 'Record again' : 'Start recording'} onPress={start} kind={s.voiceUri ? 'secondary' : 'primary'} />
      )}
      {s.voiceUri && !rec.isRecording && (
        <Button label="Listen back" kind="secondary" onPress={() => { player.seekTo(0); player.play(); }} />
      )}
      <ErrorText>{error}</ErrorText>
      <Nav next={next} back={back} canNext={!!s.voiceUri && !rec.isRecording} />
    </Screen>
  );
}

function ConfessionsStep({ s, update, next, back }: StepProps) {
  const toggle = (id: string) =>
    update({
      confessionIds: s.confessionIds.includes(id) ? s.confessionIds.filter((x) => x !== id) : [...s.confessionIds, id],
    });
  return (
    <Screen>
      <Title>Who you are</Title>
      <Body muted>These rotate on your cooldown screen. Keep the ones that speak to you.</Body>
      {CONFESSIONS.map((c) => {
        const on = s.confessionIds.includes(c.id);
        return (
          <Pressable
            key={c.id}
            onPress={() => toggle(c.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[st.card, on && st.cardOn]}
          >
            <Text style={st.ref}>{on ? '✓ ' : ''}{c.ref}</Text>
            <Text style={st.confession}>{c.confession}</Text>
          </Pressable>
        );
      })}
      <Nav next={next} back={back} canNext={s.confessionIds.length > 0} />
    </Screen>
  );
}

function LengthStep({ s, update, next, back }: StepProps) {
  return (
    <Screen>
      <Title>How long is the cooldown?</Title>
      <Body muted>
        You can't leave the cooldown screen until it ends, except to call your partner or emergency services. Locking
        is capped at 60 minutes a day.
      </Body>
      {[10, 15, 20].map((m) => (
        <Pressable
          key={m}
          onPress={() => update({ cooldownMin: m })}
          accessibilityRole="radio"
          accessibilityState={{ selected: s.cooldownMin === m }}
          style={[st.card, s.cooldownMin === m && st.cardOn]}
        >
          <Text style={st.confession}>{m} minutes{m === 15 ? ' (recommended)' : ''}</Text>
        </Pressable>
      ))}
      <Nav next={next} back={back} />
    </Screen>
  );
}

// Phone makers' own battery killers sit outside Android's battery exemption; no API
// reaches them, so we point at the right screen. ponytail: menu paths drift per OS version.
const OEM_BATTERY_TIP: Record<string, string> = {
  samsung: 'Settings → Battery → Background usage limits → Never sleeping apps → add Nikao.',
  xiaomi: 'App info → Autostart: on. Then Battery saver → No restrictions.',
  redmi: 'App info → Autostart: on. Then Battery saver → No restrictions.',
  poco: 'App info → Autostart: on. Then Battery saver → No restrictions.',
  oppo: 'App info → Battery usage → allow background activity and auto launch.',
  realme: 'App info → Battery usage → allow background activity and auto launch.',
  oneplus: 'App info → Battery usage → allow background activity and auto launch.',
  huawei: 'Settings → Battery → App launch → Nikao → Manage manually, all switches on.',
  honor: 'Settings → Battery → App launch → Nikao → Manage manually, all switches on.',
  vivo: 'Settings → Battery → Background power consumption → Nikao → allow.',
};

function PermissionsStep({ next, back }: StepProps) {
  const check = () => ({ service: NikaoLock.isServiceEnabled(), battery: NikaoLock.isBatteryUnrestricted() });
  const [ok, setOk] = useState(check);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setOk(check()));
    return () => sub.remove();
  }, []);
  const restricted = Platform.OS === 'android' && Number(Platform.Version) >= 33;
  const brand = String((Platform.constants as any).Manufacturer ?? '').toLowerCase();
  const oemTip = OEM_BATTERY_TIP[brand];

  return (
    <Screen>
      <Title>Turn on the lock</Title>
      <Body>
        This is what stops you leaving the cooldown. Nikao only sees which app is open, never what's on screen, and does
        nothing outside a cooldown.
      </Body>
      {ok.service ? (
        <Body>✓ The lock is on.</Body>
      ) : (
        <>
          {restricted && (
            <>
              <Body muted>
                1. Open App info, tap ⋮ in the top-right corner, then "Allow restricted settings". (If you don't see it, skip to step 2.)
              </Body>
              <Button label="Open App info" kind="secondary" onPress={() => NikaoLock.openAppInfo()} />
            </>
          )}
          <Body muted>{restricted ? '2. ' : ''}Find "Nikao cooldown lock" (sometimes under "Installed apps") and switch it on.</Body>
          <Button label="Open Accessibility settings" onPress={() => NikaoLock.openAccessibilitySettings()} />
        </>
      )}

      <Title>Keep it running</Title>
      <Body muted>Battery savers can quietly switch the lock off. Let Nikao run in the background.</Body>
      {ok.battery ? (
        <Body>✓ Battery won't stop it.</Body>
      ) : (
        <Button label="Allow background running" onPress={() => NikaoLock.requestBatteryUnrestricted()} />
      )}
      {oemTip && (
        <>
          <Body muted>Your phone has one more battery setting: {oemTip}</Body>
          <Button label="Open App info" kind="secondary" onPress={() => NikaoLock.openAppInfo()} />
        </>
      )}
      <Nav next={next} back={back} canNext={ok.service && ok.battery} label="Finish" />
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, borderRadius: 14, padding: 16, gap: 4 },
  cardOn: { borderColor: palette.honey, backgroundColor: palette.honeySoft },
  ref: { fontFamily: fonts.sansBold, fontSize: 14, color: palette.honey },
  confession: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: palette.text },
});
