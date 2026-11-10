import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import NikaoLock from '@/modules/nikao-lock';
import { CONFESSIONS } from '@/constants/confessions';
import { fonts, palette, radius, space } from '@/constants/theme';
import { alertPartner } from '@/services/relay';
import { Session, startSession } from '@/services/session';
import { Settings, store } from '@/services/store';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

const ROTATE_MS = 20_000;
const INHALE_MS = 4000;
const EXHALE_MS = 6000;

/** The one preset: lock, alert partner, play your voice, show who you are. */
// Hosted web app: no device here (services/hosted.ts).
export default function SosRoute() {
  return HOSTED ? <DeviceOnly title="SOS" /> : <Sos />;
}

function Sos() {
  const { test } = useLocalSearchParams<{ test?: string }>();
  useKeepAwake();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [alert, setAlert] = useState<'sending' | 'sent' | 'failed' | null>(null);
  const [now, setNow] = useState(Date.now());
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    (async () => {
      const st = await store.settings();
      if (!st) return router.replace('/');
      const current = await store.session();
      const running = !!current && current.until > Date.now();
      // Only a tag tap (or the in-app test) may start a cooldown, not a nikao:// link from elsewhere.
      if (!running && test !== '1' && !NikaoLock.consumeTagLaunch()) return router.replace('/');
      const r = startSession(Date.now(), st.cooldownMin, current, await store.usage(), test === '1');
      setSettings(st);
      setSession(r.session);
      setIsNew(r.isNew);
      if (!r.isNew) return; // repeat tap: same timer, no second alert

      await store.saveSession(r.session);
      if (!r.session.test) await store.saveUsage(r.usage);
      if (r.session.enforced) NikaoLock.startLock(r.session.until);
      if (!r.session.test) {
        setAlert('sending');
        setAlert((await alertPartner(st.token)) ? 'sent' : 'failed');
      }
    })();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    const r = setInterval(() => setIdx((i) => i + 1), ROTATE_MS);
    return () => { clearInterval(t); clearInterval(r); };
  }, []);

  const done = !!session && now >= session.until;

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => !done);
      return () => sub.remove();
    }, [done]),
  );

  // Voice: plays once automatically when a new session starts.
  const player = useAudioPlayer(settings?.voiceUri ?? null);
  const status = useAudioPlayerStatus(player);
  const played = useRef(false);
  useEffect(() => {
    if (!isNew || played.current || !status.isLoaded) return;
    played.current = true;
    setAudioModeAsync({ playsInSilentMode: true }).finally(() => player.play());
  }, [isNew, status.isLoaded]);

  // Breathing: 4s in, 6s out. The label follows the same clock as the ring.
  const breath = useRef(new Animated.Value(0)).current;
  const breathStart = useRef(Date.now()).current;
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: INHALE_MS, easing: ease, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: EXHALE_MS, easing: ease, useNativeDriver: true }),
      ]),
    ).start();
  }, []);
  const inhaling = (now - breathStart) % (INHALE_MS + EXHALE_MS) < INHALE_MS;

  // Soft crossfade between confessions.
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [idx]);

  if (!settings || !session) return <View style={s.screen} />;

  const chosen = CONFESSIONS.filter((c) => settings.confessionIds.includes(c.id));
  const c = chosen[idx % chosen.length] ?? CONFESSIONS[0];
  const left = Math.max(0, Math.ceil((session.until - now) / 1000));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const partner = settings.partnerName;

  if (done) {
    return (
      <SafeAreaView style={[s.screen, s.doneScreen]}>
        <StatusBar style="light" />
        <View style={s.doneBadge}>
          <Ionicons name="checkmark" size={44} color={palette.onAccent} />
        </View>
        <Text style={s.doneTitle}>You overcame.</Text>
        <Text style={s.doneText}>That wave passed. They always do.</Text>
        <Text style={s.doneVerse}>"Whatsoever is born of God overcometh the world." — 1 John 5:4</Text>
        <View style={{ alignSelf: 'stretch', marginTop: 'auto' }}>
          <Action label="Done" icon="arrow-forward" primary onPress={() => router.replace('/')} />
        </View>
      </SafeAreaView>
    );
  }

  const chip =
    session.test ? { icon: 'flask' as const, color: palette.textSecondary, text: `Test run · ${partner} wasn't messaged` }
    : alert === 'sent' ? { icon: 'checkmark-circle' as const, color: palette.success, text: `${partner} knows. Expect a call.` }
    : alert === 'failed' ? { icon: 'alert-circle' as const, color: palette.error, text: `Couldn't reach ${partner}. Call them.` }
    : alert === 'sending' ? { icon: 'paper-plane' as const, color: palette.accent, text: `Letting ${partner} know…` }
    : null;

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="light" />
      <View style={s.top}>
        {chip && (
          <View style={s.chip} accessibilityLiveRegion="polite">
            <Ionicons name={chip.icon} size={16} color={chip.color} />
            <Text style={[s.chipText, { color: chip.color }]}>{chip.text}</Text>
          </View>
        )}
        {!session.enforced && <Text style={s.note}>Today's lock limit is used up, but stay with it.</Text>}
      </View>

      <View style={s.stage}>
        <View style={s.dotRing} />
        <Animated.View
          style={[
            s.glow,
            {
              opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] }),
              transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.62, 1] }) }],
            },
          ]}
        />
        <View style={s.core} accessibilityLabel={`${clock} left`}>
          <Text style={s.clock}>{clock}</Text>
          <Text style={s.breathLabel}>{inhaling ? 'Breathe in' : 'Breathe out'}</Text>
        </View>
      </View>

      <Animated.View style={[s.scripture, { opacity: fade }]}>
        <Text style={s.ref}>{c.ref}</Text>
        <Text style={s.confession}>{c.confession}</Text>
        <Text style={s.verse}>{c.verse}</Text>
      </Animated.View>

      <View style={s.actions}>
        <Action label={`Call ${partner}`} icon="call" primary onPress={() => Linking.openURL(`tel:${settings.partnerPhone}`)} />
        <View style={s.row}>
          <Action
            label={status.playing ? 'Pause' : 'My message'}
            icon={status.playing ? 'pause' : 'play'}
            onPress={() => {
              if (status.playing) return player.pause();
              player.seekTo(0);
              player.play();
            }}
          />
          <Action label="Emergency" icon="medical" danger onPress={() => Linking.openURL('tel:112')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Action({
  label,
  icon,
  onPress,
  primary,
  danger,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  const fg = primary ? palette.onAccent : danger ? palette.error : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.btn, primary ? s.btnPrimary : { flex: 1 }, pressed && { transform: [{ scale: 0.98 }], opacity: 0.85 }]}
    >
      <Ionicons name={icon} size={20} color={fg} />
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const RING = 280;
const CORE = 168;

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg, paddingHorizontal: space.xl, paddingBottom: space.lg },
  top: { alignItems: 'center', gap: space.sm, paddingTop: space.lg, minHeight: 56 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  chipText: { fontFamily: fonts.medium, fontSize: 13 },
  note: { fontFamily: fonts.regular, fontSize: 13, color: palette.textMuted },
  stage: { height: RING + space.xl, alignItems: 'center', justifyContent: 'center' },
  dotRing: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(230, 177, 90, 0.22)',
  },
  glow: { position: 'absolute', width: RING - 16, height: RING - 16, borderRadius: (RING - 16) / 2, backgroundColor: palette.accentSoft },
  core: {
    width: CORE,
    height: CORE,
    borderRadius: CORE / 2,
    backgroundColor: palette.card,
    borderWidth: 2,
    borderColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    shadowColor: palette.accent,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  clock: { fontFamily: fonts.bold, fontSize: 40, color: palette.text, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  breathLabel: { fontFamily: fonts.medium, fontSize: 13, color: palette.accent, letterSpacing: 0.4 },
  scripture: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm },
  ref: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.4, color: palette.accent, textTransform: 'uppercase' },
  confession: { fontFamily: fonts.serif, fontSize: 23, lineHeight: 33, color: palette.text, textAlign: 'center' },
  verse: { fontFamily: fonts.serifItalic, fontSize: 14, lineHeight: 22, color: palette.textSecondary, textAlign: 'center' },
  actions: { gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  btn: {
    height: 56,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
  },
  btnPrimary: { backgroundColor: palette.accent, borderColor: palette.accent },
  btnText: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.2 },
  doneScreen: { alignItems: 'center', paddingTop: 120, gap: space.lg },
  doneBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: palette.accentGlow,
  },
  doneTitle: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -0.8, color: palette.text, marginTop: space.lg },
  doneText: { fontFamily: fonts.regular, fontSize: 17, color: palette.textSecondary },
  doneVerse: { fontFamily: fonts.serifItalic, fontSize: 15, lineHeight: 23, color: palette.textMuted, textAlign: 'center', marginTop: space.xl },
});
