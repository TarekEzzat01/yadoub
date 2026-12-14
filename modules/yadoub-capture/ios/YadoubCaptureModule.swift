import ExpoModulesCore
import UIKit

public class YadoubCaptureModule: Module {
  public func definition() -> ModuleDefinition {
    Name("YadoubCapture")

    /// Everything the App Intent queued since the last drain.
    AsyncFunction("drain") { () -> [[String: Any]] in
      return CaptureQueue.drain()
    }

    /// iOS can't see Shortcuts automations; "enabled" = the App Group is configured.
    AsyncFunction("isEnabled") { () -> Bool in
      return CaptureQueue.fileURL != nil
    }

    AsyncFunction("consumePendingAction") { () -> String? in
      return CaptureQueue.consumePendingAction()
    }

    AsyncFunction("lastReceivedAt") { () -> String? in
      return CaptureQueue.lastReceivedAt
    }

    AsyncFunction("openSettings") { () in
      if let url = URL(string: "shortcuts://") {
        await UIApplication.shared.open(url)
      }
    }

    /// Same path the intent uses, so the "try it" button exercises the App Group queue for real.
    AsyncFunction("enqueueTest") { (body: String) in
      CaptureQueue.append(body: body, sender: "YadoubTest", source: "ios_shortcut")
    }

    /// Android-only concept; no-op on iOS (the Shortcut's own filter decides what is sent).
    AsyncFunction("setAllowlist") { (_: [String]) in }
  }
}
