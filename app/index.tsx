import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NikaoLock from '@/modules/nikao-lock';
import { Banner, Button, Card, Row, Screen } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
import { store, Settings } from '@/services/store';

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
  const { settings, lockOn } = state;

  return (
    <Screen>
      <View style={st.header}>
        <Text style={st.brand}>Nikao</Text>
        <Text style={st.greek}>νικάω</Text>
      </View>

      <View style={st.hero}>
        <View style={st.glow}>
          <View style={st.disc}>
            <Ionicons name="radio-outline" size={40} color={palette.onGold} />
          </View>
        </View>
        <Text style={st.heroTitle}>{lockOn ? 'Ready when you are' : 'Almost ready'}</Text>
        <Text style={st.heroText}>
          When it hits, tap any Nikao tag. {settings.partnerName} hears from you straight away, and you get{' '}
          {settings.cooldownMin} minutes to let it pass.
        </Text>
        <View style={st.pills}>
          <Pill icon={lockOn ? 'shield-checkmark' : 'shield-outline'} text={lockOn ? 'Lock on' : 'Lock off'} tone={lockOn ? 'ok' : 'bad'} />
          <Pill icon="person" text={settings.partnerName} />
          <Pill icon="timer-outline" text={`${settings.cooldownMin} min`} />
        </View>
      </View>

      {!lockOn && (
        <>
          <Banner kind="error" icon="warning">
            The cooldown lock is off, or your battery saver could stop it. Right now you could leave the cooldown screen.
          </Banner>
          <Button label="Fix the lock" icon="construct" onPress={() => router.push('/onboarding?step=permissions')} />
        </>
      )}

      <Card>
        <Row icon="radio-outline" title="Program tags" detail="Write a new card or sticker" onPress={() => router.push('/tags')} />
        <Row icon="play-circle-outline" title="Test run" detail="30 seconds, partner not messaged" onPress={() => router.push('/sos?test=1')} />
        <Row icon="options-outline" title="Edit setup" detail="Partner, message, scriptures, length" onPress={() => router.push('/onboarding')} last />
      </Card>

      <Text style={st.verse}>"Whatsoever is born of God overcometh the world."{'\n'}1 John 5:4</Text>
    </Screen>
  );
}

function Pill({ icon, text, tone }: { icon: keyof typeof Ionicons.glyphMap; text: string; tone?: 'ok' | 'bad' }) {
  const color = tone === 'ok' ? palette.success : tone === 'bad' ? palette.error : palette.textSecondary;
  return (
    <View style={st.pill}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[st.pillText, { color }]} numberOfLines={1}>{text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: space.sm },
  brand: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5, color: palette.text },
  greek: { fontFamily: fonts.serifItalic, fontSize: 18, color: palette.gold },
  hero: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  glow: { width: 168, height: 168, borderRadius: 84, backgroundColor: palette.goldSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  disc: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.gold,
    shadowOpacity: 0.6,
    shadowRadius: 30,
    elevation: 14,
  },
  heroTitle: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.7, color: palette.text, textAlign: 'center' },
  heroText: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: palette.textSecondary, textAlign: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
    maxWidth: 160,
  },
  pillText: { fontFamily: fonts.medium, fontSize: 13 },
  verse: { fontFamily: fonts.serifItalic, fontSize: 14, lineHeight: 22, color: palette.textMuted, textAlign: 'center', marginTop: 'auto', paddingTop: space.xl },
});
