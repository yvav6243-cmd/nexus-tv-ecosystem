import SwiftUI

@main
public struct NEXUSTVInstallerApp: App {
    @StateObject private var discovery = TVDiscoveryService()
    @StateObject private var installer = InstallationManager()
    @StateObject private var backupManager = BackupRestoreManager()
    @StateObject private var updateManager = InstallerUpdateManager()
    @StateObject private var historyStore = HistoryStore()

    public init() {}

    public var body: some Scene {
        WindowGroup {
            MainFlowContainerView(
                discovery: discovery,
                installer: installer,
                backupManager: backupManager,
                updateManager: updateManager,
                historyStore: historyStore
            )
            .preferredColorScheme(.dark)
        }
    }
}
