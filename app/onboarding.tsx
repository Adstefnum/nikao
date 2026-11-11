import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Choice, Eyebrow, Field, IconName, Screen, Subtitle, Title } from '@/components/ui';
import { useA11yConsent } from '@/components/a11yconsent';
import { IosPermissionsStep } from '@/components/iossetup';
import { CONFESSIONS } from '@/constants/confessions';
import { fonts, palette, radius, space } from '@/constants/theme';
import { account, load, pushSettings, save } from '@/services/policy';
import { GOALS, goalCategories } from '@/constants/goals';
import { relay } from '@/services/relay';
import { Settings, store } from '@/services/store';
import { recheckAdmin } from '@/components/nav';
import { DEVICE_ONLY_NOTE, HOSTED } from '@/services/hosted';

const STEPS = ['account', 'goals', 'partner', 'voice', 'confessions', 'length', 'permissions'] as const;
const web = Platform.OS === 'web';
// Web (hosted app or desktop dashboard): the voice note lives on the phone, and the
// permissions step becomes "install Nikao on your devices".
// ponytail: Google sign-in and the voice note are off for now (the mic prompt tripped strict mode).
// Put 'account' / 'voice' back here to turn them on again; their step components stay below.
const OFF: string[] = ['account', 'voice', 'length']; // length: the default cooldown (15 min) applies
const FLOW = STEPS.filter((x) => !OFF.includes(x));
const MAX_VOICE_MS = 120_000;

const EMPTY: Settings = {
  partnerName: '',
  partnerPhone: '',
  token: '',
  voiceUri: null,
  confessionIds: CONFESSIONS.map((c) => c.id),
  cooldownMin: 15,
  goals: [],
  goalOther: '',
};

const mmss = (ms: number) => {
  const t = Math.floor(ms / 1000);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export default function Onboarding() {
  const params = useLocalSearchParams<{ step?: string }>();
  // Signed in already (Devices, or the hosted app's sign-in): no account step.
  const [first, setFirst] = useState(HOSTED ? 1 : 0);
  const [step, setStep] = useState(Math.max(first, FLOW.indexOf(params.step as any)));
  const [s, setS] = useState<Settings>(EMPTY);
  const update = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    store.settings().then((saved) => saved && setS(saved));
    account.get().then((a) => {
      if (!a) return;
      setFirst(1);
      setStep((n) => Math.max(n, 1));
    });
  }, []);

  const next = async () => {
    if (step < FLOW.length - 1) return setStep(step + 1);
    await store.saveSettings(s);
    await pushSettings(s); // every other device signs in and skips onboarding
    await turnOnGoals(s.goals);
    router.replace('/'); // ponytail: NFC tag setup is off for now (app/tags.tsx stays)
  };
  const back = step > first ? () => setStep(step - 1) : router.canGoBack() ? () => router.back() : undefined;
  const header = <Progress step={step} back={back} />;
  const props = { s, update, next, header };
  // Onboarding done on another device: the answers are restored at sign-in (services/policy.ts).
  // A phone still gives its own permissions; the web goes straight to the app.
  const restore = (saved: Partial<Settings>) => {
    if (web) return router.replace('/');
    update(saved);
    setStep(FLOW.indexOf('permissions'));
  };

  switch (FLOW[step]) {
    case 'account': return <AccountStep {...props} restore={restore} />;
    case 'goals': return <GoalsStep {...props} />;
    case 'partner': return <PartnerStep {...props} />;
    case 'voice': return <VoiceStep {...props} />;
    case 'confessions': return <ConfessionsStep {...props} />;
    case 'length': return <LengthStep {...props} />;
    case 'permissions': return web ? <InstallStep {...props} /> : Platform.OS === 'ios' ? <IosPermissionsStep {...props} /> : <PermissionsStep {...props} />;
  }
}

type StepProps = { s: Settings; update: (p: Partial<Settings>) => void; next: () => void; header: React.ReactNode };

function Progress({ step, back }: { step: number; back?: () => void }) {
  return (
    <View style={st.progressWrap}>
      <Pressable
        onPress={back}
        disabled={!back}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={[st.backBtn, !back && { opacity: 0 }]}
      >
        <Ionicons name="chevron-back" size={22} color={palette.text} />
      </Pressable>
      <View style={st.segments} accessibilityLabel={`Step ${step + 1} of ${FLOW.length}`}>
        {FLOW.map((_, i) => (
          <View key={i} style={[st.segment, i <= step && st.segmentOn]} />
        ))}
      </View>
      <View style={st.backBtn} />
    </View>
  );
}

function AccountStep({ next, header, restore }: StepProps & { restore: (s: Partial<Settings>) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const signIn = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await account.google();
      if (saved === undefined) return; // closed the picker
      recheckAdmin();
      typeof saved?.cooldownMin === 'number' ? restore(saved) : next(); // saved answers = onboarding done
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      header={header}
      footer={
        <>
          <Button label="Continue with Google" icon="logo-google" loading={busy} onPress={signIn} />
          <Button label="Not now" kind="ghost" onPress={next} disabled={busy} />
        </>
      }>
      <View style={st.wordmarkWrap}>
        <Text style={st.wordmark}>νικάω</Text>
        <Eyebrow>to overcome · 1 John 5:4</Eyebrow>
      </View>
      <Title>Set up once. Protected everywhere.</Title>
      <Subtitle>
        Sign in and your blocks, lock, partner and answers follow you to every phone and computer. On a new device you
        only give it permissions.
      </Subtitle>
      <Banner kind="error">{error}</Banner>
    </Screen>
  );
}

/** Turns on the filters for the chosen goals (only tightening: it never turns one off). */
async function turnOnGoals(goals?: string[]) {
  const cats = goalCategories(goals);
  if (!cats.length) return;
  const p = await load().catch(() => null);
  if (!p || cats.every((c) => (p.categories as Record<string, boolean>)[c])) return;
  await save({ ...p, categories: { ...p.categories, ...Object.fromEntries(cats.map((c) => [c, true])) } }).catch(() => {});
}

const GOAL_ICONS: Record<string, IconName> = { porn: 'shield-checkmark', social: 'chatbubbles', shopping: 'bag-handle', video: 'film', gaming: 'game-controller', gambling: 'dice', other: 'ellipsis-horizontal' };
const GOAL_SHORT: Record<string, string> = { porn: 'Porn and sexual content', social: 'Social media', shopping: 'Shopping', video: 'Binge watching', gaming: 'Gaming', gambling: 'Gambling', other: 'Something else' };

function GoalsStep({ s, update, next, header }: StepProps) {
  const goals = s.goals ?? [];
  const toggle = (id: string) => update({ goals: goals.includes(id) ? goals.filter((g) => g !== id) : [...goals, id] });
  const other = goals.includes('other');
  return (
    <Screen header={header} footer={<Button label={goals.length ? `Continue · ${goals.length} chosen` : 'Continue'} onPress={next} disabled={!goals.length || (other && !s.goalOther?.trim())} />}>
      <Title>What do you want to overcome?</Title>
      <Subtitle>Choose all that apply. Nikao turns on the matching filters.</Subtitle>
      <View style={st.goalGrid}>
        {GOALS.map((g) => {
          const on = goals.includes(g.id);
          return (
            <Pressable key={g.id} onPress={() => toggle(g.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={g.title}
              style={({ pressed, hovered }: any) => [st.goal, hovered && !on && { borderColor: palette.borderStrong }, on && st.goalOn, pressed && { opacity: 0.85 }]}>
              <View style={st.goalTop}>
                <Ionicons name={GOAL_ICONS[g.id] ?? 'ellipse'} size={22} color={on ? palette.accent : palette.textSecondary} />
                <View style={[st.goalTick, on && st.goalTickOn]}>{on && <Ionicons name="checkmark" size={14} color={palette.onAccent} />}</View>
              </View>
              <Text style={st.goalTitle}>{GOAL_SHORT[g.id] ?? g.title}</Text>
            </Pressable>
          );
        })}
      </View>
      {other && <Field label="What is it?" value={s.goalOther ?? ''} onChangeText={(goalOther) => update({ goalOther })} maxLength={100} placeholder="e.g. news, YouTube at night" />}
      <Text style={st.goalNote}>Porn is always blocked. Turning a filter off later needs your partner.</Text>
    </Screen>
  );
}

function PartnerStep({ s, update, next, header }: StepProps) {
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
      const r = await relay.startPartner('', '', phone);
      setNonce(r.nonce);
      setSentTo(phone);
    });
  const verify = () =>
    run(async () => {
      const { token } = await relay.verifyPartner(nonce, code.trim());
      update({ partnerPhone: phone, token });
      setSentTo('');
    });

  const footer = verified ? (
    <Button label="Continue" onPress={next} />
  ) : sentTo ? (
    <>
      <Button label="Confirm code" onPress={verify} loading={busy} disabled={code.trim().length !== 6} />
      <Button label="Send a new code" kind="ghost" onPress={sendCode} disabled={busy} />
      <Button label="Skip for now" kind="ghost" onPress={() => (update({ partnerName: '', partnerPhone: '', token: '' }), setSentTo(''), next())} disabled={busy} />
    </>
  ) : (
    <>
      <Button label="Send them a code" icon="logo-whatsapp" onPress={sendCode} loading={busy} disabled={!phoneOk} />
      {/* No partner yet: loosening then needs a typed promise and a 24-hour wait instead. */}
      <Button label="Skip for now" kind="ghost" onPress={() => (update({ partnerName: '', partnerPhone: '', token: '' }), next())} disabled={busy} />
    </>
  );

  return (
    <Screen header={header} footer={footer}>
      <Title>Who's in your corner?</Title>
      <Subtitle>
        Like a sponsor. When you tap, they get this on WhatsApp straight away, with nothing for you to confirm:
      </Subtitle>
      <View style={st.bubble}>
        <Text style={st.bubbleText}>
          Your friend is having a rough moment. Please call them if you can. — Nikao
        </Text>
        <Text style={st.bubbleTime}>now ✓✓</Text>
      </View>

      {verified ? (
        <Banner kind="success">Your partner has agreed to be your partner.</Banner>
      ) : sentTo ? (
        <>
          <Banner kind="info" icon="chatbubble-ellipses">
            We sent a code to your partner on WhatsApp. Ask them for it. That's how they say yes.
          </Banner>
          <Field
            label="6-digit code"
            value={code}
            onChangeText={setCode}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
          />
        </>
      ) : (
        <>
          <Field
            label="Their WhatsApp number"
            value={s.partnerPhone}
            onChangeText={(partnerPhone) => update({ partnerPhone, token: '' })}
            placeholder="+370 612 34567"
            keyboardType="phone-pad"
            error={s.partnerPhone && !phoneOk ? 'Include the country code, e.g. +370…' : undefined}
          />
          <Subtitle>Talk to them first. They'll get a code to give you, which is how they agree.</Subtitle>
        </>
      )}
      <Banner kind="error">{error}</Banner>
    </Screen>
  );
}

function VoiceStep({ s, update, next, header }: StepProps) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder, 250);
  const player = useAudioPlayer(s.voiceUri);
  const playing = useAudioPlayerStatus(player).playing;
  const [error, setError] = useState('');

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!rec.isRecording) return pulse.setValue(0);
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [rec.isRecording]);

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

  const togglePlay = () => {
    if (playing) return player.pause();
    player.seekTo(0);
    player.play();
  };

  return (
    <Screen header={header} footer={<Button label="Continue" onPress={next} disabled={!s.voiceUri || rec.isRecording} />}>
      <Title>A message from you, to you.</Title>
      <Subtitle>
        Record what you'll need to hear in that moment: why you made this commitment, who you are, what's at stake. It
        plays every time you tap.
      </Subtitle>

      <View style={st.recordArea}>
        <View style={st.recordStage}>
          <Animated.View
            pointerEvents="none"
            style={[
              st.recordPulse,
              {
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
              },
            ]}
          />
          <Pressable
            onPress={rec.isRecording ? stop : start}
            accessibilityRole="button"
            accessibilityLabel={rec.isRecording ? 'Stop recording' : s.voiceUri ? 'Record again' : 'Start recording'}
            style={({ pressed }) => [st.recordBtn, rec.isRecording && st.recordBtnOn, pressed && { transform: [{ scale: 0.96 }] }]}
          >
            {rec.isRecording ? <View style={st.stopSquare} /> : <Ionicons name="mic" size={40} color={palette.onAccent} />}
          </Pressable>
        </View>
        <Text style={st.recordTime}>{rec.isRecording ? mmss(rec.durationMillis) : s.voiceUri ? 'Recorded' : 'Tap to record'}</Text>
        <Text style={st.recordHint}>{rec.isRecording ? 'Tap to stop · up to 2 minutes' : s.voiceUri ? 'Tap the mic to record again' : 'Up to 2 minutes'}</Text>
      </View>

      {s.voiceUri && !rec.isRecording && (
        <Button label={playing ? 'Pause' : 'Listen back'} icon={playing ? 'pause' : 'play'} kind="secondary" onPress={togglePlay} />
      )}
      <Banner kind="error">{error}</Banner>
    </Screen>
  );
}

function ConfessionsStep({ s, update, next, header }: StepProps) {
  const toggle = (id: string) =>
    update({
      confessionIds: s.confessionIds.includes(id) ? s.confessionIds.filter((x) => x !== id) : [...s.confessionIds, id],
    });
  return (
    <Screen header={header} footer={<Button label={`Continue · ${s.confessionIds.length} chosen`} onPress={next} disabled={!s.confessionIds.length} />}>
      <Title>Remember who you are.</Title>
      <Subtitle>These rotate on your cooldown screen. Keep the ones that speak to you.</Subtitle>
      {CONFESSIONS.map((c) => (
        <Choice key={c.id} multi selected={s.confessionIds.includes(c.id)} onPress={() => toggle(c.id)} title={c.confession} detail={c.ref} />
      ))}
    </Screen>
  );
}

const LENGTHS = [
  { min: 10, detail: 'A short reset' },
  { min: 15, detail: 'Recommended. Most urges peak and pass within this' },
  { min: 20, detail: 'For the hardest nights' },
];

function LengthStep({ s, update, next, header }: StepProps) {
  return (
    <Screen header={header} footer={<Button label="Continue" onPress={next} />}>
      <Title>How long should it hold you?</Title>
      <Subtitle>Once it starts, you can't leave the cooldown until the timer ends.</Subtitle>
      {LENGTHS.map(({ min, detail }) => (
        <Choice key={min} selected={s.cooldownMin === min} onPress={() => update({ cooldownMin: min })} title={`${min} minutes`} detail={detail} />
      ))}
      <Banner kind="info" icon="shield-checkmark">
        Calling your partner and emergency services always works. Locking is capped at 60 minutes a day.
      </Banner>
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

/** Web: nothing to switch on here. The blocking runs on the phone and computer apps. */
function InstallStep({ next, header }: StepProps) {
  return (
    <Screen header={header} footer={<Button label="Finish setup" onPress={next} />}>
      <Title>Install Nikao on your phone.</Title>
      <Subtitle>
        {DEVICE_ONLY_NOTE} Link it with the code under Devices and sync: your answers are already saved, so the phone
        only asks for its own permissions.
      </Subtitle>
      <Banner kind="info" icon="laptop-outline">For a computer, open Devices and sync after setup.</Banner>
    </Screen>
  );
}

function PermissionsStep({ next, header }: StepProps) {
  const check = () => ({ service: NikaoLock.isServiceEnabled(), battery: NikaoLock.isBatteryUnrestricted() });
  const [ok, setOk] = useState(check);
  const a11y = useA11yConsent();
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setOk(check()));
    return () => sub.remove();
  }, []);
  const restricted = Platform.OS === 'android' && Number(Platform.Version) >= 33;
  const brand = String((Platform.constants as any).Manufacturer ?? '').toLowerCase();
  const oemTip = OEM_BATTERY_TIP[brand];

  return (
    <Screen header={header} footer={<Button label="Finish setup" onPress={next} disabled={!ok.service || !ok.battery} />}>
      {a11y.modal}
      <Title>Turn on the lock.</Title>
      <Subtitle>
        This is what keeps you in the cooldown. Nikao sees which app is open, the web address in your browser and what
        you type in search boxes, only to block what you chose. What you see and type stays on your phone.
      </Subtitle>

      <StepCard
        n={1}
        done={ok.service}
        title="Cooldown lock"
        detail={
          restricted
            ? 'First open App info, tap ⋮ (top right) → "Allow restricted settings". Then in Accessibility, switch on "Nikao cooldown lock".'
            : 'In Accessibility, switch on "Nikao cooldown lock". It may be under "Installed apps".'
        }
      >
        {restricted && <Button label="Open App info" kind="secondary" onPress={() => NikaoLock.openAppInfo()} />}
        <Button label="Open Accessibility" onPress={a11y.open} />
      </StepCard>

      <StepCard n={2} done={ok.battery} title="Keep it running" detail="Battery savers can quietly switch the lock off. Let Nikao run in the background.">
        <Button label="Allow background running" onPress={() => NikaoLock.requestBatteryUnrestricted()} />
      </StepCard>

      {oemTip && (
        <StepCard n={3} title={`One more for ${brand[0].toUpperCase()}${brand.slice(1)}`} detail={oemTip} optional>
          <Button label="Open App info" kind="secondary" onPress={() => NikaoLock.openAppInfo()} />
        </StepCard>
      )}
    </Screen>
  );
}

function StepCard({
  n,
  done,
  title,
  detail,
  optional,
  children,
}: {
  n: number;
  done?: boolean;
  title: string;
  detail: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[st.stepCard, done && { borderColor: palette.successSoft }]}>
      <View style={st.stepHead}>
        <View style={[st.stepNum, done && { backgroundColor: palette.success }]}>
          {done ? <Ionicons name="checkmark" size={16} color={palette.onAccent} /> : <Text style={st.stepNumText}>{n}</Text>}
        </View>
        <Text style={st.stepTitle}>{title}</Text>
        {optional && <Text style={st.stepTag}>Recommended</Text>}
      </View>
      {done ? <Text style={[st.stepDetail, { color: palette.success }]}>Done</Text> : (
        <>
          <Text style={st.stepDetail}>{detail}</Text>
          <View style={{ gap: space.sm }}>{children}</View>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  goal: { width: '47.5%', flexGrow: 1, minHeight: 104, gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, justifyContent: 'space-between' },
  goalOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  goalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalTick: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  goalTickOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  goalTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: palette.text, letterSpacing: -0.2 },
  goalNote: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: palette.textMuted },
  progressWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segments: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: palette.cardRaised },
  segmentOn: { backgroundColor: palette.accent },
  wordmarkWrap: { gap: space.sm, marginTop: space.xxl, marginBottom: space.lg },
  wordmark: { fontFamily: fonts.serifItalic, fontSize: 44, lineHeight: 60, color: palette.accent },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    backgroundColor: '#1F3A2C',
    borderRadius: radius.lg,
    borderTopLeftRadius: 6,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.xs,
  },
  bubbleText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: '#E9F5EC' },
  bubbleTime: { alignSelf: 'flex-end', fontFamily: fonts.regular, fontSize: 11, color: '#8FB9A0' },
  recordArea: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
  recordStage: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  recordPulse: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: palette.error },
  recordBtn: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 6,
    borderColor: palette.accentGlow,
  },
  recordBtnOn: { backgroundColor: palette.error, borderColor: palette.errorSoft },
  stopSquare: { width: 32, height: 32, borderRadius: 6, backgroundColor: palette.onAccent },
  recordTime: { fontFamily: fonts.semibold, fontSize: 22, color: palette.text, fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
  recordHint: { fontFamily: fonts.regular, fontSize: 14, color: palette.textSecondary },
  stepCard: { backgroundColor: palette.card, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, padding: space.lg, gap: space.md },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontFamily: fonts.bold, fontSize: 14, color: palette.accent },
  stepTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: palette.text, letterSpacing: -0.3 },
  stepTag: { fontFamily: fonts.medium, fontSize: 12, color: palette.textSecondary },
  stepDetail: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: palette.textSecondary },
});
