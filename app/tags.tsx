import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import NfcManager, { Ndef, NfcTech } from 'react-native-nfc-manager';
import { Body, Button, ErrorText, Screen, Title } from '@/components/ui';
import { palette } from '@/constants/theme';

const SOS_URI = 'nikao://sos';
const PACKAGE = 'com.nikao.app';

type Phase = 'idle' | 'waiting' | 'written';

/**
 * Writes nikao://sos + an Android Application Record to a tag. While this screen holds
 * the NFC reader, a tap writes the tag instead of firing the SOS intent.
 */
export default function Tags() {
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

  return (
    <Screen>
      <Title>Program your tags</Title>
      <Body muted>
        Use NTAG213, 215 or 216 cards or stickers. Put one in your wallet and stick the rest where it gets hard: by the
        bed, the bathroom, your desk, where the phone charges. Tags work while the phone is awake and unlocked.
      </Body>
      {count > 0 && <Body>✓ {count} tag{count > 1 ? 's' : ''} ready this session.</Body>}

      {phase === 'waiting' ? (
        <>
          <Body>Hold a tag flat against the back of your phone…</Body>
          <Button label="Cancel" kind="secondary" onPress={cancel} />
        </>
      ) : (
        <Button label={count ? 'Write another tag' : 'Write a tag'} onPress={write} />
      )}
      <ErrorText>{error}</ErrorText>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Switch value={lock} onValueChange={setLock} trackColor={{ true: palette.honey }} />
        <View style={{ flex: 1 }}>
          <Body>Lock tags after writing</Body>
          <Body muted>Permanent. Stops anyone rewriting them. Leave off while testing.</Body>
        </View>
      </View>

      <View style={{ gap: 12, marginTop: 'auto' }}>
        {phase === 'written' && <Body muted>Leave this screen, then tap the tag to check it opens your cooldown.</Body>}
        {onboarding ? (
          <Button label="Do a 30-second test run" kind="secondary" onPress={() => router.replace('/sos?test=1')} />
        ) : null}
        <Button label="Done" kind={onboarding ? 'secondary' : 'primary'} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
