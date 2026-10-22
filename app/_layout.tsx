import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LibreBaskerville_700Bold, LibreBaskerville_400Regular_Italic } from '@expo-google-fonts/libre-baskerville';
import { Nunito_400Regular, Nunito_700Bold } from '@expo-google-fonts/nunito';

export default function RootLayout() {
  const [loaded] = useFonts({
    LibreBaskerville_700Bold,
    LibreBaskerville_400Regular_Italic,
    Nunito_400Regular,
    Nunito_700Bold,
  });
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="sos" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
