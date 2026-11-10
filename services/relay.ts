import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { HOSTED } from './hosted';

// Hosted web app: the relay is the page's own origin.
const BASE: string = HOSTED && typeof location !== 'undefined' ? location.origin : Constants.expoConfig?.extra?.relayUrl;

// Desktop dashboard (web, not hosted): the daemon passes these on (the relay has no CORS).
const VIA_DAEMON = Platform.OS === 'web' && !HOSTED;

async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(VIA_DAEMON ? '/local/relay' : `${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(VIA_DAEMON ? { path: path.replace(/^\/api\//, ''), body } : body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const relay = {
  startPartner: (userName: string, partnerName: string, partnerPhone: string) =>
    post<{ nonce: string }>('/api/partner/start', { userName, partnerName, partnerPhone }),
  verifyPartner: (nonce: string, code: string) => post<{ token: string }>('/api/partner/verify', { nonce, code }),
  sos: (token: string) => post<{ ok: true }>('/api/sos', { token }),
};

/** Retries in the background of the cooldown screen; never throws. */
export async function alertPartner(token: string) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      await relay.sos(token);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, attempt * 5000));
    }
  }
  return false;
}
