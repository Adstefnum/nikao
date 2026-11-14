import { existsSync } from 'node:fs';
import { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Browsers (not Safari or Chrome) and VPN apps the iPhone app can find by their link type (scheme → name).
 * iOS shields an app only from Apple's picker, never by id, so setup asks the person to delete these.
 * iOS allows 50 link types. ponytail: from memory, each one confirmed only when a phone with that app finds it.
 */
const BYPASS_APPS: Record<string, string> = {
  firefox: 'Firefox', 'firefox-focus': 'Firefox Focus', brave: 'Brave', 'touch-http': 'Opera', 'opera-http': 'Opera', 'opera-gx': 'Opera GX',
  'microsoft-edge-http': 'Microsoft Edge', ddgQuickLink: 'DuckDuckGo', onionhttp: 'Onion Browser', alohabrowser: 'Aloha', 'yandexbrowser-open-url': 'Yandex Browser',
  ucbrowser: 'UC Browser', puffin: 'Puffin', dolphin: 'Dolphin', vivaldi: 'Vivaldi', ecosia: 'Ecosia', orion: 'Orion', arcmobile2: 'Arc Search',
  nordvpn: 'NordVPN', expressvpn: 'ExpressVPN', protonvpn: 'Proton VPN', surfshark: 'Surfshark', tunnelbear: 'TunnelBear', psiphon: 'Psiphon', wireguard: 'WireGuard',
  openvpn: 'OpenVPN', windscribe: 'Windscribe', cyberghost: 'CyberGhost', hotspotshield: 'Hotspot Shield', mullvad: 'Mullvad VPN', piavpn: 'Private Internet Access',
  shadowrocket: 'Shadowrocket',
  // Any app that takes these links is a proxy client.
  ss: 'A proxy app', vmess: 'A proxy app', vless: 'A proxy app', trojan: 'A proxy app', clash: 'A proxy app',
};

const config = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Nikao',
  slug: 'nikao',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'nikao',
  // The emblem from Home with its light on. Source: assets/icon.svg (node scripts/icons.mjs).
  icon: './assets/icon.png',
  web: { favicon: './assets/play-icon.png' },
  // Hosted web app (npm run build:web → relay/app, served at nikao-relay.vercel.app/app).
  ...(process.env.EXPO_PUBLIC_HOSTED === '1' ? { experiments: { ...config.experiments, baseUrl: '/app' } } : {}),
  ios: {
    bundleIdentifier: 'com.nikao.app',
    supportsTablet: true, // iPad: screens use a centred 720pt column (components/ui.tsx)
    deploymentTarget: '16.4', // FamilyControls .individual needs 16; Expo 57 needs 16.4
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      LSApplicationQueriesSchemes: Object.keys(BYPASS_APPS),
      NikaoBypassApps: BYPASS_APPS, // read by Blocker.swift
      NSFamilyControlsUsageDescription: 'Nikao uses Screen Time to block adult sites and the apps you choose, and to stop itself being deleted in strict mode.',
    },
    // Entitlements and the Safari / shield extensions: ./plugins/withIosBlocker.
  },
  android: {
    package: 'com.nikao.app',
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#1A1A1B' },
    permissions: ['NFC'],
    // Push to the partner's phone (the 3rd-try alarm) needs Firebase: download it from the Firebase console.
    ...(existsSync('./google-services.json') ? { googleServicesFile: './google-services.json' } : {}),
  },
  plugins: [
    'expo-router',
    'expo-font',
    './plugins/withNfcSos',
    './plugins/withIosBlocker',
    // iOS Google sign-in: the reversed iOS client id as a URL scheme.
    ['@react-native-google-signin/google-signin', { iosUrlScheme: 'com.googleusercontent.apps.927479417961-nt5mi554kk6bk1onl8otdj3qf0vvrmla' }],
    [
      'expo-audio',
      // No background playback: the voice note plays in the app, and it avoids a foreground-service permission.
      // No mic for now: the voice note is off (app/onboarding.tsx OFF).
      { recordAudioAndroid: false, enableBackgroundPlayback: false },
    ],
    // Partner alarm: a loud sound on its own Android channel (services/push.ts).
    ['expo-notifications', { sounds: ['./assets/sounds/alarm.wav'] }],
    [
      'expo-build-properties',
      { android: { targetSdkVersion: 36, compileSdkVersion: 36 } },
    ],
  ],
  extra: {
    eas: {
      projectId: 'ea05d21b-dd7b-494f-a23c-ce9283922ae3',
      // iOS app extensions, so EAS creates their bundle ids and provisioning profiles.
      build: {
        experimental: {
          ios: {
            appExtensions: [
              { targetName: 'NikaoContentBlocker', bundleIdentifier: 'com.nikao.app.ContentBlocker', entitlements: { 'com.apple.security.application-groups': ['group.com.nikao.app'] } },
              ...(process.env.NIKAO_SCREEN_TIME === '0' ? [] : [{ targetName: 'NikaoShield', bundleIdentifier: 'com.nikao.app.Shield', entitlements: { 'com.apple.developer.family-controls': true, 'com.apple.security.application-groups': ['group.com.nikao.app'] } }]),
            ],
          },
        },
      },
    },
    // Relay in ./relay (Vercel). Override per build with EXPO_PUBLIC_RELAY_URL.
    // false in builds without FamilyControls (eas.json profile production-no-screentime).
    screenTime: process.env.NIKAO_SCREEN_TIME !== '0',
    relayUrl: process.env.EXPO_PUBLIC_RELAY_URL ?? 'https://nikao-relay.vercel.app',
    // Google Cloud project "Nikao": the Web OAuth client (ID tokens for phone and dashboard).
    googleWebClientId: '927479417961-o8kfo4e2i254i888p7iipid17rdbmd0c.apps.googleusercontent.com',
    // iOS OAuth client (bundle com.nikao.app, team QXC764D935).
    googleIosClientId: '927479417961-nt5mi554kk6bk1onl8otdj3qf0vvrmla.apps.googleusercontent.com',
  },
});

export default config;
