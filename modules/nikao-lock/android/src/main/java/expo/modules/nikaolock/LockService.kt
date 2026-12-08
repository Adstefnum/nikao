package expo.modules.nikaolock

import android.Manifest
import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.net.VpnService
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo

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

// Never blocked by rules: the phone must stay usable (home screen, calls, system UI).
private val NEVER_BLOCK = ALLOWED + setOf("com.android.systemui")

private val SETTINGS = setOf(
  "com.android.settings", "com.samsung.android.settings", "com.miui.securitycenter", "com.coloros.safecenter",
  "com.google.android.packageinstaller", "com.android.packageinstaller", "com.samsung.android.packageinstaller",
  "com.samsung.android.lool", "com.samsung.android.sm.devicesecurity", "com.google.android.permissioncontroller",
)
// Settings screens strict mode guards: anything showing Nikao itself (app info,
// uninstall, force stop, accessibility toggle) and the ways around the DNS filter.
private val INSTALLERS = setOf("com.google.android.packageinstaller", "com.android.packageinstaller", "com.samsung.android.packageinstaller")
private val STORES = setOf("com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket", "com.xiaomi.market", "com.heytap.market", "com.oppo.market", "com.aurora.store", "org.fdroid.fdroid")
// Store pages for apps that get around the filter. Matched against the page text
// only while an Install/Get button is on screen, so browsing the store still works.
private val BYPASS_APP = Regex("\\b(vpn|proxy|proxies|tor|onion|unblock\\w*|private (dns|browser)|incognito|dns changer|tunnel|firewall|browser|anonymous|hide ip)\\b", RegexOption.IGNORE_CASE)
// Second users, Private space, Secure Folder and app clones run apps where Nikao isn't.
// With "Nikao" on screen these mean app info, uninstall, the accessibility or VPN switch, or device admin.
private const val GUARD_SETTINGS = false
private val STOP_WORDS = listOf("Uninstall", "Force stop", "Disable", "Deactivate", "Turn off", "Clear storage", "Clear data", "Use Nikao", "Remove", "Restrict")
private val GUARDED_TEXT = listOf(
  "Private DNS", "Always-on VPN", "Private DNS provider hostname", "Safe mode", "Reset app preferences", "Developer options",
  "Add user", "Add guest", "Multiple users", "Allow multiple users", "Private space", "Secure Folder", "Second space", "Dual apps", "Dual Messenger", "Clone apps", "App twin", "Parallel apps",
  // Date & time: schedules, timers and cooldowns run on the clock.
  "Set time automatically", "Automatic date and time", "Automatic date & time", "Use network-provided time",
)

/** Opens the React Native block screen (app/blocked.tsx) on top of whatever was blocked. */
internal fun showBlocked(ctx: Context, title: String, what: String, why: String) = ctx.startActivity(blockedIntent(ctx, title, what, why))

internal fun blockedIntent(ctx: Context, title: String, what: String, why: String): Intent {
  val uri = Uri.Builder().scheme("nikao").authority("blocked")
    .appendQueryParameter("title", title).appendQueryParameter("what", what).appendQueryParameter("why", why)
    // A new value per block, so an open block screen (SINGLE_TOP) reads the try count again.
    .appendQueryParameter("at", System.currentTimeMillis().toString()).build()
  return Intent(Intent.ACTION_VIEW, uri).setPackage(ctx.packageName)
    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
}

internal fun lockUntil(ctx: Context): Long =
  ctx.getSharedPreferences("nikao_lock", Context.MODE_PRIVATE).getLong("until", 0)

/**
 * One accessibility service does all on-device enforcement:
 * - cooldown and Frozen blocks: any window that isn't Nikao bounces back to it;
 * - app blocking (rules, unsupported browsers, VPN apps) → native block screen;
 * - website blocking by reading the browser address bar (domain, path, keywords);
 * - typed-query blocking: blocked keywords typed into any search box are cleared;
 * - strict mode: Settings screens that could disable Nikao are closed;
 * - foreground time tracking for Insights and allowances.
 * Android restarts enabled accessibility services on boot, so a reboot doesn't escape it.
 */
class LockService : AccessibilityService() {
  companion object {
    /** Last app the user was in, and the page if it was a browser: what the "Block this" tile blocks. */
    @Volatile var current: String? = null
    @Volatile var currentUrl: String? = null
    @Volatile var instance: LockService? = null
    /** Set by requestAdmin(): lets Android's admin activation screen through strict mode for a short while. */
    @Volatile var adminAskUntil = 0L
  }

  private val handler = android.os.Handler(android.os.Looper.getMainLooper())
  private var lastBounce = 0L
  private var vpnPkgs: Set<String> = emptySet()
  private var knownPkgs: Set<String> = emptySet()
  private var lastHeal = 0L
  private var locating = false
  private val onLocation = LocationListener { Where.set(it) }
  private var lastBlockKey = ""
  private var lastBlockAt = 0L
  private var lastContentCheck = 0L
  private var editingBar: AccessibilityNodeInfo? = null
  private var browserPkgs: Set<String> = emptySet()
  private var browsersAt = 0L
  private var homePkgs: Set<String> = emptySet()
  private var lastWindowsCheck = 0L
  private var imageGuard: ImageGuard? = null
  // Switching to another user (guest, second user) leaves Nikao behind: tell the partner.
  private val userSwitch = object : android.content.BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { if (Policy.strict) Tamper.event(c, "user_switch") }
  }

  override fun onServiceConnected() {
    instance = this
    Policy.loadAsync(this)
    Policy.loadQuick(this)
    refreshPackages()
    // On-device image filter: screenshots of browsers and feed apps, classified here, never stored or sent.
    imageGuard = ImageGuard(this)
    androidx.core.content.ContextCompat.registerReceiver(this, userSwitch, android.content.IntentFilter(Intent.ACTION_USER_BACKGROUND), androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED)
    Tamper.check(this, force = true)
    healVpn(System.currentTimeMillis()) // at boot this runs well before BOOT_COMPLETED reaches us
  }

  // The user switched the blocker off (Settings → Accessibility): the partner hears at once.
  override fun onUnbind(intent: Intent?): Boolean {
    Tamper.flag(this, "blocker_off", true, "Accessibility switched off")
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    instance = null
    imageGuard?.close()
    try { unregisterReceiver(userSwitch) } catch (_: Exception) {}
    (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(onLocation)
    super.onDestroy()
  }

  /** Passive + coarse network fixes only: enough for "at home", no GPS battery drain. */
  private fun startLocating() {
    if (locating || Policy.rules.none { it.place != null }) return
    if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return
    val lm = getSystemService(LOCATION_SERVICE) as LocationManager
    try {
      for (p in listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)) {
        lm.getLastKnownLocation(p)?.let { if (it.time > Where.at) Where.set(it) }
      }
      // One active source every 5 min: fused (cheapest good fix), else network, else GPS.
      val fused = if (android.os.Build.VERSION.SDK_INT >= 31) LocationManager.FUSED_PROVIDER else null
      listOfNotNull(fused, LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
        .firstOrNull { it in lm.allProviders && lm.isProviderEnabled(it) }
        ?.let { lm.requestLocationUpdates(it, 5 * 60_000L, 100f, onLocation, mainLooper) }
      lm.requestLocationUpdates(LocationManager.PASSIVE_PROVIDER, 60_000L, 50f, onLocation, mainLooper)
      locating = true
    } catch (e: Exception) { android.util.Log.w("Nikao", "location", e) }
  }

  /** The DNS filter came down (killed, crashed, revoked by a reboot race): bring it back. */
  private fun healVpn(now: Long) {
    if (now - lastHeal < 60_000) return
    lastHeal = now
    val on = getSharedPreferences("nikao_lock", Context.MODE_PRIVATE).getBoolean("vpn", false)
    if (on && !FilterVpn.running && VpnService.prepare(this) == null) try { FilterVpn.start(this) } catch (_: Exception) {}
  }

  // A crash here makes Android unbind the blocker until it is switched off and on,
  // so one bad event must never take protection down.
  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    try { handle(event) } catch (e: Exception) { android.util.Log.e("Nikao", "event", e) }
  }

  private fun handle(event: AccessibilityEvent) {
    Tamper.check(this) // throttled: state checks + heartbeat
    if (event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED) return checkWindows(System.currentTimeMillis())
    val pkg = event.packageName?.toString() ?: return
    val now = System.currentTimeMillis()
    Policy.loadAsync(this) // re-reads (off the main thread) only when the file changed

    if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      Tracker.foreground(this, if (pkg == "com.android.systemui") null else pkg, now)
      if (pkg != packageName && pkg !in NEVER_BLOCK && pkg !in homePkgs && pkg != current) { current = pkg; currentUrl = null }
    }
    healVpn(now)
    val usage by lazy { if (Policy.rules.any { it.limitMin > 0 }) Policy.ruleUsage(Tracker.appMinutes(this)) else emptyMap() }

    // 1. Cooldown (tag tap) or a Frozen block: the whole phone is locked to Nikao.
    val frozen = Policy.frozen(now, emptyMap())
    if ((now < lockUntil(this) || frozen != null) && event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      if (pkg == packageName || pkg in ALLOWED) return
      // ponytail: 400ms debounce, systemui fires several events per shade pull
      if (now - lastBounce < 400) return
      lastBounce = now
      if (pkg == "com.android.systemui") performGlobalAction(GLOBAL_ACTION_BACK)
      if (frozen != null && now >= lockUntil(this)) {
        showBlocked(this, "Frozen", frozen.name, "The phone is locked until this block ends.")
      } else {
        packageManager.getLaunchIntentForPackage(packageName)?.let {
          startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
      }
      return
    }
    if (pkg == packageName || pkg in NEVER_BLOCK || pkg in homePkgs) return

    when (event.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
        // A newly installed app is checked (VPN? unreadable browser?) the first time it opens.
        if (now - browsersAt > 10 * 60_000 || pkg !in knownPkgs) { refreshPackages(); knownPkgs = knownPkgs + pkg }
        Policy.matchApp(pkg, now, usage)?.let { return blockApp(pkg, it) }
        if (pkg in vpnPkgs && Policy.rules.any { it.id == "cat:bypass" }) {
          return blockApp(pkg, Hit("cat:bypass", "VPNs and proxies", "VPN apps can switch the filter off"))
        }
        if (Policy.guardInstalls && guardInstall(pkg)) return
        if (Policy.blockUnsupportedBrowsers && pkg in browserPkgs && pkg !in Policy.browsers) {
          return blockApp(pkg, Hit("browsers", "Unsupported browser", "Nikao can't check pages in this browser"))
        }
        if (Policy.strict && pkg in SETTINGS) {
          if (guarded()) return blockStrict()
          // Compose screens fill in after this event; look again once they have.
          for (ms in longArrayOf(400, 1200)) handler.postDelayed({
            if (Policy.strict && rootInActiveWindow?.packageName?.toString() in SETTINGS && guarded()) blockStrict()
          }, ms)
        }
        checkBrowser(pkg, now, usage)
      }
      AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> {
        // Page loads and in-page navigation; throttled, the tree walk isn't free. A dropped
        // event schedules one trailing check, so the screen's final state is always seen.
        if (now - lastContentCheck < 350) {
          if (!contentPending) { contentPending = true; handler.postDelayed({ contentPending = false; trailingCheck() }, 400) }
          return
        }
        checkContent(pkg, now, usage)
      }
      AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED -> {
        val typed = event.text?.joinToString(" ")?.trim().orEmpty()
        // Searches only: a message, a note or a work form with a word in it is not a search.
        if (searchField(event.source)) checkTyped(pkg, event.source, typed, now, usage)
      }
    }
  }

  private var contentPending = false

  private fun trailingCheck() {
    val pkg = rootInActiveWindow?.packageName?.toString() ?: return
    if (pkg == packageName || pkg in NEVER_BLOCK || pkg in homePkgs) return
    val now = System.currentTimeMillis()
    val usage = if (Policy.rules.any { it.limitMin > 0 }) Policy.ruleUsage(Tracker.appMinutes(this)) else emptyMap()
    try { checkContent(pkg, now, usage) } catch (e: Exception) { android.util.Log.e("Nikao", "trailing", e) }
  }

  private val SEARCH_FIELD = Regex("search|query|url_bar|omnibox|address|SearchView", RegexOption.IGNORE_CASE)

  private fun checkContent(pkg: String, now: Long, usage: Map<String, Int>) {
    lastContentCheck = now
    // Apps that open through a splash/trampoline bring their real window up after the first block.
    Policy.matchApp(pkg, now, usage)?.let { return blockApp(pkg, it) }
    if (pkg in Policy.shorts && checkShorts(pkg, now, usage)) return
    if (pkg in Policy.browsers) checkBrowser(pkg, now, usage)
    else if (pkg in Policy.feedApps) checkFeed(pkg, now, usage)
    else if (pkg in Policy.labelApps) checkFeed(pkg, now, usage, labelsOnly = true)
    else if (Policy.guardInstalls && guardInstall(pkg)) return
    else if (Policy.strict && pkg in SETTINGS && guarded()) blockStrict()
    if (pkg in Policy.browsers || pkg in Policy.feedApps) imageGuard?.onScreen(pkg)
  }

  /** A search box: its id, hint or class says search, query or address bar (web inputs give their placeholder as hint). */
  private fun searchField(n: AccessibilityNodeInfo?): Boolean {
    n ?: return false
    return listOf(n.viewIdResourceName, if (android.os.Build.VERSION.SDK_INT >= 26) n.hintText else null, n.className, n.contentDescription).any { SEARCH_FIELD.containsMatchIn(it?.toString().orEmpty()) }
  }

  /** Blocked keyword typed into a search box: clear the box so it can't be submitted, then show why. */
  private fun checkTyped(pkg: String, node: AccessibilityNodeInfo?, typed: String, now: Long, usage: Map<String, Int>) {
    if (typed.length < 2) return
    val hit = Policy.matchText(typed, now, usage) ?: return
    node?.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, Bundle().apply {
      putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "")
    })
    block("text:$pkg", "Search blocked", appLabel(pkg), hit, back = false)
  }

  /**
   * Social apps: back out of a post or community that the app labels adult ("NSFW", "18+",
   * "sensitive content"), or whose text has a blocked keyword (posts with no label).
   */
  private fun checkFeed(pkg: String, now: Long, usage: Map<String, Int>, labelsOnly: Boolean = false) {
    val texts = screenText()
    val re = Policy.nsfwLabels
    val rule = Policy.rules.firstOrNull { it.id == "cat:adult" }
    val hit = (if (re != null && rule != null) texts.firstNotNullOfOrNull { re.find(it)?.value }?.let { Hit(rule.id, rule.name, "Marked \"$it\" in the app") } else null)
      ?: (if (labelsOnly) null else texts.firstNotNullOfOrNull { Policy.matchText(it, now, usage) })
      ?: return
    block("feed:$pkg", "Post blocked", appLabel(pkg), hit, back = true)
  }

  /** Shorts, Reels, Spotlight: the short-video player is on screen → Back + block screen. The app stays open. */
  private fun checkShorts(pkg: String, now: Long, usage: Map<String, Int>): Boolean {
    val rule = Policy.rules.firstOrNull { it.id == "cat:shorts" && it.active(now, usage) } ?: return false
    val m = markerHit(Policy.shorts[pkg].orEmpty()) ?: return false
    block("shorts:$pkg", "Shorts blocked", appLabel(pkg), Hit(rule.id, rule.name, "Short-video feed ($m)"), back = true)
    return true
  }

  /**
   * Same rules as engine.js markerHit(): "id:x" = view id starts with x, "selected:X" = selected
   * node labelled X, "desc:X" / "text:X" = that exact label. Returns the marker that hit.
   */
  private fun markerHit(markers: List<String>, visibleOnly: Boolean = true): String? {
    if (markers.isEmpty()) return null
    val root = rootInActiveWindow ?: return null
    val parsed = markers.map { it.substringBefore(':') to it.substringAfter(':') }
    // Breadth first: toolbars and tabs sit near the top, a long web page deep below them.
    val queue = ArrayDeque<AccessibilityNodeInfo>().apply { add(root) }
    var seen = 0
    while (queue.isNotEmpty() && ++seen <= 800) {
      val n = queue.removeFirst()
      // Apps keep hidden players inflated (YouTube preloads Shorts): only what is on screen counts.
      if (visibleOnly && !n.isVisibleToUser) continue
      val id = n.viewIdResourceName?.substringAfter(":id/")
      val text = n.text?.toString()?.trim()
      val desc = n.contentDescription?.toString()?.trim()
      for ((i, p) in parsed.withIndex()) {
        val (kind, v) = p
        val hit = when (kind) {
          "id" -> id?.startsWith(v) == true
          "selected" -> n.isSelected && (text.equals(v, true) || desc.equals(v, true))
          "desc" -> desc.equals(v, true)
          "text" -> text.equals(v, true)
          else -> false
        }
        if (hit) return markers[i]
      }
      for (i in 0 until n.childCount) n.getChild(i)?.let { queue.add(it) }
    }
    return null
  }

  private var lastPrivateCheck = 0L

  /** Private tab on screen? Feeds "Time in private browsing" (Tracker). Throttled: the state rarely flips. */
  private fun checkPrivate(pkg: String, now: Long) {
    if (pkg !in Policy.privateAlways && pkg !in Policy.privateMarkers) return
    if (now - lastPrivateCheck < 2000 && Tracker.fgPrivatePkg == pkg) return
    lastPrivateCheck = now
    // The keyboard's window takes the foreground without a state change back: the browser is in front now.
    Tracker.foreground(this, pkg, now)
    // Hidden nodes count too: Chrome hides its toolbar (and the incognito badge) while a page scrolls.
    Tracker.setPrivate(this, pkg, pkg in Policy.privateAlways || markerHit(Policy.privateMarkers[pkg].orEmpty(), visibleOnly = false) != null, now)
    // Incognito windows refuse screenshots, so the image filter is blind there: close them.
    if (markerHit(Policy.blockPrivate, visibleOnly = false) != null) {
      block("private:$pkg", "Private tab closed", appLabel(pkg), Hit("private", "Private browsing", "Incognito hides pictures from the image filter"), back = false, home = true)
    }
  }

  private fun checkBrowser(pkg: String, now: Long, usage: Map<String, Int>) {
    checkPrivate(pkg, now)
    val ids = Policy.browsers[pkg] ?: return
    editingBar = null
    val url = readUrl(ids)
    if (url == null) {
      // Chrome's address bar doesn't send text-changed events: check what's being typed here.
      editingBar?.let { checkTyped(pkg, it, it.text?.toString().orEmpty(), now, usage) }
      return
    }
    if (pkg == current) currentUrl = url
    val hit = Policy.matchUrl(url, now, usage) ?: return
    // Back leaves the page; the block screen covers anything still loading.
    block("url:$url", "Website blocked", urlKey(url).take(80), hit, back = true, site = urlKey(url).split('/', '?', '#', ':')[0])
  }

  private fun readUrl(ids: List<String>): String? {
    val root = rootInActiveWindow ?: return null
    for (id in ids) {
      val node = if (id.contains(':')) root.findAccessibilityNodeInfosByViewId(id)?.firstOrNull() else findBareId(root, id, 0)
      node ?: continue
      // While the user types in the bar, it holds a query, not the page address.
      if (node.isFocused && node.isEditable) { editingBar = node; return null }
      val t = node.text?.toString()?.takeIf { it.isNotBlank() }
        ?: node.contentDescription?.toString()?.trim()?.substringBefore(". ")?.takeIf { it.isNotBlank() }
      if (t != null) return t
    }
    return null
  }

  // Compose UIs (new Firefox) use bare ids that findAccessibilityNodeInfosByViewId misses.
  private fun findBareId(n: AccessibilityNodeInfo, id: String, depth: Int): AccessibilityNodeInfo? {
    if (n.viewIdResourceName == id) return n
    if (depth > 12) return null
    for (i in 0 until n.childCount) n.getChild(i)?.let { c -> findBareId(c, id, depth + 1)?.let { return it } }
    return null
  }

  /**
   * Install guard: sideloading (the package installer) is closed unless it is an
   * update or an uninstall; store pages for VPN / proxy / browser apps and for blocked
   * categories are closed; any other new install needs an open install window.
   */
  private fun guardInstall(pkg: String): Boolean {
    if (pkg !in INSTALLERS && pkg !in STORES) return false
    val texts = screenText()
    if (pkg in INSTALLERS) {
      val all = texts.joinToString(" ").lowercase()
      if (!Regex("\\binstall\\b").containsMatchIn(all) || "update" in all || "uninstall" in all) return false
      // An install window (opened through the lock) also covers an app's official APK, for apps Play won't offer this phone.
      if (System.currentTimeMillis() < Policy.installsOpenUntil) return false
      block("install", "Installing is locked", "Installing apps from files", Hit("installs", "Install guard", "New apps can only come from the store"), back = true)
      return true
    }
    val button = texts.indexOfFirst { it.equals("Install", true) || it.equals("Get", true) }
    if (button < 0) return false
    val re = Policy.storeWords ?: BYPASS_APP
    // Inside an install window (opened through the lock), only what sits above the Install button counts: the app's
    // name and maker. A work app (Beeper) whose reviews or "similar apps" say "anonymous" or "VPN" can then install;
    // an app named for a VPN or a browser stays closed.
    val open = System.currentTimeMillis() < Policy.installsOpenUntil
    (if (open) texts.take(button) else texts).firstNotNullOfOrNull { re.find(it)?.value }?.let { word ->
      block("store:$word", "App blocked", "Store page for a \"$word\" app", Hit("installs", "Install guard", "Apps that get around Nikao or that you block can't be installed"), back = true)
      return true
    }
    // An update page (Nikao's own too) stays open: Play puts sponsored "Install" cards next to the "Update" button.
    if (texts.any { it.equals("Update", true) || it.equals("Update all", true) }) return false
    // Any other new app waits for an install window (opened in Nikao, through the lock).
    if (System.currentTimeMillis() < Policy.installsOpenUntil) return false
    block("store:new", "Installing is locked", "New apps", Hit("installs", "Install guard", "Open an install window in Nikao first"), back = true)
    return true
  }

  private fun screenText(): List<String> {
    val out = mutableListOf<String>()
    fun walk(n: AccessibilityNodeInfo, depth: Int) {
      if (out.size > 400 || depth > 30) return
      n.text?.toString()?.takeIf { it.isNotBlank() }?.let { out += it }
      n.contentDescription?.toString()?.takeIf { it.isNotBlank() }?.let { out += it }
      for (i in 0 until n.childCount) n.getChild(i)?.let { walk(it, depth + 1) }
    }
    rootInActiveWindow?.let { walk(it, 0) }
    return out
  }

  // Walks the tree by hand: findAccessibilityNodeInfosByText misses Compose screens (new Settings app info).
  private fun guarded(): Boolean {
    // ponytail: testing phase, Settings (and the uninstall dialog) stay open even in strict mode.
    // Set GUARD_SETTINGS = true to close the guarded screens again.
    if (!GUARD_SETTINGS) return false
    // A permission popup ("Allow Screen Recorder to…?") only grants; it can't turn Nikao off.
    if (permissionPopup()) return false
    val texts = screenText()
    // Android's "Activate device admin" screen, opened by Nikao itself: let it through.
    if (System.currentTimeMillis() < adminAskUntil && texts.any { it.contains(AdminReceiver.EXPLAIN) } && !Tamper.adminActive(this)) return false
    // Built-in words always apply; the server catalog can only add to them.
    // "Nikao" alone is not enough: it shows in ordinary lists (sound, notifications, battery).
    // Only a screen that names Nikao *and* offers a way to stop it is closed.
    val words = (Policy.settingsText.orEmpty() + GUARDED_TEXT).filterNot { it.equals("Nikao", ignoreCase = true) }
    if (texts.any { t -> words.any { t.contains(it, ignoreCase = true) } }) return true
    return texts.any { it.contains("Nikao", ignoreCase = true) } && texts.any { t -> STOP_WORDS.any { t.contains(it, ignoreCase = true) } }
  }

  private fun permissionPopup(): Boolean {
    val root = rootInActiveWindow ?: return false
    return listOf("permission_allow_button", "permission_deny_button").any { id ->
      root.findAccessibilityNodeInfosByViewId("${root.packageName}:id/$id").isNotEmpty()
    }
  }

  private fun blockStrict() {
    val hit = Hit("strict", "Strict mode", "This setting is locked while strict mode is on")
    block("strict", "Locked by strict mode", "Settings that could turn Nikao off are closed.", hit, back = false, home = true)
  }

  private fun blockApp(pkg: String, hit: Hit) = block("app:$pkg", "App blocked", appLabel(pkg), hit, back = false, home = true)

  private fun block(key: String, title: String, what: String, hit: Hit, back: Boolean, home: Boolean = false, site: String = "") {
    val now = System.currentTimeMillis()
    if (key == lastBlockKey && now - lastBlockAt < 1500) return
    lastBlockKey = key
    lastBlockAt = now
    if (back) performGlobalAction(GLOBAL_ACTION_BACK)
    if (home) performGlobalAction(GLOBAL_ACTION_HOME)
    Tracker.blocked(this, what, hit, site = site)
    // BACK and HOME land asynchronously. Shown at once, HOME covers the block screen,
    // and a late BACK reaches the block screen itself (its back handler leaves = home).
    if (home || back) handler.postDelayed({ showBlocked(this, title, what, "${hit.name} · ${hit.why}") }, 350)
    else showBlocked(this, title, what, "${hit.name} · ${hit.why}")
  }

  /**
   * Split screen and picture-in-picture: a blocked app in a window that isn't the
   * focused one is still blocked (block screen + home).
   */
  private fun checkWindows(now: Long) {
    if (now - lastWindowsCheck < 1000) return
    lastWindowsCheck = now
    val usage = if (Policy.rules.any { it.limitMin > 0 }) Policy.ruleUsage(Tracker.appMinutes(this)) else emptyMap()
    for (w in windows) {
      if (w.type != AccessibilityWindowInfo.TYPE_APPLICATION || w.isFocused) continue
      val p = w.root?.packageName?.toString() ?: continue
      if (p == packageName || p in NEVER_BLOCK || p in homePkgs) continue
      Policy.matchApp(p, now, usage)?.let { return blockApp(p, it) }
    }
  }

  private fun appLabel(pkg: String) = try {
    packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
  } catch (e: Exception) { pkg }

  private fun refreshPackages() {
    browsersAt = System.currentTimeMillis()
    knownPkgs = packageManager.getInstalledApplications(0).map { it.packageName }.toHashSet()
    browserPkgs = packageManager.queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("http://example.com")), android.content.pm.PackageManager.MATCH_ALL)
      .map { it.activityInfo.packageName }.toSet()
    // Launchers only: Settings also declares a (fallback) HOME activity and must stay checkable.
    homePkgs = packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)
      .map { it.activityInfo.packageName }.toSet() - SETTINGS
    // Any app that ships a VpnService can replace Nikao's filter.
    vpnPkgs = packageManager.queryIntentServices(Intent(VpnService.SERVICE_INTERFACE), PackageManager.MATCH_ALL)
      .map { it.serviceInfo.packageName }.toSet() - packageName
    startLocating()
  }

  override fun onInterrupt() {}
}
