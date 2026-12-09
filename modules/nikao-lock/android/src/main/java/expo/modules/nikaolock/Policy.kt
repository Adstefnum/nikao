package expo.modules.nikaolock

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URLDecoder
import java.util.Calendar
import java.util.regex.Pattern

/**
 * Kotlin twin of shared/engine.js matching. The app compiles the policy in JS
 * (compile()) and hands the JSON here; this side only evaluates it, so the two
 * stay in step as long as the compiled shape does. Keep in sync with engine.js.
 */
class Rule(o: JSONObject) {
  val id: String = o.getString("id")
  val name: String = o.optString("name")
  val windows: List<IntArray> = o.optJSONArray("windows").list { a -> (a as JSONArray).let { intArrayOf(it.getInt(0), it.getInt(1), it.getInt(2)) } }
  val until = o.optLong("until")
  val pausedUntil = o.optLong("pausedUntil")
  val limitMin = o.optInt("limitMin")
  val frozen = o.optBoolean("frozen")
  val blockAll = o.optBoolean("blockAll")
  val domains: Set<String> = o.optJSONArray("domains").list { it as String }.toHashSet()
  val url = pattern(o.optString("url"))
  val text = pattern(o.optString("text"))
  /** Raw catalog patterns ("steamy … scenes"), matched like keywords. */
  val pat = pattern(o.optString("pattern"))
  /** Exception phrases removed from the text before the keyword check ("chicken breasts"). */
  val except = pattern(o.optString("except"))
  val title = pattern(o.optString("title"))
  /** Guards ("safe=off", ".apk") check the whole URL; other keywords only a search (engine.js wholeUrl). */
  val wholeUrl = o.optBoolean("wholeUrl")
  val apps: Set<String> = o.optJSONArray("apps").list { (it as String).lowercase() }.toHashSet()
  val allowDomains: Set<String> = o.optJSONArray("allowDomains").list { it as String }.toHashSet()
  val allowUrl = pattern(o.optString("allowUrl"))
  val place: JSONObject? = o.optJSONObject("place")

  /** Keyword or pattern hit in normalised text, as engine.js textHit(). */
  fun textHit(t: String): String? {
    if (text == null && pat == null) return null
    val s = except?.matcher(t)?.replaceAll(" ") ?: t
    text?.matcher(s)?.let { if (it.find()) return it.group() }
    pat?.matcher(s)?.let { if (it.find()) return it.group() }
    return null
  }

  fun active(now: Long, usage: Map<String, Int>): Boolean {
    if (pausedUntil > now) return false
    // Unknown location keeps the rule on (fail closed), as in engine.js.
    place?.let { p -> Where.near(p.getDouble("lat"), p.getDouble("lng"), p.getDouble("radius"))?.let { if (it != (p.optString("when") == "near")) return false } }
    val timed = windows.isNotEmpty() || until > 0
    if (timed && !inWindows(windows, now) && until <= now) return false
    return limitMin <= 0 || (usage[id] ?: 0) >= limitMin
  }
}

data class Hit(val rule: String, val name: String, val why: String)

object Policy {
  @Volatile var rules: List<Rule> = emptyList(); private set
  @Volatile var allowDomains: Set<String> = emptySet(); private set
  @Volatile var allowUrl: Pattern? = null; private set
  @Volatile var safe: Map<String, String> = emptyMap(); private set
  @Volatile var upstreamDoh = "https://family.cloudflare-dns.com/dns-query"; private set
  @Volatile var upstreamIp = "1.1.1.3"; private set
  @Volatile var blockUnsupportedBrowsers = false; private set
  @Volatile var strict = false; private set
  @Volatile var guardInstalls = false; private set
  /** Server-updatable screen words (lists.js ANDROID_GUARD); null = LockService's built-in defaults. */
  @Volatile var storeWords: Regex? = null; private set
  /** New installs from a store are allowed until then (an install window opened through the lock). */
  @Volatile var installsOpenUntil = 0L; private set
  @Volatile var settingsText: List<String>? = null; private set
  /** Social apps whose adult-post labels the blocker reads on screen. */
  @Volatile var feedApps: Set<String> = emptySet(); private set
  /** Chat apps: adult labels only, no keyword check (a confession to the partner must not close the chat). */
  @Volatile var labelApps: Set<String> = emptySet(); private set
  @Volatile var nsfwLabels: Regex? = null; private set
  /** package → screen markers of its short-video player (category "shorts"), and of private tabs. */
  @Volatile var shorts: Map<String, List<String>> = emptyMap(); private set
  @Volatile var privateMarkers: Map<String, List<String>> = emptyMap(); private set
  @Volatile var privateAlways: Set<String> = emptySet(); private set
  /** Free-host page check (lists.js ANDROID_GUARD.pageCheck): hosts whose subdomains are checked, the words, how many. */
  @Volatile var pageHosts: List<String> = emptyList(); private set
  @Volatile var pageWords: Regex? = null; private set
  @Volatile var pageMin = 2; private set
  /** Markers of private tabs to close (the image filter cannot see them). */
  @Volatile var blockPrivate: List<String> = emptyList(); private set
  /** "Block this" tile adds, enforced at once and merged into the policy by the app later. */
  @Volatile var quickApps: Set<String> = emptySet(); private set
  @Volatile var quickDomains: Set<String> = emptySet(); private set
  /** package → candidate URL bar view ids, for browsers whose address we can read. */
  @Volatile var browsers: Map<String, List<String>> = emptyMap(); private set
  @Volatile private var loadedAt = 0L

  private fun file(ctx: Context) = File(ctx.filesDir, "nikao-policy.json")

  fun save(ctx: Context, json: String) {
    file(ctx).writeText(json)
    loadedAt = 0
    load(ctx)
  }

  private val loader = java.util.concurrent.Executors.newSingleThreadExecutor()

  /** For the main thread: the policy holds big domain lists, so parse it on a worker. */
  fun loadAsync(ctx: Context) {
    val f = file(ctx)
    if (f.exists() && f.lastModified() != loadedAt) loader.execute { load(ctx) }
  }

  /** One parse at a time; callers that arrive meanwhile reuse its result. */
  @Synchronized fun load(ctx: Context) {
    val f = file(ctx)
    if (!f.exists() || f.lastModified() == loadedAt) return
    try {
      val o = JSONObject(f.readText())
      rules = o.optJSONArray("rules").list { Rule(it as JSONObject) }
      allowDomains = o.optJSONArray("allowDomains").list { it as String }.toHashSet()
      allowUrl = pattern(o.optString("allowUrl"))
      safe = o.optJSONObject("safe")?.let { s -> s.keys().asSequence().associateWith { s.getString(it) } } ?: emptyMap()
      o.optJSONObject("upstream")?.let { upstreamDoh = it.optString("doh", upstreamDoh); upstreamIp = it.optString("ip", upstreamIp) }
      blockUnsupportedBrowsers = o.optBoolean("blockUnsupportedBrowsers")
      strict = o.optBoolean("strict")
      guardInstalls = o.optBoolean("guardInstalls")
      installsOpenUntil = o.optLong("installsOpenUntil")
      o.optJSONObject("androidGuard")?.let { g ->
        storeWords = g.optString("storeWords").takeIf { it.isNotEmpty() }?.let { try { Regex(it, RegexOption.IGNORE_CASE) } catch (e: Exception) { null } }
        settingsText = g.optJSONArray("settingsText")?.list { it as String }?.takeIf { it.isNotEmpty() }
        feedApps = g.optJSONArray("feedApps").list { it as String }.toHashSet()
        labelApps = g.optJSONArray("labelApps").list { it as String }.toHashSet()
        nsfwLabels = g.optString("nsfwLabels").takeIf { it.isNotEmpty() }?.let { try { Regex(it, RegexOption.IGNORE_CASE) } catch (e: Exception) { null } }
        shorts = g.optJSONObject("shorts").lists()
        privateMarkers = g.optJSONObject("privateMarkers").lists()
        privateAlways = g.optJSONArray("privateAlways").list { it as String }.toHashSet()
        blockPrivate = g.optJSONArray("blockPrivate").list { it as String }
        g.optJSONObject("pageCheck")?.let { pc ->
          pageHosts = pc.optJSONArray("hosts").list { it as String }
          pageWords = pageWordsRegex(pc.optJSONArray("words").list { it as String })
          pageMin = pc.optInt("min", 2)
        }
      }
      browsers = o.optJSONObject("browsers")?.let { b -> b.keys().asSequence().associateWith { k -> b.getJSONArray(k).list { it as String } } } ?: emptyMap()
      loadedAt = f.lastModified()
    } catch (e: Exception) {
      android.util.Log.e("Nikao", "bad policy", e)
    }
  }

  private fun quickPrefs(ctx: Context) = ctx.getSharedPreferences("nikao_quick", Context.MODE_PRIVATE)

  fun loadQuick(ctx: Context) {
    val p = quickPrefs(ctx)
    quickApps = p.getStringSet("apps", emptySet())!!.toHashSet()
    quickDomains = p.getStringSet("domains", emptySet())!!.toHashSet()
  }

  fun addQuick(ctx: Context, app: String?, domain: String?) {
    val p = quickPrefs(ctx)
    p.edit()
      .putStringSet("apps", p.getStringSet("apps", emptySet())!! + listOfNotNull(app?.lowercase()))
      .putStringSet("domains", p.getStringSet("domains", emptySet())!! + listOfNotNull(domain))
      .commit() // on disk before anything can kill the process
    loadQuick(ctx)
  }

  fun quickJson(ctx: Context): String {
    loadQuick(ctx)
    return JSONObject().put("apps", JSONArray(quickApps.toList())).put("domains", JSONArray(quickDomains.toList())).toString()
  }

  fun clearQuick(ctx: Context) { quickPrefs(ctx).edit().clear().apply(); loadQuick(ctx) }

  private val quickHit = Hit("quick", "Blocked on the go", "Added with the Block this tile")

  private fun allowed(r: Rule, host: String, key: String) =
    domainIn(host, allowDomains) || allowUrl?.matcher(key)?.find() == true ||
      domainIn(host, r.allowDomains) || r.allowUrl?.matcher(key)?.find() == true

  fun matchUrl(url: String, now: Long, usage: Map<String, Int>): Hit? {
    val key = urlKey(url)
    val host = key.split('/', '?', '#', ':')[0]
    val search = normText("$host ${searchText(url)}")
    val whole = normText(key)
    val community = domainIn(host, COMMUNITY_HOSTS)
    val freeOfKeywords = KEYWORD_FREE_HOSTS.any { if ('/' in it) key.startsWith(it) else host == it }
    if (domainIn(host, quickDomains)) return quickHit.copy(why = host)
    for (r in rules) {
      if (!r.active(now, usage) || allowed(r, host, key)) continue
      if (r.blockAll) return Hit(r.id, r.name, "Whole internet blocked")
      if (domainIn(host, r.domains)) return Hit(r.id, r.name, host)
      if (r.url?.matcher(key)?.find() == true) return Hit(r.id, r.name, "Blocked page")
      if (freeOfKeywords) continue
      r.textHit(if (r.wholeUrl || community) whole else search)?.let { return Hit(r.id, r.name, "Keyword \"$it\"") }
    }
    return null
  }

  fun matchDomain(host: String, now: Long, usage: Map<String, Int>): Hit? {
    val h = host.lowercase().trimEnd('.')
    if (domainIn(h, quickDomains)) return quickHit.copy(why = h)
    for (r in rules) {
      if (!r.active(now, usage) || allowed(r, h, h)) continue
      if (r.blockAll || domainIn(h, r.domains) || r.url?.matcher(h)?.find() == true || r.textHit(h) != null)
        return Hit(r.id, r.name, h)
    }
    return null
  }

  fun matchText(s: String, now: Long, usage: Map<String, Int>): Hit? {
    val t = normText(s)
    for (r in rules) {
      if (!r.active(now, usage)) continue
      r.textHit(t)?.let { return Hit(r.id, r.name, "Keyword \"$it\"") }
    }
    return null
  }

  fun matchApp(pkg: String, now: Long, usage: Map<String, Int>): Hit? {
    val id = pkg.lowercase()
    if (id in quickApps) return quickHit.copy(why = pkg)
    return rules.firstOrNull { it.active(now, usage) && id in it.apps }?.let { Hit(it.id, it.name, pkg) }
  }

  fun frozen(now: Long, usage: Map<String, Int>): Rule? = rules.firstOrNull { it.frozen && it.active(now, usage) }

  /** Minutes used today per rule with an allowance (sum of its apps' foreground time). */
  fun ruleUsage(appMinutes: Map<String, Int>): Map<String, Int> =
    rules.filter { it.limitMin > 0 }.associate { r -> r.id to r.apps.sumOf { appMinutes[it] ?: 0 } }
}

/**
 * Last known location, for blocks limited to a place (AppBlock's location condition).
 * Updated passively by LockService; null when unknown or not permitted.
 */
object Where {
  @Volatile var lat = 0.0; @Volatile var lng = 0.0; @Volatile var at = 0L

  fun set(l: android.location.Location) { lat = l.latitude; lng = l.longitude; at = System.currentTimeMillis() }

  /** null = unknown. A fix older than 30 min is unknown too (no background location), so the block stays on. */
  fun near(pLat: Double, pLng: Double, radius: Double): Boolean? {
    if (at == 0L || System.currentTimeMillis() - at > 30 * 60_000L) return null
    val out = FloatArray(1)
    android.location.Location.distanceBetween(lat, lng, pLat, pLng, out)
    return out[0] <= radius
  }
}

// ---------------------------------------------------------------- helpers

fun <T> JSONArray?.list(f: (Any) -> T): List<T> = if (this == null) emptyList() else (0 until length()).map { f(get(it)) }
private fun JSONObject?.lists(): Map<String, List<String>> =
  this?.let { o -> o.keys().asSequence().associateWith { k -> o.optJSONArray(k).list { it as String } } } ?: emptyMap()

private fun pattern(src: String?): Pattern? = if (src.isNullOrEmpty()) null else try {
  Pattern.compile(src)
} catch (e: Exception) {
  android.util.Log.e("Nikao", "bad pattern $src", e); null
}

// ponytail: copy of lists.js KEYWORD_FREE_HOSTS; send it with the catalog if it starts to change.
/** Sign-in pages: long random tokens, never adult content. Keywords don't apply there (engine.js matchUrl). */
val KEYWORD_FREE_HOSTS = listOf(
  "accounts.google.com", "accounts.youtube.com", "myaccount.google.com", "login.microsoftonline.com", "login.live.com",
  "login.microsoft.com", "appleid.apple.com", "idmsa.apple.com", "login.yahoo.com", "auth.openai.com", "id.atlassian.com",
  "login.salesforce.com", "github.com/login", "github.com/sessions",
)
// ponytail: copy of lists.js COMMUNITY_HOSTS; send it with the catalog if it starts to change.
/** Sites where a path names a community ("reddit.com/r/<sub>"): keywords check the whole address there. */
val COMMUNITY_HOSTS = setOf("reddit.com", "redd.it", "x.com", "twitter.com", "tumblr.com", "t.me", "telegram.me")
private val SEARCH_PARAMS = setOf("q", "oq", "as_q", "as_epq", "as_oq", "as_eq", "query", "p", "search", "search_query", "text", "wd", "k", "keyword", "keywords", "term", "s")
private val QUERY_PART = Regex("[?&#;]([^=&#;]*)=([^&#;]*)")
private val SEARCH_PATH = Regex("/search/([^?#]*)", RegexOption.IGNORE_CASE)
/** A parameter name decoded ("%71" is "q" to the server). */
private fun paramName(n: String) = try { java.net.URLDecoder.decode(n, "UTF-8").lowercase() } catch (_: Exception) { n.lowercase() }
/** engine.js searchText: what a URL searches for. A word in an ordinary page's path or a token is not a search. */
fun searchText(url: String): String =
  (QUERY_PART.findAll(url).filter { paramName(it.groupValues[1]) in SEARCH_PARAMS }.map { it.groupValues[2] } +
    listOfNotNull(SEARCH_PATH.find(url)?.groupValues?.get(1))).joinToString(" ")

fun urlKey(url: String) = url.trim().lowercase().replace(Regex("^https?://"), "").removePrefix("www.")

/** Same regex as pageHit() in engine.js: any of the words, as a whole word. */
fun pageWordsRegex(words: List<String>): Regex? =
  if (words.isEmpty()) null else Regex("(?<![\\p{L}\\p{N}])(" + words.joinToString("|") { Regex.escape(it) } + ")(?![\\p{L}\\p{N}])")

/** Same as pageHit() in engine.js: the different words found in the raw HTML, when at least [min], else null. */
fun pageHit(html: String, words: Regex, min: Int): Set<String>? {
  val t = java.text.Normalizer.normalize(html.take(512 * 1024).lowercase(), java.text.Normalizer.Form.NFKD).replace(Regex("[\\u0300-\\u036f]"), "")
  val found = words.findAll(t).map { it.groupValues[1] }.toSet()
  return if (found.size >= min) found else null
}

fun normText(s: String): String {
  val t = s.lowercase().replace('+', ' ')
  return try { URLDecoder.decode(t.replace("%(?![0-9a-f]{2})".toRegex(), "%25"), "UTF-8") } catch (e: Exception) { t }
}

fun domainIn(host: String, set: Set<String>): Boolean {
  if (set.isEmpty()) return false
  var h = host
  while (true) {
    if (h in set) return true
    val i = h.indexOf('.')
    if (i < 0) return false
    h = h.substring(i + 1)
  }
}

fun inWindows(windows: List<IntArray>, now: Long): Boolean {
  val c = Calendar.getInstance().apply { timeInMillis = now }
  val day = c.get(Calendar.DAY_OF_WEEK) - 1 // 0 = Sunday, as in JS
  val t = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE)
  val prev = (day + 6) % 7
  return windows.any { (mask, s, e) ->
    if (s < e) mask and (1 shl day) != 0 && t >= s && t < e
    else (mask and (1 shl day) != 0 && t >= s) || (mask and (1 shl prev) != 0 && t < e)
  }
}
