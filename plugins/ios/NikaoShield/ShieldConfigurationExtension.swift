import ManagedSettings
import ManagedSettingsUI
import UIKit

/// The screen iOS shows over a blocked app or site, in Nikao's colours.
/// Each shield is a blocked try (hits within 60 s are one try, as in shared/tries.js),
/// counted in the app group. From the 2nd try of the day it tells the user to call
/// their partner. A shield can't open the dialer, so it shows the name and number.
final class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  private let d = UserDefaults(suiteName: "group.com.nikao.app")

  private func countTry() -> Int {
    guard let d else { return 0 }
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    let today = f.string(from: Date())
    let now = Date().timeIntervalSince1970 * 1000
    var n = d.string(forKey: "tryDay") == today ? d.integer(forKey: "tryN") : 0
    let last = d.double(forKey: "tryLast")
    if n == 0 || now - last >= 60_000 || now < last {
      n += 1
      d.set(today, forKey: "tryDay")
      d.set(n, forKey: "tryN")
      d.set(now, forKey: "tryLast")
      // A shield has no network: the app sends these to the relay when it next opens.
      let q = (d.stringArray(forKey: "tryQueue") ?? []) + ["\(today)|\(Int64(now))"]
      d.set(Array(q.suffix(50)), forKey: "tryQueue")
    }
    return n
  }

  private func callLine(_ n: Int) -> String? {
    guard n >= 2 else { return nil }
    let nth = n == 2 ? "2nd" : n == 3 ? "3rd" : "\(n)th"
    if let name = d?.string(forKey: "partnerName"), let phone = d?.string(forKey: "partnerPhone") {
      return "This is your \(nth) try today. Call \(name) now, before anything else: \(phone)"
    }
    return "This is your \(nth) try today. Add an accountability partner in Nikao, so you have someone to call."
  }

  private func shield(_ name: String?) -> ShieldConfiguration {
    let verse = "\"Resist the devil, and he will flee from you.\" James 4:7"
    let base = "\(name ?? "This") is blocked. You chose this when you were strong."
    let text = callLine(countTry()).map { "\($0)\n\n\(base)\n\(verse)" } ?? "\(base) Breathe, and do something else.\n\(verse)"
    return ShieldConfiguration(
      backgroundBlurStyle: .systemUltraThinMaterialDark,
      backgroundColor: UIColor(red: 10 / 255, green: 13 / 255, blue: 11 / 255, alpha: 1),
      icon: UIImage(systemName: "shield.lefthalf.filled"),
      title: ShieldConfiguration.Label(text: "Blocked by Nikao", color: .white),
      subtitle: ShieldConfiguration.Label(text: text, color: UIColor(white: 1, alpha: 0.7)),
      primaryButtonLabel: ShieldConfiguration.Label(text: "Close", color: UIColor(red: 10 / 255, green: 13 / 255, blue: 11 / 255, alpha: 1)),
      primaryButtonBackgroundColor: UIColor(red: 52 / 255, green: 199 / 255, blue: 123 / 255, alpha: 1)
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { shield(application.localizedDisplayName) }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { shield(application.localizedDisplayName) }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { shield(webDomain.domain) }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { shield(webDomain.domain) }
}
