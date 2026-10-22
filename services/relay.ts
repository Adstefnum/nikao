import Constants from 'expo-constants';

const BASE: string = Constants.expoConfig?.extra?.relayUrl;

async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const relay = {
  startPartner: (userName: string, partnerName: string, partnerPhone: string) =>
    post<{ ok: true }>('/api/partner/start', { userName, partnerName, partnerPhone }),
  verifyPartner: (partnerPhone: string, code: string) =>
    post<{ token: string }>('/api/partner/verify', { partnerPhone, code }),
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
