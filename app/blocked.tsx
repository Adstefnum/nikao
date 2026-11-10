import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import NikaoLock from '@/modules/nikao-lock';
import { Button } from '@/components/ui';
import { CONFESSIONS } from '@/constants/confessions';
import { fonts, palette, space } from '@/constants/theme';
import { store } from '@/services/store';
import { callText } from '@/shared/tries.js';

type Tries = { today: number; partnerName: string | null; partnerPhone: string | null };

/** Tries today and the partner to call. The relay's count (all devices) can land a moment later. */
function useTries(at?: string): Tries {
  const [t, setT] = useState<Tries>({ today: 0, partnerName: null, partnerPhone: null });
  useEffect(() => {
    const read = async () => {
      let native: Partial<Tries> = {};
      try { native = JSON.parse(NikaoLock.triesToday()); } catch {}
      const s = await store.settings().catch(() => null);
      setT({
        today: native.today ?? 0,
        partnerName: s?.partnerName?.trim() || native.partnerName || null,
        partnerPhone: s?.partnerPhone || native.partnerPhone || null,
      });
    };
    read();
    const timers = [1500, 4000].map((ms) => setTimeout(read, ms));
    return () => timers.forEach(clearTimeout);
  }, [at]); // each block (new `at`) can reuse the open screen
  return t;
}

/**
 * The block screen. The blocker service opens it (nikao://blocked?…) over the app,
 * page or search it stopped. Leaving always goes home, never back to what was blocked.
 */
export default function Blocked() {
  const { title, what, why, at } = useLocalSearchParams<{ title?: string; what?: string; why?: string; at?: string }>();
  const verse = useMemo(() => CONFESSIONS[Math.floor(Math.random() * CONFESSIONS.length)], []);
  const tries = useTries(at);
  const partner = tries.partnerPhone ? tries.partnerName || 'your partner' : null;
  const call = callText(tries.today, partner);
  const leave = () => (Platform.OS === 'android' ? NikaoLock.goHome() : router.replace('/'));

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (leave(), true));
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={st.screen}>
      <View style={st.body}>
        <Text style={st.greek}>νικάω</Text>
        <Text style={st.title}>{title ?? 'Blocked'}</Text>
        {!!what && <Text style={st.what}>{what}</Text>}
        {!!why && <Text style={st.why}>{why}</Text>}
        {!!call && <Text style={st.call}>{call}</Text>}
        <View style={st.verse}>
          <Text style={st.scripture}>"{verse.verse}"</Text>
          <Text style={st.ref}>{verse.ref}</Text>
          <Text style={st.confession}>{verse.confession}</Text>
        </View>
      </View>
      <View style={st.footer}>
        {!!call && (partner
          ? <Button label={`Call ${partner} now`} icon="call" onPress={() => Linking.openURL(`tel:${tries.partnerPhone}`)} />
          : <Button label="Add an accountability partner" icon="people-outline" onPress={() => router.replace('/onboarding')} />)}
        <Button label="Close" kind={call ? 'ghost' : 'primary'} onPress={leave} />
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bg },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.xxl, gap: space.md },
  greek: { fontFamily: fonts.serifItalic, fontSize: 22, color: palette.accent },
  title: { fontFamily: fonts.bold, fontSize: 32, letterSpacing: -0.8, color: palette.text, textAlign: 'center' },
  what: { fontFamily: fonts.medium, fontSize: 16, color: palette.textSecondary, textAlign: 'center' },
  why: { fontFamily: fonts.regular, fontSize: 14, color: palette.textMuted, textAlign: 'center' },
  verse: { marginTop: space.xxl, gap: space.sm, alignItems: 'center' },
  scripture: { fontFamily: fonts.serifItalic, fontSize: 17, lineHeight: 26, color: palette.text, textAlign: 'center' },
  ref: { fontFamily: fonts.medium, fontSize: 13, color: palette.accent },
  confession: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text, textAlign: 'center', marginTop: space.sm },
  call: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26, color: palette.accent, textAlign: 'center', marginTop: space.lg },
  footer: { padding: space.xl, gap: space.sm },
});
