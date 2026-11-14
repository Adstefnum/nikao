import { Platform } from 'react-native';
import { requireNativeModule } from 'expo';

export type InstalledApp = { id: string; label: string; system: boolean; category: string | null; browser: boolean };

type NikaoLock = {
  /** Enforce the cooldown until this epoch ms. Survives app kill and reboot. */
  startLock(untilMs: number): void;
  /** True once per launch that came from an NFC tag tap. */
  consumeTagLaunch(): boolean;
  isServiceEnabled(): boolean;
  openAccessibilitySettings(): void;
  /** Exempt from Doze/battery optimization, so the lock service isn't killed. */
  isNotifAccessOn(): boolean;
  openNotifAccessSettings(): void;
  isBatteryUnrestricted(): boolean;
  requestBatteryUnrestricted(): void;
  /** App info screen, where Android 13+ hides "Allow restricted settings". */
  openAppInfo(): void;
  /** Uninstall protection (device admin) is on: Android won't uninstall Nikao. */
  isAdminOn(): boolean;
  /** Android's "Activate device admin app" screen for Nikao. */
  requestAdmin(): void;

  /** Hand the compiled policy (shared/engine.js compile()) to the services. */
  setPolicy(compiledJson: string): void;
  listApps(): InstalledApp[];
  appIcon(pkg: string): string | null;
  /** JSON {"yyyy-mm-dd": {pkg: ms}} */
  usage(): string;
  /** Android: JSON {"yyyy-mm-dd": ms} of time on private (incognito) tabs, kept a year. */
  privateTime(): string;
  /** JSON [{t, rule}]: when and which rule, never the site. */
  events(): string;
  /** JSON {today, partnerName, partnerPhone}: blocked tries today (this device or the account) and the partner the relay knows. */
  triesToday(): string;
  /** iOS: tries the shield counted while offline, as "yyyy-mm-dd|ms", oldest first. */
  queuedTries(): string[];
  /** iOS: drop the first n queued tries once the relay has them. */
  dropQueuedTries(n: number): void;
  /** The partner the block screen (and the iOS shield) offers to call. */
  setPartner(name: string | null, phone: string | null): void;
  /** Synced account the blocker reports blocked tries to (null to stop). */
  setAccount(relay: string | null, id: string | null, key: string | null): void;
  isVpnOn(): boolean;
  /** false = Android's consent dialog was shown; check isVpnOn() again on focus. */
  startVpn(): boolean;
  stopVpn(): void;
  openVpnSettings(): void;
  goHome(): void;
  /** JSON {apps, domains} blocked with the "Block this" tile, not yet in the policy. */
  quickAdds(): string;
  clearQuickAdds(): void;
  /** Android 13+: system prompt to add the "Block this" tile. false on older Android. */
  addTile(): boolean;
  currentLocation(): { lat: number; lng: number } | null;

  // ---- iOS only (Screen Time, DNS-over-HTTPS profile, Safari content blocker)
  /** Asks for Screen Time access (FamilyControls, .individual). true when granted. */
  requestScreenTime(): Promise<boolean>;
  /** Apple's app picker. Add-only: chosen apps, categories and sites get shielded. Resolves with the count. */
  pickApps(): Promise<number>;
  shieldCount(): number;
  /** Names of other browsers and VPN apps found on the iPhone. Nikao cannot block them by id, so the person deletes them. */
  bypassApps(): string[];
  /** DNS profile state. saved but not enabled = select "Nikao" in Settings → General → VPN & Device Management → DNS. */
  dnsStatus(): Promise<{ saved: boolean; enabled: boolean }>;
  /** Settings → Safari → Extensions → Nikao. */
  isContentBlockerOn(): Promise<boolean>;
  /** Last known state of the content blocker (refreshed when the app comes to the front). */
  contentBlockerOn(): boolean;
  openSettings(): void;
};

/** Native on Android and iOS. On web (desktop dashboard) every call is a harmless no-op. */
const stub: Record<string, () => unknown> = { listApps: () => [], usage: () => '{}', privateTime: () => '{}', events: () => '[]', triesToday: () => '{"today":0}', queuedTries: () => [], dropQueuedTries: () => {}, setAccount: () => {}, quickAdds: () => '{"apps":[],"domains":[]}', currentLocation: () => null };
const noop = new Proxy({}, { get: (_t, k) => stub[k as string] ?? (() => false) });
export default (Platform.OS === 'android' || Platform.OS === 'ios' ? requireNativeModule<NikaoLock>('NikaoLock') : noop) as NikaoLock;
