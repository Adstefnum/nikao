// Hosted web app (nikao-relay.vercel.app/app): the same web export, built with
// EXPO_PUBLIC_HOSTED=1 (npm run build:web). It talks to the relay as the signed-in
// account. No local daemon, so nothing is enforced on the computer that shows it.
import { Platform } from 'react-native';

export const HOSTED = Platform.OS === 'web' && process.env.EXPO_PUBLIC_HOSTED === '1';

export const DEVICE_ONLY_NOTE = 'Install Nikao on your phone or computer to enforce this.';
