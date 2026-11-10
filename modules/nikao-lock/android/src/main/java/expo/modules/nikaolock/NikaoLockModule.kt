package expo.modules.nikaolock

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.net.VpnService
import android.util.Base64
import java.io.ByteArrayOutputStream
import android.nfc.NfcAdapter
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NikaoLockModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // Only a real tag tap may start a cooldown; nikao://sos from a web page or another
  // app arrives as a plain VIEW intent and is ignored.
  // ponytail: an installed malicious app could still forge a Tag parcel; a separate
  // non-exported activity + foreground dispatch would close that if it ever matters.
  private fun isTagTap(intent: Intent?) =
    intent?.action == NfcAdapter.ACTION_NDEF_DISCOVERED &&
      intent.hasExtra(NfcAdapter.EXTRA_TAG) &&
      intent.hasExtra(NfcAdapter.EXTRA_NDEF_MESSAGES) &&
      intent.data?.toString() == "nikao://sos"

  private val prefs get() = ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE)
  private val VPN_CONSENT = 4711

  private fun startVpnNow() {
    prefs.edit().putBoolean("vpn", true).apply()
    FilterVpn.start(ctx)
  }

  private var tagPending = false
  private var initialChecked = false

  override fun definition() = ModuleDefinition {
    Name("NikaoLock")

    OnNewIntent { intent ->
      initialChecked = true
      tagPending = isTagTap(intent)
    }

    Function("consumeTagLaunch") {
      if (!initialChecked) {
        initialChecked = true
        tagPending = isTagTap(appContext.currentActivity?.intent)
      }
      tagPending.also { tagPending = false }
    }

    Function("startLock") { untilMs: Double ->
      ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE)
        .edit().putLong("until", untilMs.toLong()).apply()
    }

    Function("isServiceEnabled") {
      val mine = ComponentName(ctx, LockService::class.java)
      Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == mine } == true &&
        LockService.instance != null // switched on but not running (e.g. after a crash) = off
    }

    Function("openAccessibilitySettings") {
      ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    // Notification blocking (NotifFilter): Android's "Notification access" switch.
    Function("isNotifAccessOn") {
      androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName)
    }

    Function("openNotifAccessSettings") {
      ctx.startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("isBatteryUnrestricted") {
      (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)
    }

    // System dialog: "Let Nikao always run in the background?"
    Function("requestBatteryUnrestricted") {
      ctx.startActivity(
        Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    // Uninstall protection (AdminReceiver): Android refuses to uninstall an active device admin.
    Function("isAdminOn") { Tamper.adminActive(ctx) }

    Function("requestAdmin") {
      LockService.adminAskUntil = System.currentTimeMillis() + 2 * 60_000
      val i = Intent(android.app.admin.DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
        .putExtra(android.app.admin.DevicePolicyManager.EXTRA_DEVICE_ADMIN, Tamper.admin(ctx))
        .putExtra(android.app.admin.DevicePolicyManager.EXTRA_ADD_EXPLANATION, "${AdminReceiver.EXPLAIN} To remove Nikao one day, switch this off first. Your partner is told when it is switched off.")
      appContext.currentActivity?.startActivity(i) ?: ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("openAppInfo") {
      ctx.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    // ---- blocking engine bridge (policy compiled in JS by shared/engine.js)

    Function("setPolicy") { compiledJson: String -> Policy.save(ctx, compiledJson) }

    /** Every installed app with a launcher icon, plus browsers: for picking apps to block. */
    Function("listApps") {
      val pm = ctx.packageManager
      val browsers = pm.queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("http://example.com")), PackageManager.MATCH_ALL)
        .map { it.activityInfo.packageName }.toSet()
      val launchable = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        .map { it.activityInfo.packageName }.toSet()
      (launchable + browsers).filter { it != ctx.packageName }.mapNotNull { pkg ->
        try {
          val ai = pm.getApplicationInfo(pkg, 0)
          mapOf(
            "id" to pkg,
            "label" to pm.getApplicationLabel(ai).toString(),
            "system" to (ai.flags and ApplicationInfo.FLAG_SYSTEM != 0),
            "category" to (if (android.os.Build.VERSION.SDK_INT >= 26) ApplicationInfo.getCategoryTitle(ctx, ai.category)?.toString() else null),
            "browser" to (pkg in browsers),
          )
        } catch (e: Exception) { null }
      }.sortedBy { (it["label"] as String).lowercase() }
    }

    /** 96px PNG as a data URI. */
    Function("appIcon") { pkg: String ->
      try {
        val d = ctx.packageManager.getApplicationIcon(pkg)
        val bmp = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
        d.setBounds(0, 0, 96, 96)
        d.draw(Canvas(bmp))
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
        "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
      } catch (e: Exception) { null }
    }

    /** {"yyyy-mm-dd": {"pkg": ms}} for the last 14 days. */
    Function("usage") { Tracker.usageJson(ctx) }
    Function("privateTime") { Tracker.privateJson(ctx) }
    /** Recent blocks: [{t, what, rule, why}]. */
    Function("events") { Tracker.eventsJson(ctx) }

    Function("triesToday") { Tracker.triesJson(ctx) }
    Function("setPartner") { name: String?, phone: String? -> Tracker.setPartner(ctx, name, phone) }

    Function("setAccount") { relay: String?, id: String?, key: String? -> Tracker.setAccount(ctx, relay, id, key) }

    Function("isVpnOn") { FilterVpn.running }

    /** Starts the DNS filter; returns false when Android first needs the user's OK (dialog shown). */
    Function("startVpn") {
      val consent = VpnService.prepare(ctx)
      if (consent == null) { startVpnNow(); true }
      else {
        appContext.currentActivity?.startActivityForResult(consent, VPN_CONSENT)
        false
      }
    }

    OnActivityResult { _, result ->
      if (result.requestCode == VPN_CONSENT && result.resultCode == Activity.RESULT_OK) startVpnNow()
    }

    Function("stopVpn") {
      prefs.edit().putBoolean("vpn", false).apply()
      FilterVpn.stop(ctx)
    }

    /** Android VPN settings, where "Always-on VPN" and "Block connections without VPN" live. */
    Function("openVpnSettings") {
      ctx.startActivity(Intent(Settings.ACTION_VPN_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /** Things blocked with the "Block this" tile, not yet folded into the policy: {apps, domains}. */
    Function("quickAdds") { Policy.quickJson(ctx) }
    Function("clearQuickAdds") { Policy.clearQuick(ctx) }

    /** Android 13+: ask to add the "Block this" tile to Quick Settings. */
    Function("addTile") {
      if (android.os.Build.VERSION.SDK_INT >= 33) {
        val sbm = ctx.getSystemService(android.app.StatusBarManager::class.java)
        sbm.requestAddTileService(ComponentName(ctx, BlockTile::class.java), "Block this", android.graphics.drawable.Icon.createWithResource(ctx, android.R.drawable.ic_lock_lock), ctx.mainExecutor) {}
        true
      } else false
    }

    /** Last known {lat, lng}, or null. Needs location permission (asked by the app). */
    Function("currentLocation") {
      val lm = ctx.getSystemService(Context.LOCATION_SERVICE) as android.location.LocationManager
      try {
        listOf(android.location.LocationManager.GPS_PROVIDER, android.location.LocationManager.NETWORK_PROVIDER, android.location.LocationManager.PASSIVE_PROVIDER)
          .mapNotNull { lm.getLastKnownLocation(it) }.maxByOrNull { it.time }
          ?.let { mapOf("lat" to it.latitude, "lng" to it.longitude) }
      } catch (e: SecurityException) { null }
    }

    Function("goHome") {
      ctx.startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
