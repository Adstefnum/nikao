import { useCallback, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Banner, Body, Button, Field, Header, Screen, Section, Sheet } from '@/components/ui';
import { Tile, grid } from '@/components/tile';
import { fonts, palette, radius, space, type } from '@/constants/theme';
import { Account, account, DOH_URL, link, PROFILE_URL, RELAY, unlink } from '@/services/policy';
import { recheckAdmin } from '@/components/nav';
import { HOSTED } from '@/services/hosted';

/**
 * One account, every device: phone (this app), computers (daemon + extension +
 * DNS profile), iPhone/iPad (profile), the home router (DoH or the LAN DNS server).
 */
export default function Devices() {
  const [acct, setAcct] = useState<Account | null | undefined>(undefined);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(''); // which set of steps is open

  useFocusEffect(
    useCallback(() => {
      account.get().then(setAcct);
    }, []),
  );

  const run = (f: () => Promise<unknown>) => async () => {
    setBusy(true);
    setError('');
    try {
      await f();
      setAcct(await account.get());
      recheckAdmin(); // the admin panel shows for admin accounts
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const linkCode = acct ? `${acct.id}.${acct.key}` : '';
  if (acct === undefined) return null;
  return (
    <Screen header={<Header title="Devices and sync" />}>
      {/* Sync is the account: with it, the same blocks and the lock hold on every device. */}
      <View style={st.hero}>
        <Text style={st.caption}>Sync</Text>
        <View style={st.state}>
          <View style={[st.light, acct ? st.lightOn : st.lightOff]} />
          <Text style={st.figure}>{acct ? 'On' : 'Off'}</Text>
        </View>
        {!acct && <Button label="Turn on sync" icon="sync" loading={busy} onPress={run(account.create)} />}
      </View>
      <Banner kind="error">{error}</Banner>

      {!acct && (
        <>
          <Field label="Or a link code from another device" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} placeholder="xxxx.yyyy" />
          <View style={st.center}><Button label="Link" kind="secondary" disabled={!code.includes('.')} loading={busy} onPress={run(() => { const [id, key] = code.trim().split('.'); return link({ id, key }); })} /></View>
        </>
      )}

      {acct && (
        <>
          <Section>Add a device</Section>
          <View style={grid}>
            <Tile small icons={['key-outline']} title="Link code" lines={['For another phone']} onPress={() => setSheet('code')} />
            <Tile small icons={['laptop-outline']} title="Computer" lines={['Mac, Windows, Linux']} onPress={() => setSheet('computer')} />
            <Tile small icons={['phone-portrait-outline']} title="iPhone or iPad" lines={['DNS profile']} onPress={() => setSheet('profile')} />
            <Tile small icons={['globe-outline']} title="Browser DNS" lines={['Windows, Chrome']} onPress={() => setSheet('doh')} />
            <Tile small icons={['wifi-outline']} title="Home router" lines={['All on the Wi-Fi']} onPress={() => setSheet('router')} />
          </View>
        </>
      )}

      <Section>More</Section>
      <View style={grid}>
        <Tile small icons={['bandage-outline']} title="Loopholes" lines={['Close them']} onPress={() => setSheet('holes')} />
        <Tile small icons={['document-text-outline']} title="Privacy policy" onPress={() => Linking.openURL(`${RELAY}/privacy.html`)} />
        {acct && <Tile small icons={['log-out-outline']} title={HOSTED ? 'Sign out' : 'Unlink this device'} onPress={run(async () => { await unlink(); if (HOSTED) location.reload(); })} />}
      </View>

      {sheet === 'code' && acct && (
        <Sheet title="Link code" onClose={() => setSheet('')}>
          <Body muted>Keep it private. It can edit your blocks.</Body>
          <Text selectable style={st.code}>{linkCode}</Text>
        </Sheet>
      )}
      {sheet === 'computer' && acct && (
        <Sheet title="Computer" onClose={() => setSheet('')}>
          <Body>Install the Nikao desktop app. It blocks apps, enforces the browser extension, and runs the DNS filter and Frozen mode.</Body>
          <Text selectable style={st.code}>{`git clone --recursive git@github.com:Adstefnum/nikao.git\ngit clone --recursive git@github.com:Adstefnum/nikao-desktop.git\ngit clone --recursive git@github.com:Adstefnum/nikao-extension.git\ncd nikao && npm install && cd ..\ncd nikao-extension && npm run build && cd ..\nsudo node nikao-desktop/desktop/install.js ${linkCode}`}</Text>
          <Body muted>Then add the extension in each browser (Chrome, Edge, Brave, Arc: chrome://extensions → Developer mode → Load unpacked → nikao-extension/extension; then Details → Allow in Incognito). Firefox: about:debugging → Load Temporary Add-on. Safari can't run it, so turn on "Block browsers Nikao can't read" to close Safari, or rely on the DNS filter there. If Cloudflare WARP / Tech Lockdown is installed, remove it: Nikao replaces it.</Body>
        </Sheet>
      )}
      {sheet === 'profile' && acct && (
        <Sheet title="iPhone or iPad" onClose={() => setSheet('')}>
          <Body>Install the DNS profile: system-wide encrypted DNS through your filter.</Body>
          <Button label="Open profile link" kind="secondary" icon="download-outline" onPress={() => Linking.openURL(PROFILE_URL(acct.id))} />
          <Text selectable style={st.code}>{PROFILE_URL(acct.id)}</Text>
        </Sheet>
      )}
      {sheet === 'doh' && acct && (
        <Sheet title="Browser DNS" onClose={() => setSheet('')}>
          <Body>Use this encrypted DNS (DoH) address wherever "custom DNS over HTTPS" is offered: Windows Settings → Network → DNS → Manual → DNS over HTTPS template; Chrome → Settings → Privacy → Use secure DNS → Custom.</Body>
          <Text selectable style={st.code}>{DOH_URL(acct.id)}</Text>
        </Sheet>
      )}
      {sheet === 'router' && acct && (
        <Sheet title="Home router" onClose={() => setSheet('')}>
          <Body>Routers with DoH (OpenWrt, GL.iNet, ASUS Merlin, pfSense, UniFi): use the Browser DNS address.</Body>
          <Body>Any router: run Nikao DNS on an always-on machine at home (Mac, Raspberry Pi, NAS), then set the router's DHCP DNS server to that machine's local IP.</Body>
          <Text selectable style={st.code}>{`cd nikao-desktop\nsudo node desktop/install.js --router ${linkCode}\n# or Docker (Pi / NAS), from the repo root:\ndocker build -f desktop/Dockerfile -t nikao-dns .\ndocker run -d --restart=always -p 53:53/udp -e NIKAO_LINK=${linkCode} nikao-dns`}</Text>
          <Body muted>Devices still need the app or profile for when they leave home.</Body>
        </Sheet>
      )}
      {sheet === 'holes' && (
        <Sheet title="Close the loopholes" onClose={() => setSheet('')}>
          <Text style={st.label}>Phone</Text>
          <Body muted>Remove extra users, guest, Private space, Secure Folder, Second space and cloned apps (Settings → System → Multiple users; Samsung: Secure Folder settings → Uninstall; Xiaomi: Second space / Dual apps). Nikao doesn't run inside them. Strict mode then stops new ones from being made.</Body>
          <Text style={st.label}>Computer</Text>
          <Body muted>The Nikao desktop app turns off new browser profiles, guest windows, incognito, and browser-level secure DNS and proxies. Profiles made before Nikao stay: in each browser, delete every extra profile and keep one, with the extension in it.</Body>
        </Sheet>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.xs, paddingTop: space.sm, paddingBottom: space.lg },
  caption: { ...type.detail, fontSize: 15 },
  state: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  figure: { ...type.display },
  light: { width: 10, height: 10, borderRadius: 5 },
  lightOn: { backgroundColor: palette.accent, boxShadow: `0px 0px 8px ${palette.accentGlow}` },
  lightOff: { borderWidth: 1.5, borderColor: palette.textMuted },
  center: { alignItems: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 13, color: palette.textSecondary },
  code: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13, lineHeight: 19, color: palette.accent, backgroundColor: palette.bg, padding: space.md, borderRadius: radius.md },
});
