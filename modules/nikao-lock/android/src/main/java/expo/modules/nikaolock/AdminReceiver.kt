package expo.modules.nikaolock

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Uninstall protection. While Nikao is an active device admin, Android refuses to
 * uninstall it and greys out Force stop and Clear storage in its app info. No admin
 * powers are used (only watch-login, the mildest policy). Strict mode closes the
 * screen where it is switched off; switching it off anyway reports to the partner.
 */
class AdminReceiver : DeviceAdminReceiver() {
  companion object {
    /** Shown on Android's activation screen. LockService finds this text to let that one screen through strict mode. */
    const val EXPLAIN = "Android won't uninstall Nikao while this is on."
  }

  override fun onEnabled(ctx: Context, intent: Intent) {
    val r = goAsync()
    Tamper.flag(ctx, "admin_off", false) { r.finish() }
  }

  override fun onDisableRequested(ctx: Context, intent: Intent): CharSequence =
    ctx.getString(R.string.nikao_admin_warning)

  override fun onDisabled(ctx: Context, intent: Intent) {
    val r = goAsync()
    Tamper.flag(ctx, "admin_off", true, "Uninstall protection switched off") { r.finish() }
  }
}
