import Foundation

/// Safari asks for the rules; the app writes them to the shared app group on every
/// policy change (Blocker.writeSafariRules). Before the first write, the bundled
/// default (adult + bypass sites) is used.
final class ContentBlockerRequestHandler: NSObject, NSExtensionRequestHandling {
  func beginRequest(with context: NSExtensionContext) {
    let shared = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.nikao.app")?
      .appendingPathComponent("blockerList.json")
    let url = shared.flatMap { FileManager.default.fileExists(atPath: $0.path) ? $0 : nil }
      ?? Bundle.main.url(forResource: "blockerList", withExtension: "json")
    let item = NSExtensionItem()
    if let url, let provider = NSItemProvider(contentsOf: url) { item.attachments = [provider] }
    context.completeRequest(returningItems: [item], completionHandler: nil)
  }
}
