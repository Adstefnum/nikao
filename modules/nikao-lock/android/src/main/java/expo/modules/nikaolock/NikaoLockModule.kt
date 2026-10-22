package expo.modules.nikaolock

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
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
        ?.any { ComponentName.unflattenFromString(it) == mine } == true
    }

    Function("openAccessibilitySettings") {
      ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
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

    Function("openAppInfo") {
      ctx.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }
}
