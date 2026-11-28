import Foundation

/// Persistent Installation & Recovery History Store (iOS Application Support).
@MainActor
public final class HistoryStore: ObservableObject {
    @Published public private(set) var entries: [InstallationHistoryEntry] = []
    private let fileURL: URL

    public init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.fileURL = dir.appendingPathComponent("nexus_installer_history.json")
        load()
    }

    public func record(operation: String, targetModel: String, connectionMethod: String, succeeded: Bool, details: String) {
        let entry = InstallationHistoryEntry(
            id: UUID().uuidString,
            timestamp: Date(),
            operation: operation,
            targetModel: targetModel,
            connectionMethod: connectionMethod,
            succeeded: succeeded,
            details: details
        )
        entries.insert(entry, at: 0)
        save()
    }

    public func clear() {
        entries.removeAll()
        save()
    }

    private func load() {
        guard let data = try? Data(contentsOf: fileURL),
              let decoded = try? JSONDecoder().decode([InstallationHistoryEntry].self, from: data) else {
            return
        }
        entries = decoded
    }

    private func save() {
        if let data = try? JSONEncoder().encode(entries) {
            try? data.write(to: fileURL, options: .atomic)
        }
    }
}
