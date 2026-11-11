import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import NfcManager, { Ndef, NfcTech } from 'react-native-nfc-manager';
import { Banner, Button, Card, Screen, Subtitle, Title } from '@/components/ui';
import { fonts, palette, space } from '@/constants/theme';
import { DeviceOnly } from '@/components/hosted';
import { HOSTED } from '@/services/hosted';

const SOS_URI = 'nikao://sos';
const PACKAGE = 'com.nikao.app';

type Phase = 'idle' | 'waiting' | 'written';

/**
 * Writes nikao://sos + an Android Application Record to a tag. While this screen holds
 * the NFC reader, a tap writes the tag instead of firing the SOS intent.
 */
// Hosted web app: no device here (services/hosted.ts).
export default function TagsRoute() {
  return HOSTED ? <DeviceOnly title="Program tags" /> : <Tags />;
}

function Tags() {
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const [phase, setPhase] = useState<Phase>('idle');
  const [lock, setLock] = useState(false);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    NfcManager.start().catch(() => setError("This phone doesn't support NFC."));
    return () => { NfcManager.cancelTechnologyRequest().catch(() => {}); };
  }, []);

  const write = async () => {
    setError('');
    if (!(await NfcManager.isEnabled())) return setError('NFC is off. Turn it on in your quick settings, then try again.');
    setPhase('waiting');
    try {
      const tech = await NfcManager.requestTechnology([NfcTech.Ndef, NfcTech.NdefFormatable]);
      const tag = await NfcManager.getTag();
      if (tag?.techTypes?.some((t) => t.includes('MifareClassic'))) {
        throw new Error('This is a Mifare Classic tag, which phones can\'t use reliably. Use an NTAG213/215/216 tag.');
      }
      const bytes = Ndef.encodeMessage([Ndef.uriRecord(SOS_URI), Ndef.androidApplicationRecord(PACKAGE)]);
      if (tech === NfcTech.NdefFormatable) {
        await NfcManager.ndefFormatableHandlerAndroid.formatNdef(bytes, { readOnly: lock });
      } else {
        if (tag?.isWritable === false) throw new Error('This tag is locked and can\'t be rewritten.');
        await NfcManager.ndefHandler.writeNdefMessage(bytes);
        const back = await NfcManager.ndefHandler.getNdefMessage();
        const first = back?.ndefMessage?.[0];
        if (!first || Ndef.uri.decodePayload(new Uint8Array(first.payload)) !== SOS_URI) {
          throw new Error("The tag didn't verify. Hold it still against the phone and try again.");
        }
        if (lock) await NfcManager.ndefHandler.makeReadOnly();
      }
      setCount((n) => n + 1);
      setPhase('written');
    } catch (e: any) {
      setError(e?.message || "Couldn't write the tag. Hold it still against the back of the phone and try again.");
      setPhase('idle');
    } finally {
      NfcManager.cancelTechnologyRequest().catch(() => {});
    }
  };

  const cancel = () => {
    NfcManager.cancelTechnologyRequest().catch(() => {});
    setPhase('idle');
  };

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (phase !== 'waiting') return pulse.setValue(0);
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [phase]);

  const written = phase === 'written';
  const heroTitle = phase === 'waiting' ? 'Hold a tag to your phone' : written ? 'Tag ready' : 'Program your tags';
  const heroText =
    phase === 'waiting' ? 'Flat against the back, near the camera. Keep it still for a second.'
    : written ? 'Leave this screen and tap it to check it opens your cooldown.'
    : 'Wallet card for out and about. Stickers where it gets hard: bedside, bathroom, desk, where the phone charges.';

  const footer = (
    <>
      {phase === 'waiting' ? (
        <Button label="Cancel" kind="secondary" onPress={cancel} />
      ) : (
        <Button label={count ? 'Write another tag' : 'Write a tag'} icon="radio-outline" onPress={write} />
      )}
      {onboarding ? (
        <Button label="Try a 30-second test run" kind="ghost" onPress={() => router.replace('/sos?test=1')} />
      ) : (
        <Button label="Done" kind="ghost" onPress={() => router.replace('/')} />
      )}
    </>
  );

  return (
    <Screen footer={footer}>
      <View style={st.hero}>
        <View style={st.stage}>
          {[0, 0.5].map((offset) => (
            <Animated.View
              key={offset}
              pointerEvents="none"
              style={[
                st.wave,
                {
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [phase === 'waiting' ? 0.6 - offset : 0, 0] }),
                  transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1 + offset * 0.3, 1.9] }) }],
                },
              ]}
            />
          ))}
          <View style={[st.disc, written && { backgroundColor: palette.success }]}>
            <Ionicons name={written ? 'checkmark' : 'radio-outline'} size={44} color={palette.onAccent} />
          </View>
        </View>
        <Title center>{heroTitle}</Title>
        <Subtitle center>{heroText}</Subtitle>
        {count > 0 && (
          <Text style={st.count}>
            {count} tag{count > 1 ? 's' : ''} ready
          </Text>
        )}
      </View>

      <Banner kind="error">{error}</Banner>

      <Card>
        <View style={st.lockRow}>
          <Ionicons name="lock-closed-outline" size={20} color={palette.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={st.lockTitle}>Lock tags after writing</Text>
            <Text style={st.lockDetail}>Permanent. Stops anyone rewriting them. Leave off while testing.</Text>
          </View>
          <Switch
            value={lock}
            onValueChange={setLock}
            trackColor={{ true: palette.success, false: palette.cardRaised }}
            thumbColor={palette.text}
            accessibilityLabel="Lock tags after writing"
          />
        </View>
      </Card>
      <Text style={st.hint}>Use NTAG213, 215 or 216 cards or stickers. Tags work while the phone is awake and unlocked.</Text>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md, paddingTop: space.xxl, paddingBottom: space.lg },
  stage: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  wave: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderColor: palette.accent },
  disc: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: palette.accentGlow,
  },
  count: { fontFamily: fonts.semibold, fontSize: 14, color: palette.success },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  lockTitle: { fontFamily: fonts.semibold, fontSize: 16, color: palette.text },
  lockDetail: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: palette.textSecondary },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: palette.textMuted, textAlign: 'center' },
});
