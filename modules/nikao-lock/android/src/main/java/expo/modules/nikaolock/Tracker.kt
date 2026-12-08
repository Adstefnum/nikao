package expo.modules.nikaolock

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * App time tracking and block history, kept on the device. Foreground time per
 * package per day feeds the Insights screen and the usage-limit (allowance) rules.
 * Block history keeps only when and which rule, never the site or app: there is
 * nothing for someone opening the phone to read. Each try also goes to the synced
 * account (rule name, and a blocked website's host) for the partner's digest and the daily-try alert.
 */
object Tracker {
  private const val PREFS = "nikao_tracker"
  private const val KEEP_DAYS = 14
  private val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
  fun day(ms: Long = System.currentTimeMillis()): String = fmt.format(Date(ms))

  private var fgPkg: String? = null
  private var fgSince = 0L
  /** The browser in front is on a private (incognito) tab: its time also counts as private browsing. */
  private var fgPrivate = false
  @Volatile var fgPrivatePkg: String? = null; private set

  @Synchronized
  fun foreground(ctx: Context, pkg: String?, now: Long = System.currentTimeMillis()) {
    if (pkg == fgPkg) return
    flush(ctx, now)
    fgPkg = pkg
    fgSince = now
    fgPrivate = false
    fgPrivatePkg = null
  }

  @Synchronized
  fun setPrivate(ctx: Context, pkg: String, on: Boolean, now: Long = System.currentTimeMillis()) {
    if (pkg != fgPkg) return
    fgPrivatePkg = pkg
    if (on == fgPrivate) return
    flush(ctx, now)
    fgPrivate = on
  }

  /** Bank the current app's running time (also called before reading usage). */
  @Synchronized
  fun flush(ctx: Context, now: Long = System.currentTimeMillis()) {
    val pkg = fgPkg ?: return
    val ms = now - fgSince
    fgSince = now
    if (ms <= 0 || ms > 6 * 3600_000) return
    edit(ctx) { root ->
      val d = root.optJSONObject("usage")?.optJSONObject(day(now)) ?: JSONObject()
      d.put(pkg, d.optLong(pkg) + ms)
      root.getOrPut("usage").put(day(now), d)
      if (fgPrivate) root.getOrPut("private").let { it.put(day(now), it.optLong(day(now)) + ms) }
    }
  }

  /** JSON {"yyyy-mm-dd": ms} of time on private tabs, kept for a year (only a number per day). */
  fun privateJson(ctx: Context): String {
    flush(ctx)
    return (read(ctx).optJSONObject("private") ?: JSONObject()).toString()
  }

  /** Minutes per package for a day. */
  fun appMinutes(ctx: Context, d: String = day()): Map<String, Int> {
    flush(ctx)
    val o = read(ctx).optJSONObject("usage")?.optJSONObject(d) ?: return emptyMap()
    return o.keys().asSequence().associate { it.lowercase() to (o.optLong(it) / 60_000).toInt() }
  }

  fun usageJson(ctx: Context): String {
    flush(ctx)
    return (read(ctx).optJSONObject("usage") ?: JSONObject()).toString()
  }

  /**
   * A block hit. `count` = false for blocks the user adds (the "Block this" tile).
   * Tries per local day (same rules as shared/tries.js): hits within 60 s of the last
   * counted try are one try. Each counted try goes to the synced account at once
   * (queued while offline); the relay alerts the partner on the 3rd try of the day.
   */
  @Suppress("UNUSED_PARAMETER")
  fun blocked(ctx: Context, what: String, hit: Hit, count: Boolean = true) {
    val now = System.currentTimeMillis()
    edit(ctx) { root ->
      val ev = root.optJSONArray("events") ?: JSONArray()
      ev.put(JSONObject().put("t", now).put("rule", hit.name))
      while (ev.length() > 2000) ev.remove(0)
      root.put("events", ev)
    }
    if (count && countTry(ctx, now)) {
      queueTry(ctx, hit.name, siteOf(what), now)
      sendTries(ctx)
    }
  }

  private const val COLLAPSE_MS = 60_000L

  /** true if this hit is a new try (not within 60 s of the last one today). */
  @Synchronized
  private fun countTry(ctx: Context, now: Long): Boolean {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val today = day(now)
    val n = if (p.getString("tryDay", null) == today) p.getInt("tryN", 0) else 0
    val last = p.getLong("tryLast", 0)
    if (n > 0 && now - last in 0 until COLLAPSE_MS) return false
    p.edit().putString("tryDay", today).putInt("tryN", n + 1).putLong("tryLast", now).apply()
    return true
  }

  /** Block screen data: tries today (this phone or the account, whichever is higher) and the partner the relay knows. */
  fun triesJson(ctx: Context): String {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val today = day()
    val mine = if (p.getString("tryDay", null) == today) p.getInt("tryN", 0) else 0
    val acct = if (p.getString("acctDay", null) == today) p.getInt("acctN", 0) else 0
    return JSONObject().put("today", maxOf(mine, acct))
      .put("partnerName", p.getString("partnerName", null) ?: JSONObject.NULL)
      .put("partnerPhone", p.getString("partnerPhone", null) ?: JSONObject.NULL).toString()
  }

  /** The partner from the app's settings (the relay's answer replaces it when signed in). */
  fun setPartner(ctx: Context, name: String?, phone: String?) {
    val e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
    if (name.isNullOrBlank() || phone.isNullOrBlank()) e.remove("partnerName").remove("partnerPhone")
    else e.putString("partnerName", name).putString("partnerPhone", phone)
    e.apply()
  }

  /** Synced account for reporting, set by the app on link/unlink. */
  fun setAccount(ctx: Context, relay: String?, id: String?, key: String?) {
    val e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("relay", relay).putString("id", id).putString("key", key)
    if (id == null) e.remove("pending").remove("acctDay").remove("acctN").remove("partnerName").remove("partnerPhone")
    e.apply()
  }

  private val net = java.util.concurrent.Executors.newSingleThreadExecutor()

  /** The host of a blocked web address ("trello.com/c/…" → "trello.com"), else "" (an app's name stays on the phone). */
  private fun siteOf(what: String): String =
    what.substringBefore('/').substringBefore('?').lowercase().takeIf { Regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$").matches(it) }.orEmpty()

  @Synchronized
  private fun queueTry(ctx: Context, rule: String, site: String, at: Long) {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (p.getString("id", null) == null) return // no account: the local count is all there is
    val q = JSONArray(p.getString("pending", "[]"))
    q.put(JSONObject().put("rule", rule).put("site", site).put("day", day(at)).put("at", at))
    while (q.length() > 50) q.remove(0)
    p.edit().putString("pending", q.toString()).apply()
  }

  @Synchronized
  private fun takePending(ctx: Context): JSONArray {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val q = JSONArray(p.getString("pending", "[]"))
    p.edit().remove("pending").apply()
    return q
  }

  @Synchronized
  private fun putBack(ctx: Context, left: JSONArray) {
    if (left.length() == 0) return
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val q = JSONArray(p.getString("pending", "[]"))
    for (i in 0 until q.length()) left.put(q.get(i))
    while (left.length() > 50) left.remove(0)
    p.edit().putString("pending", left.toString()).apply()
  }

  /** Posts queued tries (rule name, local day, time). Offline or relay down: they wait for the next try or check. */
  fun sendTries(ctx: Context) {
    val app = ctx.applicationContext
    net.execute {
      val p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val relay = p.getString("relay", null) ?: return@execute
      val id = p.getString("id", null) ?: return@execute
      val key = p.getString("key", null) ?: return@execute
      val q = takePending(app)
      val left = JSONArray()
      for (i in 0 until q.length()) {
        val t = q.getJSONObject(i)
        val body = JSONObject(t.toString()).put("id", id).put("key", key).toString()
        try {
          val c = java.net.URL("$relay/api/account/event").openConnection() as java.net.HttpURLConnection
          c.requestMethod = "POST"
          c.doOutput = true
          c.connectTimeout = 10_000
          c.readTimeout = 10_000
          c.setRequestProperty("Content-Type", "application/json")
          c.outputStream.use { it.write(body.toByteArray()) }
          val code = c.responseCode
          if (code in 200..299) {
            val r = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
            val e = p.edit().putString("acctDay", t.optString("day")).putInt("acctN", r.optInt("today"))
            val partner = r.optJSONObject("partner")
            if (partner != null) e.putString("partnerName", partner.optString("name")).putString("partnerPhone", partner.optString("phone"))
            else if (r.has("partner")) e.remove("partnerName").remove("partnerPhone")
            e.apply()
          } else if (code >= 500) left.put(t)
          c.disconnect()
        } catch (_: Exception) { left.put(t) } // offline: try again later
      }
      putBack(app, left)
    }
  }

  /** [{t, rule}]; site names kept by older versions are dropped here. */
  fun eventsJson(ctx: Context): String {
    val ev = read(ctx).optJSONArray("events") ?: JSONArray()
    return JSONArray((0 until ev.length()).map { ev.getJSONObject(it).let { e -> JSONObject().put("t", e.optLong("t")).put("rule", e.optString("rule")) } }).toString()
  }

  private fun read(ctx: Context) =
    JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", null) ?: "{}")

  @Synchronized
  private fun edit(ctx: Context, f: (JSONObject) -> Unit) {
    val root = read(ctx)
    f(root)
    root.optJSONObject("usage")?.let { u ->
      val cutoff = day(System.currentTimeMillis() - KEEP_DAYS * 86_400_000L)
      u.keys().asSequence().toList().filter { it < cutoff }.forEach { u.remove(it) }
    }
    root.optJSONObject("private")?.let { u ->
      val cutoff = day(System.currentTimeMillis() - 400 * 86_400_000L)
      u.keys().asSequence().toList().filter { it < cutoff }.forEach { u.remove(it) }
    }
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("data", root.toString()).apply()
  }

  private fun JSONObject.getOrPut(k: String): JSONObject = optJSONObject(k) ?: JSONObject().also { put(k, it) }
}
