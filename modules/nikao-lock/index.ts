import { requireNativeModule } from 'expo';

type NikaoLock = {
  /** Enforce the cooldown until this epoch ms. Survives app kill and reboot. */
  startLock(untilMs: number): void;
  /** True once per launch that came from an NFC tag tap. */
  consumeTagLaunch(): boolean;
  isServiceEnabled(): boolean;
  openAccessibilitySettings(): void;
  /** Exempt from Doze/battery optimization, so the lock service isn't killed. */
  isBatteryUnrestricted(): boolean;
  requestBatteryUnrestricted(): void;
  /** App info screen, where Android 13+ hides "Allow restricted settings". */
  openAppInfo(): void;
};

export default requireNativeModule<NikaoLock>('NikaoLock');
