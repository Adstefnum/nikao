import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NikaoLock from '@/modules/nikao-lock';
import { Body, Button, Title } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';

const KEY = 'a11yConsent';

/**
 * Google Play: an app that is not an accessibility tool must say what the
 * Accessibility service reads and get a yes before sending the user to switch it on.
 * `open()` shows this once; after "Agree" it goes straight to Accessibility settings.
 */
export function useA11yConsent() {
  const [asking, setAsking] = useState(false);
  const open = async () => {
    if ((await AsyncStorage.getItem(KEY)) === 'yes') return NikaoLock.openAccessibilitySettings();
    setAsking(true);
  };
  const agree = async () => {
    await AsyncStorage.setItem(KEY, 'yes');
    setAsking(false);
    NikaoLock.openAccessibilitySettings();
  };
  const modal = asking && (
    <Modal transparent animationType="fade" visible onRequestClose={() => setAsking(false)}>
      <View style={st.scrim}>
        <View style={st.sheet}>
          <Title>Nikao uses the Accessibility service</Title>
          <Body>Nikao is not an accessibility tool. It uses this service only to block what you chose. It reads:</Body>
          <View style={{ gap: 6 }}>
            {[
              'which app is open',
              'the web address in your browser',
              'text on the screen, such as page titles and what you type in search boxes',
              'Settings screens that could switch Nikao off',
            ].map((x) => (
              <Text key={x} style={st.item}>• {x}</Text>
            ))}
          </View>
          <Body muted>
            This stays on your phone. Nikao does not store or send what you see or type. If you sign in, it sends only the
            time and rule name of a blocked try, for your stats and your partner.
          </Body>
          <Button label="Agree and continue" onPress={agree} />
          <Button label="Not now" kind="ghost" onPress={() => setAsking(false)} />
        </View>
      </View>
    </Modal>
  );
  return { open, modal };
}

const st = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.xl },
  sheet: { backgroundColor: palette.card, borderRadius: radius.lg, padding: space.xl, gap: space.md, borderWidth: 1, borderColor: palette.border },
  item: { fontFamily: fonts.regular, fontSize: 15, color: palette.text },
});
