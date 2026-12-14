// Copied into the iOS app target by the yadoub-capture config plugin.
// App Intents must live in the app target so Xcode's metadata extraction finds them.
import AppIntents
import YadoubCapture

/// Run by a Shortcuts personal automation ("When I get a message containing SAR/ريال").
/// The app is NOT opened: the text is appended to the App Group queue and parsed next time the app runs.
@available(iOS 16.4, *)
struct LogBankMessageIntent: AppIntent {
  static var title: LocalizedStringResource = "Log bank message"
  static var description = IntentDescription("Sends a bank SMS to Yadoub to log the transaction. The text stays on this iPhone.")
  static var openAppWhenRun: Bool = false
  static var isDiscoverable: Bool = true

  @Parameter(title: "Message")
  var message: String

  @Parameter(title: "Sender", default: nil)
  var sender: String?

  func perform() async throws -> some IntentResult {
    CaptureQueue.append(body: message, sender: sender)
    return .result()
  }
}

/// Opens the quick-add sheet (used by the Back Tap shortcut).
@available(iOS 16.4, *)
struct AddTransactionIntent: AppIntent {
  static var title: LocalizedStringResource = "Add transaction"
  static var openAppWhenRun: Bool = true

  // OpenURLIntent needs iOS 18; instead leave a flag the app consumes when it comes to the foreground.
  func perform() async throws -> some IntentResult {
    CaptureQueue.setPendingAction("add")
    return .result()
  }
}

@available(iOS 16.4, *)
struct YadoubShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: LogBankMessageIntent(), phrases: ["Log a bank message in \(.applicationName)"], shortTitle: "Log bank message", systemImageName: "tray.and.arrow.down")
    AppShortcut(intent: AddTransactionIntent(), phrases: ["Add a transaction in \(.applicationName)"], shortTitle: "Add transaction", systemImageName: "plus.circle")
  }
}
