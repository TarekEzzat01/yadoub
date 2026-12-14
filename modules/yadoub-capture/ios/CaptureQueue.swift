import Foundation

/// Append-only JSON Lines queue in the App Group container.
/// Written by the App Intent (Shortcuts automation, app not opened) and drained by JS on launch/foreground.
/// The raw message text stays on the device: this file never leaves the App Group.
public enum CaptureQueue {
  public static let fileName = "capture-queue.jsonl"
  public static let lastKey = "yadoub.capture.lastReceivedAt"

  /// App Group id written to Info.plist (`YadoubAppGroup`) by the config plugin.
  public static var appGroup: String? {
    Bundle.main.object(forInfoDictionaryKey: "YadoubAppGroup") as? String
  }

  static var fileURL: URL? {
    guard let group = appGroup,
          let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return nil }
    return dir.appendingPathComponent(fileName)
  }

  private static let lock = NSLock()

  /// Appends one message. Safe across processes via NSFileCoordinator (intent and app can run at the same time).
  @discardableResult
  public static func append(body: String, sender: String?, source: String = "ios_shortcut") -> Bool {
    guard let url = fileURL else { return false }
    let trimmed = body.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty, trimmed.count <= 4000 else { return false }
    let now = ISO8601DateFormatter().string(from: Date())
    var entry: [String: Any] = ["source": source, "body": trimmed, "receivedAt": now]
    if let sender = sender, !sender.isEmpty { entry["sender"] = sender }
    guard var line = try? JSONSerialization.data(withJSONObject: entry) else { return false }
    line.append(0x0A)

    lock.lock(); defer { lock.unlock() }
    var ok = false
    var coordError: NSError?
    NSFileCoordinator().coordinate(writingItemAt: url, options: .forMerging, error: &coordError) { u in
      if !FileManager.default.fileExists(atPath: u.path) {
        FileManager.default.createFile(atPath: u.path, contents: nil, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
      }
      if let h = try? FileHandle(forWritingTo: u) {
        defer { try? h.close() }
        _ = try? h.seekToEnd()
        try? h.write(contentsOf: line)
        ok = true
      }
    }
    if ok, let group = appGroup { UserDefaults(suiteName: group)?.set(now, forKey: lastKey) }
    return ok
  }

  /// Returns every queued entry and empties the queue atomically.
  public static func drain() -> [[String: Any]] {
    guard let url = fileURL else { return [] }
    lock.lock(); defer { lock.unlock() }
    var out: [[String: Any]] = []
    var coordError: NSError?
    NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &coordError) { u in
      guard let data = try? Data(contentsOf: u), !data.isEmpty else { return }
      for chunk in data.split(separator: 0x0A) where !chunk.isEmpty {
        if let obj = try? JSONSerialization.jsonObject(with: Data(chunk)) as? [String: Any] { out.append(obj) }
      }
      try? Data().write(to: u, options: .atomic)
    }
    return out
  }

  public static let pendingKey = "yadoub.capture.pendingAction"

  public static func setPendingAction(_ action: String) {
    guard let group = appGroup else { return }
    UserDefaults(suiteName: group)?.set(action, forKey: pendingKey)
  }

  public static func consumePendingAction() -> String? {
    guard let group = appGroup, let d = UserDefaults(suiteName: group) else { return nil }
    let v = d.string(forKey: pendingKey)
    d.removeObject(forKey: pendingKey)
    return v
  }

  public static var lastReceivedAt: String? {
    guard let group = appGroup else { return nil }
    return UserDefaults(suiteName: group)?.string(forKey: lastKey)
  }
}
