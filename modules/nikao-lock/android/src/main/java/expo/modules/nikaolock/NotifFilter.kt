package expo.modules.nikaolock

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Notification blocking: notifications from blocked apps, or whose text hits a
 * blocked keyword (a lewd preview from any app), are removed as they arrive.
 */
class NotifFilter : NotificationListenerService() {
  companion object { @Volatile var connected = false; private set }

  override fun onListenerConnected() {
    connected = true
    // Bound early at boot: bring the DNS filter up without waiting for BOOT_COMPLETED.
    val vpnOn = getSharedPreferences("nikao_lock", MODE_PRIVATE).getBoolean("vpn", false)
    if (vpnOn && !FilterVpn.running && android.net.VpnService.prepare(this) == null) try { FilterVpn.start(this) } catch (_: Exception) {}
    activeNotifications?.forEach { check(it) }
  }

  override fun onListenerDisconnected() { connected = false }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    Tamper.check(this) // throttled
    check(sbn)
  }

  private fun check(sbn: StatusBarNotification) {
    if (sbn.packageName == packageName) return
    Policy.loadAsync(this)
    val now = System.currentTimeMillis()
    val usage = if (Policy.rules.any { it.limitMin > 0 }) Policy.ruleUsage(Tracker.appMinutes(this)) else emptyMap()
    val e = sbn.notification.extras
    val text = listOf(Notification.EXTRA_TITLE, Notification.EXTRA_TEXT, Notification.EXTRA_BIG_TEXT, Notification.EXTRA_SUB_TEXT)
      .mapNotNull { e.getCharSequence(it)?.toString() }.joinToString(" ")
    if (Policy.matchApp(sbn.packageName, now, usage) != null || (text.isNotBlank() && Policy.matchText(text, now, usage) != null)) {
      try { cancelNotification(sbn.key) } catch (_: Exception) {}
    }
  }
}
