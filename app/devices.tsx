import { useCallback, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Banner, Body, Button, Card, Field, Header, Screen, Section } from '@/components/ui';
import { fonts, palette, radius, space } from '@/constants/theme';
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
  return (
    <Screen header={<Header title="Devices and sync" />}>
      <Banner kind="error">{error}</Banner>
      <Section>Sync</Section>
      {acct ? (
        <Card style={st.pad}>
          <Body>{HOSTED ? 'You are signed in.' : 'This device is synced.'} Blocks, filters and the lock are the same everywhere, and the lock is checked on the server, so no single device can be used to undo it.</Body>
          <Text style={st.label}>Link code (keep it private; it can edit your blocks)</Text>
          <Text selectable style={st.code}>{linkCode}</Text>
          <Button label={HOSTED ? 'Sign out' : 'Unlink this device'} kind="ghost" onPress={run(async () => { await unlink(); if (HOSTED) location.reload(); })} />
        </Card>
      ) : (
        <Card style={st.pad}>
          <Body>Sync turns on: the same blocks on every device, DNS filtering for computers, iPhones and routers, and partner-approved unlocks.</Body>
          <Button label="Turn on sync" icon="sync" loading={busy} onPress={run(account.create)} />
          <Field label="Or link with a code from another device" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} placeholder="xxxx.yyyy" />
          <Button label="Link" kind="secondary" disabled={!code.includes('.')} loading={busy} onPress={run(() => { const [id, key] = code.trim().split('.'); return link({ id, key }); })} />
        </Card>
      )}

      {acct && (
        <>
          <Section>Mac, Windows, Linux</Section>
          <Card style={st.pad}>
            <Body>Install the Nikao desktop app. It blocks apps, enforces the browser extension (closes browsers without it), runs the DNS filter, Frozen mode, and serves this same dashboard at http://localhost:47800.</Body>
            <Text selectable style={st.code}>{`git clone --recursive git@github.com:Adstefnum/nikao.git\ngit clone --recursive git@github.com:Adstefnum/nikao-desktop.git\ngit clone --recursive git@github.com:Adstefnum/nikao-extension.git\ncd nikao && npm install && cd ..\ncd nikao-extension && npm run build && cd ..\nsudo node nikao-desktop/desktop/install.js ${linkCode}`}</Text>
            <Body muted>Then add the extension in each browser (Chrome, Edge, Brave, Arc: chrome://extensions → Developer mode → Load unpacked → nikao-extension/extension; then Details → Allow in Incognito). Firefox: about:debugging → Load Temporary Add-on. Safari can't run it, so turn on "Block browsers Nikao can't read" to close Safari, or rely on the DNS filter there. If Cloudflare WARP / Tech Lockdown is installed, remove it: Nikao replaces it.</Body>
          </Card>

          <Section>iPhone, iPad, Mac without the app</Section>
          <Card style={st.pad}>
            <Body>Install the DNS profile: system-wide encrypted DNS through your filter.</Body>
            <Button label="Open profile link" kind="secondary" icon="download-outline" onPress={() => Linking.openURL(PROFILE_URL(acct.id))} />
            <Text selectable style={st.code}>{PROFILE_URL(acct.id)}</Text>
          </Card>

          <Section>Windows 11, Chrome, Firefox, Android Private DNS-less</Section>
          <Card style={st.pad}>
            <Body>Use this encrypted DNS (DoH) address wherever "custom DNS over HTTPS" is offered: Windows Settings → Network → DNS → Manual → DNS over HTTPS template; Chrome → Settings → Privacy → Use secure DNS → Custom.</Body>
            <Text selectable style={st.code}>{DOH_URL(acct.id)}</Text>
          </Card>

          <Section>Home router (everyone on the Wi-Fi)</Section>
          <Card style={st.pad}>
            <Body>Routers with DoH (OpenWrt, GL.iNet, ASUS Merlin, pfSense, UniFi): use the DoH address above.</Body>
            <Body>Any router: run Nikao DNS on an always-on machine at home (Mac, Raspberry Pi, NAS), then set the router's DHCP DNS server to that machine's local IP. Every device on the Wi-Fi is filtered, even guests.</Body>
            <Text selectable style={st.code}>{`cd nikao-desktop\nsudo node desktop/install.js --router ${linkCode}\n# or Docker (Pi / NAS), from the repo root:\ndocker build -f desktop/Dockerfile -t nikao-dns .\ndocker run -d --restart=always -p 53:53/udp -e NIKAO_LINK=${linkCode} nikao-dns`}</Text>
            <Body muted>Devices still need the app or profile for when they leave home.</Body>
          </Card>
        </>
      )}
      <Section>Close the loopholes</Section>
      <Card style={st.pad}>
        <Text style={st.label}>Computer</Text>
        <Body muted>The Nikao desktop app turns off new Chrome, Edge and Brave profiles, guest windows, incognito, and browser-level secure DNS and proxies. Firefox gets the same through its policies file. Other browsers' download pages are blocked.</Body>
        <Body muted>Profiles made before Nikao stay. In each browser: profile icon → Manage profiles (chrome://profile-picker) → ⋮ on every extra profile → Delete. Keep one profile, with the extension in it.</Body>
        <Text style={st.label}>Phone</Text>
        <Body muted>Remove extra users, guest, Private space, Secure Folder, Second space and cloned apps (Settings → System → Multiple users; Samsung: Secure Folder settings → Uninstall; Xiaomi: Second space / Dual apps). Nikao doesn't run inside them. Strict mode then stops new ones from being made.</Body>
        <Body muted>Browsers Nikao can't read, VPN apps, APK files and store pages for browsers, VPNs and proxies are blocked by the install guard.</Body>
      </Card>
      {Platform.OS !== 'web' && !acct && <Body muted>Relay: {RELAY}</Body>}
      <Button label="Privacy policy" kind="ghost" icon="document-text-outline" onPress={() => Linking.openURL(`${RELAY}/privacy.html`)} />
    </Screen>
  );
}

const st = StyleSheet.create({
  pad: { padding: space.lg, gap: space.md },
  label: { fontFamily: fonts.medium, fontSize: 13, color: palette.textSecondary },
  code: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13, lineHeight: 19, color: palette.accent, backgroundColor: palette.bg, padding: space.md, borderRadius: radius.md },
});
