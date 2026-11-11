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

  /// From the 2nd try of the day: the count and who to call. Short, as on the Android block screen.
  private func callLine(_ n: Int) -> String? {
    guard n >= 2 else { return nil }
    if let name = d?.string(forKey: "partnerName"), let phone = d?.string(forKey: "partnerPhone") {
      return "Try \(n) today. Call \(name): \(phone)"
    }
    return "Try \(n) today. Add a partner in Nikao."
  }

  /// The emblem, what happened, and one line to say out loud. The name of what was blocked is never shown.
  private func shield() -> ShieldConfiguration {
    let confession = "I submit to God. I resist the devil, and he flees from me.\nJames 4:7"
    let text = callLine(countTry()).map { "\($0)\n\n\(confession)" } ?? confession
    let panel = UIColor(red: 26 / 255, green: 26 / 255, blue: 27 / 255, alpha: 1)
    return ShieldConfiguration(
      backgroundBlurStyle: .systemUltraThinMaterialDark,
      backgroundColor: panel,
      icon: UIImage(named: "shield.png", in: Bundle(for: ShieldConfigurationExtension.self), compatibleWith: nil) ?? UIImage(systemName: "shield.lefthalf.filled"),
      title: ShieldConfiguration.Label(text: "Blocked", color: UIColor(red: 245 / 255, green: 245 / 255, blue: 243 / 255, alpha: 1)),
      subtitle: ShieldConfiguration.Label(text: text, color: UIColor(red: 166 / 255, green: 166 / 255, blue: 162 / 255, alpha: 1)),
      primaryButtonLabel: ShieldConfiguration.Label(text: "Close", color: UIColor(red: 6 / 255, green: 20 / 255, blue: 12 / 255, alpha: 1)),
      primaryButtonBackgroundColor: UIColor(red: 76 / 255, green: 195 / 255, blue: 138 / 255, alpha: 1)
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { shield() }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { shield() }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { shield() }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { shield() }
}
