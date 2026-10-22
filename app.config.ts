import { ExpoConfig, ConfigContext } from 'expo/config';

const config = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Nikao',
  slug: 'nikao',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'nikao',
  android: {
    package: 'com.nikao.app',
    permissions: ['RECORD_AUDIO', 'NFC'],
  },
  plugins: [
    'expo-router',
    'expo-font',
    './plugins/withNfcSos',
    [
      'expo-audio',
      { microphonePermission: 'Nikao records a message from you to you, played when you need it.' },
    ],
    [
      'expo-build-properties',
      { android: { targetSdkVersion: 36, compileSdkVersion: 36 } },
    ],
  ],
  extra: {
    eas: { projectId: 'ea05d21b-dd7b-494f-a23c-ce9283922ae3' },
    // Relay in ./relay (Vercel). Override per build with EXPO_PUBLIC_RELAY_URL.
    relayUrl: process.env.EXPO_PUBLIC_RELAY_URL ?? 'https://nikao-relay.vercel.app',
  },
});

export default config;
