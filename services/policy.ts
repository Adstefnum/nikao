// The blocking policy: where it lives, how edits are saved through the lock, and
// how it reaches the enforcers. Three backends behind one interface:
// - account (relay): synced across phone, desktop, DoH profile and router; the
//   relay re-checks every edit against the lock;
// - daemon (web dashboard on a desktop): the local Nikao daemon is the authority;
// - local (phone without an account): AsyncStorage, lock checked on device.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import NikaoLock from '@/modules/nikao-lock';
import { applyEdit, compile, defaultPolicy, listUrls, mergeList, newBlock, parseBulk, SELF_SENTENCE, settle, useCatalog } from '@/shared/engine.js';
import { googleIdToken } from './google';
import { HOSTED } from './hosted';
import { addedItems } from './suggest';
import { Settings, store } from './store';

export type Policy = ReturnType<typeof defaultPolicy>;
export type Block = Policy['blocks'][number];
export type EditResult = ReturnType<typeof applyEdit>;
/** nonce + code: the partner's code; nonce alone: approved in the partner view; sentence: no partner, self-approval. */
export type Proof = { random?: boolean; nonce?: string; code?: string; sentence?: string };
export type Account = { id: string; key: string };

/** Hosted web app: the relay is the page's own origin. */
export const RELAY: string = HOSTED && typeof location !== 'undefined' ? location.origin : Constants.expoConfig?.extra?.relayUrl;
/**
 * On web the dashboard is served by the desktop daemon, same origin. The hosted
 * web app (services/hosted.ts) has no daemon: it uses the account mode, as the phone does.
 */
const DAEMON = Platform.OS === 'web' && !HOSTED ? '' : null;

async function post<T>(url: string, body: object): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  // `reasons` on an error = the relay wants the partner's code for these (e.g. a partner change).
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { reasons: data.reasons });
  return data as T;
}

const get = async <T,>(key: string): Promise<T | null> => {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
};
const set = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

export const account = {
  get: () => (DAEMON !== null ? post<Account | null>('/local/account', {}).catch(() => null) : get<Account>('account')),
  async create(): Promise<Account> {
    const policy = await load();
    const a = await post<Account>(`${RELAY}/api/account/create`, { policy });
    await link(a);
    return a;
  },
  /**
   * Sign in with Google: the same account (blocks, lock, partner, onboarding
   * answers) on every device. Keeps this device's account on the first sign-in.
   * Returns the saved onboarding answers, or null if there are none yet.
   */
  async google(): Promise<Partial<Settings> | null | undefined> {
    const idToken = await googleIdToken();
    if (!idToken) return undefined; // closed the sheet
    type R = Account & { settings: Partial<Settings> | null; isAdmin?: boolean; watching?: number };
    // Dashboard: through the daemon (the relay has no CORS); it keeps the computer's account.
    const r =
      DAEMON !== null
        ? await post<R>('/local/relay', { path: 'account/google', body: { idToken } })
        : await post<R>(`${RELAY}/api/account/google`, { idToken, current: await account.get() });
    await link({ id: r.id, key: r.key }); // also restores the onboarding answers
    await set('isAdmin', !!r.isAdmin);
    await set('watching', (r.watching ?? 0) > 0);
    return r.settings;
  },
};

/** Saves the onboarding answers on the account (no-op without one). */
export async function pushSettings(s: Settings) {
  const a = await account.get();
  if (!a) return;
  const { voiceUri, ...rest } = s; // the voice note stays on this phone
  await accountSettings(a, rest).catch(() => {});
}

/** Read (settings undefined) or write the onboarding answers on the account. */
const accountSettings = (a: Account, settings?: object) =>
  DAEMON !== null
    ? post<{ settings: Partial<Settings> | null }>('/local/relay', { path: 'account/settings', body: { settings } })
    : post<{ settings: Partial<Settings> | null }>(`${RELAY}/api/account/settings`, { ...a, settings });

/**
 * Onboarding is done once per account: a device that links to an account with saved
 * answers takes them (keeping its own voice note) and skips the onboarding.
 */
async function restoreSettings(a: Account) {
  const saved = (await accountSettings(a).catch(() => null))?.settings;
  if (typeof saved?.cooldownMin !== 'number') return; // no saved answers yet
  const local = await store.settings();
  await store.saveSettings({
    partnerName: '', partnerPhone: '', token: '', confessionIds: [], cooldownMin: 15,
    ...local, ...saved, voiceUri: local?.voiceUri ?? null,
  });
}

/** Link this device to an account (code from another device: "id.key"). */
export async function link(a: Account) {
  if (DAEMON !== null) {
    await post('/local/account', a);
    await restoreSettings(a);
  } else {
    const { policy } = await post<{ policy: Policy }>(`${RELAY}/api/policy/get`, a); // validates
    await set('account', a);
    await set('policy', policy);
    NikaoLock.setAccount(RELAY, a.id, a.key); // blocked tries → partner digest and alerts
    await restoreSettings(a);
    await apply(policy);
  }
}
export async function unlink() {
  await AsyncStorage.multiRemove(['isAdmin', 'watching']);
  if (DAEMON !== null) await post('/local/account', { unlink: true });
  else {
    await AsyncStorage.removeItem('account');
    if (HOSTED) await AsyncStorage.removeItem('settings'); // a shared browser: the next account brings its own
    NikaoLock.setAccount(null, null, null);
  }
}

/** Current policy (pulls from the account when linked, so other devices' edits arrive). */
export async function load(): Promise<Policy> {
  if (DAEMON !== null) return (await post<{ policy: Policy }>('/local/policy/get', {})).policy;
  const a = await get<Account>('account');
  if (a) {
    NikaoLock.setAccount(RELAY, a.id, a.key); // devices linked before reporting existed
    try {
      const { policy } = await post<{ policy: Policy }>(`${RELAY}/api/policy/get`, a);
      await set('policy', policy);
      return policy;
    } catch {
      /* offline: last known copy below */
    }
  }
  const local = (await get<Policy>('policy')) ?? defaultPolicy();
  const settled = settle(local);
  if (settled !== local) await set('policy', settled);
  return settled;
}

/** Save an edit. Tightening applies at once; loosening goes through the lock. */
export async function save(next: Policy, proof: Proof = {}): Promise<EditResult> {
  let r: EditResult;
  const before = DAEMON !== null ? await post<{ policy: Policy }>('/local/policy/get', {}).then((x) => x.policy, () => null) : await get<Policy>('policy');
  if (DAEMON !== null) {
    r = await post<EditResult>('/local/policy/put', { policy: next, proof });
  } else {
    const a = await get<Account>('account');
    if (a) {
      const partnerToken = (await store.settings())?.token || undefined;
      r = await post<EditResult>(`${RELAY}/api/policy/put`, { ...a, policy: next, proof, partnerToken });
    } else {
      const prev = (await get<Policy>('policy')) ?? defaultPolicy();
      if (proof.nonce) throw new Error('Partner approval needs a synced account (Devices → Sync).');
      // No account = no partner: the user approves by typing the sentence, and it waits 24 hours.
      const self = proof.sentence?.trim().toLowerCase() === SELF_SENTENCE.toLowerCase();
      r = applyEdit(prev, next, Date.now(), { hasPartner: false, self });
    }
    await set('policy', r.policy);
    await apply(r.policy);
  }
  shareNew(before, r.policy);
  return r;
}

/** New block items go to the relay without a name (services/suggest.ts). Never blocks saving. */
function shareNew(before: Policy | null, after: Policy) {
  const items = before ? addedItems(before, after) : [];
  if (items.length) asAccount('account/suggest', { op: 'suggest', items }).catch(() => {});
}

/** Partner lock: WhatsApps the partner a code for these changes. */
export async function requestPartnerCode(reasons: string[]): Promise<string> {
  if (DAEMON !== null) return (await post<{ nonce: string }>('/local/policy/unlock', { reasons })).nonce;
  const a = await get<Account>('account');
  if (!a) throw new Error('Partner approval needs a synced account (Devices → Sync).');
  return (await post<{ nonce: string }>(`${RELAY}/api/policy/unlock`, { ...a, reasons })).nonce;
}

// ---- exception requests and the admin panel (relay checks the account and the admin email)

/** POST to /api/<path> as this account (on web through the local daemon). */
export async function asAccount<T>(path: 'account/exception' | 'account/admin' | 'account/event' | 'account/partner' | 'account/suggest', body: object): Promise<T> {
  if (DAEMON !== null) return post<T>('/local/relay', { path, body });
  const a = await get<Account>('account');
  if (!a) throw new Error('This needs sync and Google sign-in (Devices → Sync).');
  return post<T>(`${RELAY}/api/${path}`, { ...body, ...a });
}

export type ExceptionRequest = {
  id: string;
  kind: 'domain' | 'keyword';
  value: string;
  reason: string;
  status: 'pending-admin' | 'denied' | 'approved' | 'self-pending' | 'applied';
  created: number;
  applyAt?: number;
  note?: string;
  codeSent?: boolean;
  user?: { name: string; email: string; hasPartner: boolean };
};
export type SelfChange = { reasons: string[]; at: number; applyAt: number; acct?: string; email?: string; name?: string };
export type GlobalLists = { allow: string[]; allowKeywords: string[]; block: string[]; blockKeywords: string[]; blockApps: string[] };

export const exceptions = {
  list: () => asAccount<{ requests: ExceptionRequest[]; isAdmin: boolean; hasPartner: boolean; selfLog: SelfChange[]; sentence: string }>('account/exception', { op: 'list' }),
  async create(kind: 'domain' | 'keyword', value: string, reason: string, sentence?: string) {
    const r = await asAccount<{ request: ExceptionRequest; policy?: Policy }>('account/exception', { op: 'create', kind, value, reason, sentence });
    if (r.policy && DAEMON === null) await set('policy', r.policy);
    return r;
  },
  ask: (reqId: string) => asAccount<{ request: ExceptionRequest }>('account/exception', { op: 'ask', reqId }),
  async apply(reqId: string, code: string) {
    const r = await asAccount<{ request: ExceptionRequest; policy: Policy }>('account/exception', { op: 'apply', reqId, code });
    if (DAEMON === null) {
      await set('policy', r.policy);
      await apply(r.policy);
    }
    return r;
  },
};

export const admin = {
  list: () => asAccount<{ requests: ExceptionRequest[]; global: GlobalLists; selfLog: SelfChange[] }>('account/admin', { op: 'list' }),
  decide: (reqId: string, approve: boolean, note = '') => asAccount<{ request: ExceptionRequest; partner: 'sent' | 'not-sent' }>('account/admin', { op: 'decide', reqId, approve, note }),
  setGlobal: (global: GlobalLists) => asAccount<{ global: GlobalLists }>('account/admin', { op: 'global', global }),
};

/** Last known admin flag (cached so the navigation shows at once), refreshed from the relay. */
export async function cachedIsAdmin() {
  return (await get<boolean>('isAdmin')) ?? false;
}
export async function refreshIsAdmin() {
  const r = await exceptions.list().catch(() => null);
  if (r) await set('isAdmin', r.isAdmin);
  return r?.isAdmin ?? (await cachedIsAdmin());
}

// ---- list subscriptions (big domain lists, cached as files; AsyncStorage is too small)

const listDir = `${FileSystem.documentDirectory}lists/`;
const listFile = (url: string) => `${listDir}${url.replace(/[^a-z0-9]+/gi, '_').slice(-120)}.txt`;
const DAY = 86_400_000;

async function listDomains(urls: string[], refresh = false): Promise<string[]> {
  if (Platform.OS === 'web') return [];
  await FileSystem.makeDirectoryAsync(listDir, { intermediates: true }).catch(() => {});
  const out: string[] = [];
  for (const url of urls) {
    const f = listFile(url);
    const info = await FileSystem.getInfoAsync(f);
    if (refresh || !info.exists || Date.now() - (info.modificationTime ?? 0) * 1000 > DAY) {
      try {
        const res = await fetch(url);
        if (res.ok) await FileSystem.writeAsStringAsync(f, parseBulk(await res.text()).sites.join('\n'));
      } catch {
        /* keep the cached copy */
      }
    }
    if ((await FileSystem.getInfoAsync(f)).exists) out.push(...(await FileSystem.readAsStringAsync(f)).split('\n').filter(Boolean));
  }
  return out;
}

// ---- block catalog from the relay (new sites, words, apps without an app update)

const catalogFile = `${FileSystem.documentDirectory}catalog.json`;

/** Swap in the relay's catalog: cached copy at once, refreshed every 10 minutes (new blocks reach phones soon after a relay deploy). */
export async function refreshCatalog(force = false) {
  if (Platform.OS === 'web' || !RELAY) return; // web: the daemon compiles with its own copy
  const info = await FileSystem.getInfoAsync(catalogFile);
  if (info.exists) useCatalog(JSON.parse(await FileSystem.readAsStringAsync(catalogFile)));
  if (!force && info.exists && Date.now() - (info.modificationTime ?? 0) * 1000 < 10 * 60_000) return;
  try {
    const res = await fetch(`${RELAY}/api/catalog`);
    if (!res.ok) return;
    const text = await res.text();
    useCatalog(JSON.parse(text));
    await FileSystem.writeAsStringAsync(catalogFile, text);
  } catch {
    /* offline: built-in or cached catalog */
  }
}

/** Push the policy to this phone's enforcers (Android: accessibility service + VPN; iOS: Screen Time, DNS, Safari). */
export async function apply(policy?: Policy, refreshLists = false) {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  await refreshCatalog();
  const p = policy ?? (await load());
  const host = RELAY?.replace(/^https?:\/\//, '').split('/')[0];
  const c = compile(p, { listDomains: await listDomains(listUrls(p), refreshLists), alwaysAllow: host ? [host] : [] });
  NikaoLock.setPolicy(JSON.stringify(c));
}

/**
 * Things blocked with the "Block this" tile are enforced by the phone at once; this
 * folds them into the "Blocked on the go" block so they sync and go through the lock.
 */
export async function foldQuickAdds() {
  if (Platform.OS !== 'android') return;
  const q: { apps: string[]; domains: string[] } = JSON.parse(NikaoLock.quickAdds());
  if (!q.apps.length && !q.domains.length) return;
  const p = await load();
  const old = p.blocks.find((b) => b.id === 'onthego') ?? newBlock('Blocked on the go', { id: 'onthego' });
  const b = { ...old, enabled: true, apps: mergeList(old.apps, q.apps), sites: mergeList(old.sites, q.domains) };
  const r = await save({ ...p, blocks: [...p.blocks.filter((x) => x.id !== b.id), b] });
  if (r.status === 'applied') NikaoLock.clearQuickAdds();
}

export const DOH_URL = (id: string) => `${RELAY}/dns/${id}`;
export const PROFILE_URL = (id: string) => `${RELAY}/api/profile?id=${id}`;

/**
 * iOS: the Screen Time shield counts tries but has no network, so the app sends
 * them when it opens (the 3rd try of the day still reaches the partner). Each one
 * is dropped only after the relay has it.
 */
export async function sendShieldTries() {
  if (Platform.OS !== 'ios' || !(await get<Account>('account'))) return;
  let sent = 0;
  try {
    for (const q of NikaoLock.queuedTries()) {
      const [day, at] = q.split('|');
      await asAccount('account/event', { rule: 'Screen Time', day, at: Number(at) });
      sent++;
    }
  } finally {
    if (sent) NikaoLock.dropQueuedTries(sent);
  }
}
