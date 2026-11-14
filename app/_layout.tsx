import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Geist_300Light, Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist';
import { LibreBaskerville_400Regular, LibreBaskerville_400Regular_Italic } from '@expo-google-fonts/libre-baskerville';
import { palette } from '@/constants/theme';
import { apply, ensureAccount, foldQuickAdds, sendShieldTries } from '@/services/policy';
import { store, syncPartner } from '@/services/store';
import { Sidebar, TabBar, useWide } from '@/components/nav';
import { HostedGate } from '@/components/hosted';
import { initPush } from '@/services/push';
import { isWatching } from '@/services/partner';

// Open before onboarding is done: Home sends a new person to onboarding, and the block screens must always show.
const OPEN = ['/', '/onboarding', '/blocked', '/sos', '/devices'];

export default function RootLayout() {
  const wide = useWide();
  const [loaded] = useFonts({
    Geist_300Light,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    LibreBaskerville_400Regular,
    LibreBaskerville_400Regular_Italic,
  });
  // The services may have started from boot with an older policy; hand them the
  // current one (also pulls edits made on other devices and refreshes lists).
  useEffect(() => {
    initPush();
    ensureAccount(); // phones that finished onboarding with no account
    foldQuickAdds().catch(() => {}).finally(() => apply().catch(() => {}));
    store.settings().then(syncPartner, () => {});
    sendShieldTries().catch(() => {});
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      // ponytail: refreshes only while the app is opened; a native periodic job is the upgrade if phones stay stale.
      foldQuickAdds().catch(() => {}).finally(() => apply().catch(() => {}));
      sendShieldTries().catch(() => {});
    });
    return () => sub.remove();
  }, []);
  // Onboarding is done when its answers are saved (at "Finish"). Until then every page leads to Home,
  // which starts the onboarding; a partner with no setup of their own keeps the app.
  const path = usePathname();
  useEffect(() => {
    if (OPEN.includes(path)) return;
    Promise.all([store.settings(), isWatching()]).then(([s, watching]) => { if (!s && !watching) router.replace('/'); }, () => {});
  }, [path]);
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <HostedGate>
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: palette.base }}>
        {wide && <Sidebar />}
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.base }, animation: 'fade' }}>
            <Stack.Screen name="sos" options={{ gestureEnabled: false }} />
            <Stack.Screen name="blocked" options={{ gestureEnabled: false, animation: 'none' }} />
          </Stack>
          <TabBar />
        </View>
      </View>
      </HostedGate>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
