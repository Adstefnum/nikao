import ExpoModulesCore
import UIKit

/// iOS side of NikaoLock. Same function names as the Android module, so the JS calls
/// run on both. Android-only pieces (accessibility, battery, quick tile, app list,
/// usage) return neutral values; the iOS blocking lives in Blocker.swift.
public class NikaoLockModule: Module {
  private let b = Blocker.shared

  public func definition() -> ModuleDefinition {
    Name("NikaoLock")

    OnCreate { self.refresh() }
    OnAppEntersForeground { self.refresh() }

    // ---- cooldown / SOS

    Function("startLock") { (untilMs: Double) in self.b.startLock(untilMs: untilMs) }
    // iOS gives no proof that a launch came from an NFC tag, so tag-only SOS stays off.
    Function("consumeTagLaunch") { false }

    // ---- "blocker on" = Screen Time access granted

    Function("isServiceEnabled") { self.b.authorized }
    Function("openAccessibilitySettings") { Task { @MainActor in _ = await self.b.requestAuthorization() } }
    AsyncFunction("requestScreenTime") { (promise: Promise) in
      Task { @MainActor in promise.resolve(await self.b.requestAuthorization()) }
    }

    // Android-only switches: nothing to turn on, so report them as fine.
    Function("isNotifAccessOn") { true }
    Function("openNotifAccessSettings") { self.openSettings() }
    Function("isBatteryUnrestricted") { true }
    Function("requestBatteryUnrestricted") {}
    Function("openAppInfo") { self.openSettings() }
    Function("openSettings") { self.openSettings() }

    // ---- policy

    Function("setPolicy") { (json: String) in self.b.setPolicy(json) }
    Function("listApps") { [[String: Any]]() }
    Function("appIcon") { (_: String) -> String? in nil }
    Function("usage") { "{}" }
    Function("events") { "[]" }
    // Tries are counted by the shield extension (NikaoShield) in the shared app group.
    Function("triesToday") { () -> String in self.b.triesJson() }
    Function("queuedTries") { () -> [String] in self.b.queuedTries() }
    Function("dropQueuedTries") { (n: Int) in self.b.dropQueuedTries(n) }
    Function("setPartner") { (name: String?, phone: String?) in self.b.setPartner(name: name, phone: phone) }
    Function("setAccount") { (relay: String?, id: String?, _: String?) in self.b.setAccount(relay: relay, id: id) }

    // ---- apps (FamilyActivityPicker; tokens are opaque, so no app list for JS)

    AsyncFunction("pickApps") { (promise: Promise) in
      Task { @MainActor in
        self.b.presentPicker(from: self.appContext?.utilities?.currentViewController()) { promise.resolve($0) }
      }
    }
    Function("shieldCount") { self.b.shieldCount }
    // Other browsers and VPN apps still on the phone, by name; while there are any, iOS lets apps be deleted.
    Function("bypassApps") { () -> [String] in self.b.refreshBypass() }.runOnQueue(.main)

    // ---- DNS filter (DNS-over-HTTPS profile)

    Function("isVpnOn") { self.b.dnsEnabled }
    /// Saves the profile and returns false: the user must select "Nikao" in
    /// Settings → General → VPN & Device Management → DNS. Check isVpnOn() on focus.
    Function("startVpn") { () -> Bool in
      if self.b.dnsEnabled { return true }
      self.b.configureDns { _ in }
      return false
    }
    Function("stopVpn") { self.b.removeDns() }
    Function("openVpnSettings") { self.openSettings() }
    AsyncFunction("dnsStatus") { (promise: Promise) in
      self.b.refreshDns { promise.resolve(["saved": self.b.dnsSaved, "enabled": self.b.dnsEnabled]) }
    }

    // ---- Safari content blocker

    AsyncFunction("isContentBlockerOn") { (promise: Promise) in self.b.refreshSafari { promise.resolve($0) } }
    Function("contentBlockerOn") { self.b.safariOn }

    // ---- Android-only extras

    Function("goHome") {}
    Function("quickAdds") { "{\"apps\":[],\"domains\":[]}" }
    Function("clearQuickAdds") {}
    Function("addTile") { false }
    Function("currentLocation") { () -> [String: Double]? in nil }
  }

  private func refresh() {
    DispatchQueue.main.async { self.b.refreshBypass() }
    b.refreshDns()
    b.refreshSafari()
  }

  private func openSettings() {
    DispatchQueue.main.async {
      if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
    }
  }
}
