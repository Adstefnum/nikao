import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, Usage } from './session';

export type Settings = {
  name: string;
  partnerName: string;
  partnerPhone: string; // E.164
  token: string; // relay token bound to the verified partner
  voiceUri: string | null;
  confessionIds: string[];
  cooldownMin: number;
};

async function get<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
}
const set = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const store = {
  settings: () => get<Settings>('settings'),
  saveSettings: (s: Settings) => set('settings', s),
  session: () => get<Session>('session'),
  saveSession: (s: Session) => set('session', s),
  usage: () => get<Usage>('usage'),
  saveUsage: (u: Usage) => set('usage', u),
};
