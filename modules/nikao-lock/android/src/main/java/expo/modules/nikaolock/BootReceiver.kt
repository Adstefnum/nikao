package expo.modules.nikaolock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.VpnService

/** Brings the DNS filter back after a reboot or app update, if the user had it on. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val on = ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE).getBoolean("vpn", false)
    if (on && VpnService.prepare(ctx) == null) FilterVpn.start(ctx)
    // Boot: was a boot skipped (safe mode)? Clock set by hand: did it jump? Both report to the partner.
    val r = goAsync()
    if (intent.action == Intent.ACTION_BOOT_COMPLETED) Tamper.booted(ctx) { r.finish() }
    else Tamper.check(ctx, force = true) { r.finish() }
  }
}
