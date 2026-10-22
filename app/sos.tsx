import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import NikaoLock from '@/modules/nikao-lock';
import { CONFESSIONS } from '@/constants/confessions';
import { fonts, palette } from '@/constants/theme';
import { alertPartner } from '@/services/relay';
import { Session, startSession } from '@/services/session';
import { Settings, store } from '@/services/store';

const ROTATE_MS = 20_000;

/** The one preset: lock, alert partner, play your voice, show who you are. */
export default function Sos() {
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

  const breath = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 4000, easing: ease, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: 6000, easing: ease, useNativeDriver: true }),
      ]),
    ).start();
  }, []);

  if (!settings || !session) return <View style={s.screen} />;

  const chosen = CONFESSIONS.filter((c) => settings.confessionIds.includes(c.id));
  const c = chosen[idx % chosen.length] ?? CONFESSIONS[0];
  const left = Math.max(0, Math.ceil((session.until - now) / 1000));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="light" />
      <Text style={s.clock} accessibilityLabel={done ? 'Cooldown finished' : `${clock} left`}>
        {done ? 'You overcame.' : clock}
      </Text>
      {session.test && <Text style={s.muted}>Test run. {settings.partnerName} was not messaged.</Text>}
      {!session.enforced && !done && <Text style={s.muted}>Today's lock limit is used up, but stay with it.</Text>}

      <View style={s.center}>
        <Animated.View
          style={[s.circle, { transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }] }]}
        />
        <Text style={s.ref}>{c.ref}</Text>
        <Text style={s.confession}>{c.confession}</Text>
        <Text style={s.verse}>{c.verse}</Text>
      </View>

      {alert && (
        <Text style={s.muted}>
          {alert === 'sending' && `Letting ${settings.partnerName} know…`}
          {alert === 'sent' && `✓ ${settings.partnerName} knows. Expect a call.`}
          {alert === 'failed' && `Couldn't reach ${settings.partnerName}. Call them.`}
        </Text>
      )}

      <View style={s.actions}>
        {done ? (
          <Btn label="Done" primary onPress={() => router.replace('/')} />
        ) : (
          <Btn label={`Call ${settings.partnerName}`} primary onPress={() => Linking.openURL(`tel:${settings.partnerPhone}`)} />
        )}
        <View style={s.row}>
          <Btn label="Play my message" onPress={() => { player.seekTo(0); player.play(); }} />
          <Btn label="Emergency 112" onPress={() => Linking.openURL('tel:112')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Btn({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.btn, primary && s.btnPrimary, pressed && { opacity: 0.7 }, !primary && { flex: 1 }]}
    >
      <Text style={[s.btnText, primary && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.night, padding: 24, gap: 8 },
  clock: { fontFamily: fonts.serif, fontSize: 44, color: palette.nightText, textAlign: 'center', marginTop: 16 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: palette.nightMuted, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 },
  circle: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(212, 148, 58, 0.14)' },
  ref: { fontFamily: fonts.sansBold, fontSize: 14, letterSpacing: 1, color: palette.honey, textTransform: 'uppercase' },
  confession: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 36, color: palette.nightText, textAlign: 'center' },
  verse: { fontFamily: fonts.serifItalic, fontSize: 15, lineHeight: 23, color: palette.nightMuted, textAlign: 'center' },
  actions: { gap: 12, marginTop: 12 },
  row: { flexDirection: 'row', gap: 12 },
  btn: { borderRadius: 14, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  btnPrimary: { backgroundColor: palette.honey },
  btnText: { fontFamily: fonts.sansBold, fontSize: 16, color: palette.nightText },
});
