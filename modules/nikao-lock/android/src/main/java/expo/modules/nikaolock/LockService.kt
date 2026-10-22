package expo.modules.nikaolock

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

// Packages a cooldown never bounces: dialers/in-call UI (calling the partner,
// emergency calls), WhatsApp (the partner is alerted there and may call back on it)
// and "android" (system dialogs like the power menu).
// ponytail: WhatsApp is let through whole; narrow to its call screen if testers abuse it.
private val ALLOWED = setOf(
  "android",
  "com.android.dialer",
  "com.google.android.dialer",
  "com.samsung.android.dialer",
  "com.android.incallui",
  "com.samsung.android.incallui",
  "com.android.server.telecom",
  "com.android.phone",
  "com.android.emergency",
  "com.whatsapp",
  "com.whatsapp.w4b",
)

internal fun lockUntil(ctx: Context): Long =
  ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE).getLong("until", 0)

/**
 * While a cooldown is active, any window that isn't Nikao (launcher, recents,
 * settings, other apps, notification shade) sends the user back to the cooldown.
 * Android restarts enabled accessibility services on boot, so a reboot doesn't escape it.
 */
class LockService : AccessibilityService() {
  private var lastBounce = 0L

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    val now = System.currentTimeMillis()
    if (now >= lockUntil(this) || pkg == packageName || pkg in ALLOWED) return
    // ponytail: 400ms debounce, systemui fires several events per shade pull
    if (now - lastBounce < 400) return
    lastBounce = now

    if (pkg == "com.android.systemui") performGlobalAction(GLOBAL_ACTION_BACK)
    // Plain launch: the app reopens on the cooldown (or home redirects there).
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
    }
  }

  override fun onInterrupt() {}
}
