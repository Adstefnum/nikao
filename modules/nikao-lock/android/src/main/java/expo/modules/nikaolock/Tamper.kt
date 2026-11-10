package expo.modules.nikaolock

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import android.net.ConnectivityManager
import android.os.Build
import android.os.SystemClock
import android.os.UserManager
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors
import kotlin.math.abs

/**
 * Ways around Nikao that can't be blocked are reported: the phone posts
 * {type, detail, at} to the relay (/api/account/event), which WhatsApps the partner
 * (types in relay/api/account/_event.js TAMPER). A state is reported once when it
 * turns bad and again only after it was fixed. Unsent reports wait for the network.
 * A heartbeat every 6 hours lets the relay notice a phone where Nikao went silent
 * (uninstalled, force-stopped, data cleared, phone kept in safe mode).
 */
object Tamper {
  private const val PREFS = "nikao_tamper"
  private const val CHECK_MS = 10 * 60_000L
  private const val BEAT_MS = 6 * 3600_000L
  private const val CLOCK_JUMP_MS = 10 * 60_000L
  private val bg = Executors.newSingleThreadExecutor()
  @Volatile private var lastCheck = 0L

  fun admin(ctx: Context) = ComponentName(ctx, AdminReceiver::class.java)
  fun adminActive(ctx: Context) =
    (ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager).isAdminActive(admin(ctx))

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Cheap to call on every event: runs the state checks at most every 10 minutes. */
  fun check(ctx: Context, force: Boolean = false, done: (() -> Unit)? = null) {
    val up = SystemClock.elapsedRealtime()
    if (!force && lastCheck != 0L && up - lastCheck < CHECK_MS) { done?.invoke(); return }
    lastCheck = up
    val app = ctx.applicationContext
    bg.execute { try { run(app) } catch (e: Exception) { android.util.Log.w("Nikao", "tamper", e) } finally { done?.invoke() } }
  }

  /** A switch that should stay on was seen off (or on again). */
  fun flag(ctx: Context, type: String, bad: Boolean, detail: String = "", done: (() -> Unit)? = null) {
    val app = ctx.applicationContext
    bg.execute { try { mark(app, prefs(app), type, bad, detail); flush(app) } finally { done?.invoke() } }
  }

  /** A one-off event (clock jump, missed boot, user switch). */
  fun event(ctx: Context, type: String, detail: String = "", done: (() -> Unit)? = null) {
    val app = ctx.applicationContext
    bg.execute { try { queue(prefs(app), type, detail); flush(app) } finally { done?.invoke() } }
  }

  /** BOOT_COMPLETED: a jump of 2+ in Android's boot count = a boot where Nikao never started (safe mode). */
  fun booted(ctx: Context, done: (() -> Unit)? = null) {
    val app = ctx.applicationContext
    bg.execute {
      try {
        Policy.load(app)
        val p = prefs(app)
        val n = Settings.Global.getInt(app.contentResolver, Settings.Global.BOOT_COUNT, -1)
        val last = p.getInt("boots", -1)
        if (Policy.strict && n > 0 && last > 0 && n - last >= 2) queue(p, "missed_boot", "${n - last - 1} boot(s) without Nikao")
        p.edit().putInt("boots", n).apply()
        run(app)
      } catch (e: Exception) { android.util.Log.w("Nikao", "tamper", e) } finally { done?.invoke() }
    }
  }

  private fun run(ctx: Context) {
    Policy.load(ctx)
    val p = prefs(ctx)
    val cr = ctx.contentResolver
    // Switches Nikao turned on: report when one goes off. Not in the first minutes
    // after boot, while Android is still starting the services.
    if (SystemClock.elapsedRealtime() > 3 * 60_000) {
      guard(ctx, p, "blocker_off", LockService.instance != null, confirm = true)
      val vpnWanted = ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE).getBoolean("vpn", false)
      if (vpnWanted) guard(ctx, p, "vpn_off", FilterVpn.running, confirm = true)
      guard(ctx, p, "notif_off", androidx.core.app.NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName), confirm = true)
    }
    guard(ctx, p, "admin_off", adminActive(ctx))
    // Settings that open a way around, checked once protection is fully on (strict mode).
    if (Policy.strict) {
      mark(ctx, p, "adb", Settings.Global.getInt(cr, Settings.Global.ADB_ENABLED, 0) == 1)
      mark(ctx, p, "auto_time", Settings.Global.getInt(cr, Settings.Global.AUTO_TIME, 1) == 0)
      mark(ctx, p, "private_dns", privateDns(ctx))
      mark(ctx, p, "work_profile", (ctx.getSystemService(Context.USER_SERVICE) as UserManager).userProfiles.size > 1)
    }
    clock(p)
    beat(ctx, p)
    flush(ctx)
    Tracker.sendTries(ctx) // blocked tries that waited for the network
  }

  private fun guard(ctx: Context, p: SharedPreferences, type: String, on: Boolean, confirm: Boolean = false) {
    if (on) { p.edit().putBoolean("was:$type", true).apply(); mark(ctx, p, type, false); return }
    if (p.getBoolean("was:$type", false)) mark(ctx, p, type, true, confirm = confirm)
  }

  /** Report a state once when it turns bad; `confirm` waits for a second check first (startup races). */
  private fun mark(ctx: Context, p: SharedPreferences, type: String, bad: Boolean, detail: String = "", confirm: Boolean = false) {
    val reported = p.getStringSet("reported", emptySet())!!
    if (!bad) {
      if (type in reported || p.getBoolean("pend:$type", false)) p.edit().putStringSet("reported", reported - type).remove("pend:$type").apply()
      return
    }
    if (type in reported) return
    if (confirm && !p.getBoolean("pend:$type", false)) { p.edit().putBoolean("pend:$type", true).apply(); return }
    p.edit().putStringSet("reported", reported + type).remove("pend:$type").apply()
    queue(p, type, detail)
  }

  private fun privateDns(ctx: Context): Boolean {
    if (Build.VERSION.SDK_INT < 28) return false
    val cm = ctx.getSystemService(ConnectivityManager::class.java) ?: return false
    @Suppress("DEPRECATION")
    return try { cm.allNetworks.any { cm.getLinkProperties(it)?.privateDnsServerName != null } } catch (_: Exception) { false }
  }

  /** Wall clock against time since boot: a gap = the clock was changed (schedules, timers and cooldowns use it). */
  private fun clock(p: SharedPreferences) {
    val wall = System.currentTimeMillis()
    val up = SystemClock.elapsedRealtime()
    val w0 = p.getLong("wall", 0)
    val u0 = p.getLong("up", 0)
    if (Policy.strict && w0 > 0 && up >= u0) {
      val drift = (wall - w0) - (up - u0)
      if (abs(drift) > CLOCK_JUMP_MS) queue(p, "clock", "${drift / 60_000} min")
    }
    p.edit().putLong("wall", wall).putLong("up", up).apply()
  }

  private fun beat(ctx: Context, p: SharedPreferences) {
    val now = System.currentTimeMillis()
    if (abs(now - p.getLong("beatAt", 0)) < BEAT_MS) return
    val code = post(ctx, JSONObject().put("beat", true))
    if (code in 200..299) p.edit().putLong("beatAt", now).apply()
  }

  private fun queue(p: SharedPreferences, type: String, detail: String) {
    val q = JSONArray(p.getString("pending", "[]"))
    q.put(JSONObject().put("type", type).put("detail", detail.take(80)).put("at", System.currentTimeMillis()))
    while (q.length() > 20) q.remove(0)
    p.edit().putString("pending", q.toString()).apply()
  }

  /** Sends what is pending; keeps it if offline, drops it if the relay refuses it. */
  private fun flush(ctx: Context) {
    val p = prefs(ctx)
    val q = JSONArray(p.getString("pending", "[]"))
    if (q.length() == 0) return
    val left = JSONArray()
    for (i in 0 until q.length()) {
      val code = post(ctx, JSONObject().put("tamper", q.getJSONObject(i)))
      if (code < 0 || code >= 500) left.put(q.getJSONObject(i)) // no account yet, offline or relay down: try later
    }
    p.edit().putString("pending", left.toString()).apply()
  }

  /** HTTP status, or -1 when there is no account or no network. Runs on `bg`. */
  private fun post(ctx: Context, body: JSONObject): Int {
    val t = ctx.getSharedPreferences("nikao_tracker", Context.MODE_PRIVATE)
    val relay = t.getString("relay", null) ?: return -1
    body.put("id", t.getString("id", null) ?: return -1).put("key", t.getString("key", null) ?: return -1)
    return try {
      val c = java.net.URL("$relay/api/account/event").openConnection() as java.net.HttpURLConnection
      c.requestMethod = "POST"
      c.doOutput = true
      c.connectTimeout = 10_000
      c.readTimeout = 10_000
      c.setRequestProperty("Content-Type", "application/json")
      c.outputStream.use { it.write(body.toString().toByteArray()) }
      c.responseCode.also { c.disconnect() }
    } catch (_: Exception) { -1 }
  }
}
