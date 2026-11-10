import AsyncStorage from '@react-native-async-storage/async-storage';
import NikaoLock from '@/modules/nikao-lock';
import type { Session, Usage } from './session';

export type Settings = {
  partnerName: string;
  partnerPhone: string; // E.164
  token: string; // relay token bound to the verified partner
  voiceUri: string | null;
  confessionIds: string[];
  cooldownMin: number;
  phone?: string; // the user's own number, for the partner view's Call button
  goals?: string[]; // "What do you want to overcome?" (constants/goals.ts)
  goalOther?: string;
};

async function get<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
}
const set = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const store = {
  // Anonymous: older installs may still hold names, so drop them on read.
  settings: () => get<Settings & { name?: string }>('settings').then((s) => s && (({ name, ...rest }) => ({ ...rest, partnerName: '' }))(s)),
  saveSettings: (s: Settings) => (syncPartner(s), set('settings', s)),
  session: () => get<Session>('session'),
  saveSession: (s: Session) => set('session', s),
  usage: () => get<Usage>('usage'),
  saveUsage: (u: Usage) => set('usage', u),
};

/** The block screen and the iOS shield offer to call this partner (from the 2nd blocked try of a day). */
export function syncPartner(s: Settings | null) {
  try {
    NikaoLock.setPartner(s?.partnerName?.trim() || null, s?.partnerPhone || null);
  } catch {}
}
