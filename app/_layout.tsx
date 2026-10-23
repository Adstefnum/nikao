import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { LibreBaskerville_400Regular, LibreBaskerville_400Regular_Italic } from '@expo-google-fonts/libre-baskerville';
import { palette } from '@/constants/theme';

export default function RootLayout() {
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    LibreBaskerville_400Regular,
    LibreBaskerville_400Regular_Italic,
  });
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, animation: 'fade' }}>
        <Stack.Screen name="sos" options={{ gestureEnabled: false }} />
      </Stack>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}
