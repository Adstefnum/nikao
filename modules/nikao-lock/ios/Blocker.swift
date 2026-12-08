import Foundation
import FamilyControls
import ManagedSettings
import NetworkExtension
import SafariServices
import SwiftUI
import UIKit

/// iOS enforcement for Nikao, built on Apple's Screen Time APIs. No Expo types here,
/// so this file type-checks on its own (swiftc -typecheck).
///
/// What each Android piece maps to:
///  - accessibility blocker → ManagedSettings (adult web filter + our domains, app shields)
///  - device admin uninstall guard → application.denyAppRemoval (strict mode)
///  - FilterVpn → NEDNSSettingsManager (DNS-over-HTTPS to the relay, per account)
///  - URL/keyword checks in browsers → Safari Content Blocker extension (NikaoContentBlocker)
enum NikaoShared {
  static let group = "group.com.nikao.app"
  static let contentBlockerId = "com.nikao.app.ContentBlocker"
  static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }
  static var container: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) }
}

final class Blocker {
  static let shared = Blocker()

  /// ManagedSettings' web filter takes at most 50 extra domains (Apple's limit for
  /// WebContentSettings.FilterPolicy.auto). Apple's own adult filter covers the rest of
  /// the adult web; the DNS filter and the Safari content blocker cover everything else.
  static let maxFilterDomains = 50
  /// Safari allows 150,000 content-blocker rules; domains go 500 to a rule.
  static let maxSafariDomains = 140_000

  private let store = ManagedSettingsStore()
  private var d: UserDefaults { NikaoShared.defaults }

  // Cached for the synchronous JS getters (isVpnOn etc.); refreshed on foreground.
  private(set) var dnsSaved = false
  private(set) var dnsEnabled = false
  private(set) var safariOn = false

  // MARK: Screen Time permission

  var authorized: Bool { AuthorizationCenter.shared.authorizationStatus == .approved }

  @MainActor
  func requestAuthorization() async -> Bool {
    do { try await AuthorizationCenter.shared.requestAuthorization(for: .individual) } catch { return false }
    if authorized { applyStore() }
    return authorized
  }

  // MARK: Policy (compiled JSON from shared/engine.js compile())

  func setPolicy(_ json: String) {
    d.set(json, forKey: "policy")
    applyStore()
    writeSafariRules()
    configureDns()
  }

  func setAccount(relay: String?, id: String?) {
    if let relay, let id { d.set("\(relay)/dns/\(id)", forKey: "doh") } else { d.removeObject(forKey: "doh") }
    configureDns()
  }

  func startLock(untilMs: Double) { d.set(untilMs, forKey: "until") }

  // MARK: Blocked tries (counted by the shield extension) and the partner it offers to call

  func setPartner(name: String?, phone: String?) {
    if let name, let phone, !name.isEmpty, !phone.isEmpty {
      d.set(name, forKey: "partnerName")
      d.set(phone, forKey: "partnerPhone")
    } else {
      d.removeObject(forKey: "partnerName")
      d.removeObject(forKey: "partnerPhone")
    }
  }

  /// Tries the shield queued ("day|ms"), oldest first; the app posts them, then drops them.
  func queuedTries() -> [String] { d.stringArray(forKey: "tryQueue") ?? [] }
  func dropQueuedTries(_ n: Int) { d.set(Array(queuedTries().dropFirst(n)), forKey: "tryQueue") }

  func triesJson() -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    let today = d.string(forKey: "tryDay") == f.string(from: Date()) ? d.integer(forKey: "tryN") : 0
    let o: [String: Any] = ["today": today, "partnerName": d.string(forKey: "partnerName") ?? NSNull(), "partnerPhone": d.string(forKey: "partnerPhone") ?? NSNull()]
    guard let data = try? JSONSerialization.data(withJSONObject: o) else { return "{\"today\":0}" }
    return String(decoding: data, as: UTF8.self)
  }

  private var compiled: [String: Any] {
    guard let s = d.string(forKey: "policy"), let data = s.data(using: .utf8),
          let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
    return o
  }

  /// Rules that apply around the clock. iOS has no background checker for schedules,
  /// places or time limits, so those blocks are left to Android and the computer.
  /// ponytail: a DeviceActivityMonitor extension could switch scheduled blocks on/off.
  private func alwaysRules(_ c: [String: Any]) -> [[String: Any]] {
    let now = Date().timeIntervalSince1970 * 1000
    return (c["rules"] as? [[String: Any]] ?? []).filter { r in
      let windows = r["windows"] as? [Any] ?? []
      let until = r["until"] as? Double ?? 0
      let paused = r["pausedUntil"] as? Double ?? 0
      let limit = r["limitMin"] as? Double ?? 0
      return windows.isEmpty && limit == 0 && !(r["place"] is [String: Any]) && paused <= now && (until == 0 || until > now)
    }
  }

  /// The 50 for ManagedSettings: the user's own blocks first, then the categories take
  /// turns, so one big list (114 VPN sites) can't push out Commons and Pinterest.
  /// Order: media (Apple's adult filter doesn't know them), VPN/proxy, adult (Apple knows most), lists.
  /// Paths ("canva.com/photos") can't go in a WebDomain; DNS and Safari handle those.
  func filterDomains(_ c: [String: Any]) -> [String] {
    let rules = alwaysRules(c)
    let rank: (String) -> Int = { id in
      switch id {
      case "cat:media": return 1
      case "cat:bypass": return 2
      case "cat:adult": return 4
      default: return id.hasPrefix("cat:") ? 3 : id.hasPrefix("guard:") || id == "lists" ? 5 : 0
      }
    }
    let hosts: ([String: Any]) -> [String] = { ($0["domains"] as? [String] ?? []).filter { !$0.contains("/") } }
    var out: [String] = []
    var seen = Set<String>()
    func add(_ dom: String) -> Bool {
      if seen.insert(dom).inserted { out.append(dom) }
      return out.count >= Self.maxFilterDomains
    }
    let ranked = rules.map { (rank($0["id"] as? String ?? ""), hosts($0)) }
    for (r, doms) in ranked where r == 0 { for d in doms where add(d) { return out } }
    var queues = ranked.filter { $0.0 > 0 }.sorted { $0.0 < $1.0 }.map { $0.1[...] }
    while queues.contains(where: { !$0.isEmpty }) {
      for i in queues.indices { if let d = queues[i].popFirst(), add(d) { return out } }
    }
    return out
  }

  // MARK: ManagedSettings (web filter, uninstall guard, app shields)

  func applyStore() {
    guard authorized else { return }
    let c = compiled
    let allow = (c["allowDomains"] as? [String] ?? []).prefix(Self.maxFilterDomains).map { WebDomain(domain: $0) }
    store.webContent.blockedByFilter = .auto(Set(filterDomains(c).map { WebDomain(domain: $0) }), except: Set(allow))
    // Strict mode: iOS refuses to delete Nikao (the Android device-admin guard).
    // It holds for every app, so it waits while a browser or VPN app must still be deleted (bypassFound).
    store.application.denyAppRemoval = (c["strict"] as? Bool) == true && bypassFound.isEmpty
    // blockedApplications only hides the icon (the app still opens from search), so Nikao does not use it;
    // nil also brings back the icons an older build hid.
    store.application.blockedApplications = nil
    // Install guard: no new apps (a VPN or a browser not in the list yet) outside an install window.
    let now = Date().timeIntervalSince1970 * 1000
    let openFor = (c["installsOpenUntil"] as? Double ?? 0) - now
    store.application.denyAppInstallation = (c["guardInstalls"] as? Bool) == true && openFor <= 0
    // ponytail: closes the window only while the app is alive, else on the next app open;
    // a DeviceActivityMonitor extension is the upgrade.
    if openFor > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + openFor / 1000 + 1) { [weak self] in self?.applyStore() } }
    if let sel = selection {
      store.shield.applications = sel.applicationTokens.isEmpty ? nil : sel.applicationTokens
      store.shield.applicationCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
      store.shield.webDomains = sel.webDomainTokens.isEmpty ? nil : sel.webDomainTokens
      store.shield.webDomainCategories = sel.categoryTokens.isEmpty ? nil : .specific(sel.categoryTokens)
    }
  }

  // MARK: Other browsers and VPN apps on the phone

  /// Names of the browsers (not Safari or Chrome) and VPN apps found by link type; the table is
  /// NikaoBypassApps in Info.plist (app.config.ts). Call on the main thread (canOpenURL).
  private(set) var bypassFound: [String] = []
  @discardableResult
  func refreshBypass() -> [String] {
    let table = Bundle.main.object(forInfoDictionaryKey: "NikaoBypassApps") as? [String: String] ?? [:]
    let found = Set(table.filter { URL(string: "\($0.key)://").map(UIApplication.shared.canOpenURL) ?? false }.values).sorted()
    if found != bypassFound { bypassFound = found; applyStore() } // opens or closes app deletion
    return found
  }

  // MARK: Apps picked with Apple's FamilyActivityPicker

  var selection: FamilyActivitySelection? {
    get { d.data(forKey: "selection").flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) } }
    set { d.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "selection") }
  }

  var shieldCount: Int {
    guard let s = selection else { return 0 }
    return s.applicationTokens.count + s.categoryTokens.count + s.webDomainTokens.count
  }

  /// Easy to block, hard to unblock: the picker only adds. Unticking an app in the
  /// picker does nothing; shields go away only when Screen Time access is revoked.
  @MainActor
  func presentPicker(from host: UIViewController?, done: @escaping (Int) -> Void) {
    guard let host else { return done(shieldCount) }
    let old = selection ?? FamilyActivitySelection()
    let model = PickerModel(selection: old)
    var vc: UIViewController?
    let view = PickerView(model: model, onCancel: { [weak self] in
      vc?.dismiss(animated: true)
      done(self?.shieldCount ?? 0)
    }) { [weak self] in
      guard let self else { return }
      var next = model.selection
      next.applicationTokens.formUnion(old.applicationTokens)
      next.categoryTokens.formUnion(old.categoryTokens)
      next.webDomainTokens.formUnion(old.webDomainTokens)
      self.selection = next
      self.applyStore()
      vc?.dismiss(animated: true)
      done(self.shieldCount)
    }
    let hosting = UIHostingController(rootView: view)
    hosting.isModalInPresentation = true // swipe-down would leave the JS promise hanging
    vc = hosting
    host.present(hosting, animated: true)
  }

  // MARK: DNS-over-HTTPS (NEDNSSettingsManager)

  /// Account linked: the relay's per-account DoH (filters with the synced policy).
  /// Not linked: the policy's family upstream (Cloudflare Family by default).
  private var dohUrl: String? {
    if let u = d.string(forKey: "doh") { return u }
    return (compiled["upstream"] as? [String: Any])?["doh"] as? String
  }

  func refreshDns(_ done: (() -> Void)? = nil) {
    let m = NEDNSSettingsManager.shared()
    m.loadFromPreferences { [weak self] _ in
      self?.dnsSaved = m.dnsSettings != nil
      self?.dnsEnabled = m.isEnabled
      done?()
    }
  }

  /// Saves the DNS profile. iOS then lists it under Settings → General → VPN & Device
  /// Management → DNS, where the user has to select it once (Apple's rule, no API).
  func configureDns(_ done: ((Bool) -> Void)? = nil) {
    guard let url = dohUrl.flatMap(URL.init(string:)) else { done?(false); return }
    let m = NEDNSSettingsManager.shared()
    m.loadFromPreferences { [weak self] _ in
      let current = (m.dnsSettings as? NEDNSOverHTTPSSettings)?.serverURL
      // Only update a profile the user already saved via startVpn, or when asked to.
      if done == nil && (m.dnsSettings == nil || current == url) {
        self?.dnsSaved = m.dnsSettings != nil; self?.dnsEnabled = m.isEnabled
        return
      }
      let s = NEDNSOverHTTPSSettings(servers: [])
      s.serverURL = url
      m.dnsSettings = s
      m.localizedDescription = "Nikao"
      m.saveToPreferences { err in
        self?.refreshDns { done?(err == nil && (self?.dnsEnabled ?? false)) }
      }
    }
  }

  func removeDns() {
    NEDNSSettingsManager.shared().removeFromPreferences { [weak self] _ in self?.refreshDns() }
  }

  // MARK: Safari content blocker

  func refreshSafari(_ done: ((Bool) -> Void)? = nil) {
    SFContentBlockerManager.getStateOfContentBlocker(withIdentifier: NikaoShared.contentBlockerId) { [weak self] state, _ in
      self?.safariOn = state?.isEnabled ?? false
      done?(self?.safariOn ?? false)
    }
  }

  /// WebKit content-blocker JSON from the compiled policy: blocked domains (with
  /// subdomains) and keyword hits in the page address, including search queries.
  // ponytail: copy of lists.js COMMUNITY_HOSTS; send it with the catalog if it starts to change.
  static let communityHosts = ["reddit.com", "redd.it", "x.com", "twitter.com", "tumblr.com", "t.me", "telegram.me"]
  static let keywordFreeHosts = [
    "accounts.google.com", "accounts.youtube.com", "myaccount.google.com", "login.microsoftonline.com", "login.live.com",
    "login.microsoft.com", "appleid.apple.com", "idmsa.apple.com", "login.yahoo.com", "auth.openai.com", "id.atlassian.com",
    "login.salesforce.com",
  ]

  static func safariRules(_ rules: [[String: Any]], allow: [String]) -> [[String: Any]] {
    var out: [[String: Any]] = []
    var domains: [String] = []
    var seen = Set<String>()
    // Guards ("safe=off", ".apk") check the whole address; other keywords only a search (engine.js searchText).
    var terms = Set<String>(), words = Set<String>(), wholeTerms = Set<String>(), wholeWords = Set<String>()
    for r in rules where (r["blockAll"] as? Bool) != true {
      for dom in r["domains"] as? [String] ?? [] where seen.insert(dom).inserted { domains.append(dom) }
      let whole = (r["wholeUrl"] as? Bool) == true
      for t in splitAlternation(r["text"] as? String ?? "") {
        // "\bntr\b" as a substring hits "flowEntry" in a Google sign-in address.
        if t.count > 4, t.hasPrefix("\\b"), t.hasSuffix("\\b") {
          if let f = webkitFilter(String(t.dropFirst(2).dropLast(2))) { if whole { wholeWords.insert(f) } else { words.insert(f) } }
        } else if let f = webkitFilter(t) { if whole { wholeTerms.insert(f) } else { terms.insert(f) } }
      }
    }
    for chunk in stride(from: 0, to: min(domains.count, maxSafariDomains), by: 500) {
      let part = domains[chunk ..< min(chunk + 500, domains.count)].map { "*" + $0 }
      out.append(["trigger": ["url-filter": ".*", "if-domain": part], "action": ["type": "block"]])
    }
    func block(_ f: String, _ domains: [String]? = nil) {
      var trigger: [String: Any] = ["url-filter": f, "url-filter-is-case-sensitive": false, "resource-type": ["document"]]
      if let domains { trigger["if-domain"] = domains }
      out.append(["trigger": trigger, "action": ["type": "block"]])
    }
    // A search: the query part or a "/search/" path. Community sites ("reddit.com/r/<sub>"): the whole address.
    let inSearch = ["[?&#][^&#]*", "/search/[^?]*"]
    let community = communityHosts.map { "*" + $0 }
    for t in terms.sorted() {
      for p in inSearch { block(p + t) }
      block(t, community)
    }
    for t in wholeTerms.sorted() { block(t) }
    // Whole-word terms: WebKit has no "\b", so a letter or digit may not touch the word on either side.
    for t in words.sorted() {
      for f in ["\(wordEdge)\(t)\(wordEdge)", "\(wordEdge)\(t)$"] {
        for p in inSearch { block(p + f) }
        block(f, community)
      }
    }
    for t in wholeWords.sorted() {
      for f in ["\(wordEdge)\(t)\(wordEdge)", "\(wordEdge)\(t)$"] { block(f) }
    }
    // Sign-in pages carry long random tokens that can spell a keyword ("jizz" in an accounts.google.com address).
    // ponytail: copy of lists.js KEYWORD_FREE_HOSTS (hosts only); send it with the catalog if it starts to change.
    if !terms.isEmpty || !words.isEmpty {
      out.append(["trigger": ["url-filter": ".*", "if-domain": keywordFreeHosts, "resource-type": ["document"]], "action": ["type": "ignore-previous-rules"]])
    }
    if !allow.isEmpty {
      out.append(["trigger": ["url-filter": ".*", "if-domain": allow.map { "*" + $0 }], "action": ["type": "ignore-previous-rules"]])
    }
    if out.isEmpty { out.append(["trigger": ["url-filter": "nikao-never-matches\\.invalid"], "action": ["type": "block"]]) }
    return out
  }

  /// Split a joined regex on unescaped "|".
  static func splitAlternation(_ s: String) -> [String] {
    var parts: [String] = [], cur = "", esc = false
    for ch in s {
      if esc { cur.append(ch); esc = false; continue }
      if ch == "\\" { cur.append(ch); esc = true; continue }
      if ch == "|" { parts.append(cur); cur = ""; continue }
      cur.append(ch)
    }
    if !cur.isEmpty { parts.append(cur) }
    return parts.filter { !$0.isEmpty }
  }

  /// Engine keyword regex → WebKit url-filter. WebKit has no "\b", "|", "(?:" or "\s",
  /// and one bad filter (non-ASCII too) makes Safari drop the whole list. So: the engine's
  /// word separator becomes a character class, whole-word keywords become substrings,
  /// non-ASCII becomes the percent-encoding that Safari matches in URLs, and anything
  /// else with regex syntax is skipped. Whole-word terms come here without their "\b"
  /// (safariRules adds the word edges).
  static let engineSep = "(?:[\\s_+.%-](?:20)?)+"
  static let wordEdge = "[^a-zA-Z0-9]"
  static func webkitFilter(_ term: String) -> String? {
    var t = term.replacingOccurrences(of: engineSep, with: "[-+_.%20]+")
      .replacingOccurrences(of: "\\b", with: "")
      .replacingOccurrences(of: " ", with: "[-+_.%20]+")
    let unescaped = t.replacingOccurrences(of: "\\\\.", with: "", options: .regularExpression)
    if unescaped.rangeOfCharacter(from: CharacterSet(charactersIn: "(){}^$|\\")) != nil { return nil }
    t = t.precomposedStringWithCanonicalMapping.unicodeScalars.map { u in
      u.isASCII ? String(u) : String(u).utf8.map { String(format: "%%%02X", $0) }.joined()
    }.joined()
    return t.isEmpty ? nil : t
  }

  func writeSafariRules() {
    guard let dir = NikaoShared.container else { return }
    let c = compiled
    let rules = Self.safariRules(alwaysRules(c), allow: c["allowDomains"] as? [String] ?? [])
    guard let data = try? JSONSerialization.data(withJSONObject: rules) else { return }
    try? data.write(to: dir.appendingPathComponent("blockerList.json"), options: .atomic)
    SFContentBlockerManager.reloadContentBlocker(withIdentifier: NikaoShared.contentBlockerId) { [weak self] _ in self?.refreshSafari() }
  }
}

// MARK: SwiftUI wrapper for FamilyActivityPicker

final class PickerModel: ObservableObject {
  @Published var selection: FamilyActivitySelection
  init(selection: FamilyActivitySelection) { self.selection = selection }
}

struct PickerView: View {
  @ObservedObject var model: PickerModel
  let onCancel: () -> Void
  let onDone: () -> Void
  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $model.selection)
        .navigationTitle("Block apps")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) { Button("Cancel", action: onCancel) }
          ToolbarItem(placement: .confirmationAction) { Button("Block", action: onDone) }
        }
    }
    .navigationViewStyle(.stack)
  }
}
