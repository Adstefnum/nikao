// The partner view (app/partner.tsx): the relay's account/partner actions.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { asAccount } from './policy';

export type Pending = { kind: 'unlock' | 'exception'; ref: string; items: string[]; reason?: string; at: number };
export type Person = {
  id: string;
  name: string;
  phone: string;
  today: number;
  week: number;
  alerts: { kind: string; text: string; at: number }[];
  pending: Pending[];
  alarm: { at: number; n: number } | null;
};

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const call = <T,>(body: object) => asAccount<T>('account/partner', body);

export const partnerApi = {
  invite: () => call<{ sent: true }>({ op: 'invite' }),
  async accept(invite: string) {
    const r = await call<{ user: { id: string; name: string } }>({ op: 'accept', invite });
    await setWatching(true);
    return r;
  },
  async home() {
    const r = await call<{ people: Person[] }>({ op: 'home', day: localDay() });
    await setWatching(r.people.length > 0);
    return r;
  },
  decide: (user: string, p: Pending, approve: boolean) => call<{ ok: true }>({ op: 'decide', user, kind: p.kind, ref: p.ref, approve }),
  allow: (user: string, kind: 'domain' | 'keyword', value: string) => call<{ ok: true; value: string }>({ op: 'allow', user, kind, value }),
  ack: (user: string) => call<{ ok: true }>({ op: 'ack', user }),
  savePush: (pushToken: string) => call<{ ok: true }>({ op: 'push', pushToken }),
};

/** This account is someone's partner (cached so Home can open the partner view at once). */
export const isWatching = async () => JSON.parse((await AsyncStorage.getItem('watching')) ?? 'false') as boolean;
const setWatching = (v: boolean) => AsyncStorage.setItem('watching', JSON.stringify(v));
