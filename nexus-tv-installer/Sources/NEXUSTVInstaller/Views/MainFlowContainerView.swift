import SwiftUI

public struct MainFlowContainerView: View {
    @ObservedObject var discovery: TVDiscoveryService
    @ObservedObject var installer: InstallationManager
    @ObservedObject var backupManager: BackupRestoreManager
    @ObservedObject var updateManager: InstallerUpdateManager
    @ObservedObject var historyStore: HistoryStore

    @State private var activeScreen: InstallerScreen = .welcome
    @State private var selectedMethod: ConnectionMethod = .localNetworkWiFi
    @State private var manualTVIP: String = ""
    @State private var selectedDevice: DetectedTVDevice?

    public init(
        discovery: TVDiscoveryService,
        installer: InstallationManager,
        backupManager: BackupRestoreManager,
        updateManager: InstallerUpdateManager,
        historyStore: HistoryStore
    ) {
        self.discovery = discovery
        self.installer = installer
        self.backupManager = backupManager
        self.updateManager = updateManager
        self.historyStore = historyStore
    }

    public var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                // Top Screen Selector Strip for Instant Access to Any of the 10 Modules
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(InstallerScreen.allCases) { screen in
                            Button {
                                activeScreen = screen
                            } label: {
                                Text(screen.rawValue)
                                    .font(.caption.weight(.semibold))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 7)
                                    .background(activeScreen == screen ? Color.cyan : Color(white: 0.16))
                                    .foregroundStyle(activeScreen == screen ? Color.black : Color.white)
                                    .clipShape(Capsule())
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                }
                .background(Color(red: 0.05, green: 0.07, blue: 0.11))

                Divider()

                Group {
                    switch activeScreen {
                    case .welcome:
                        WelcomeScreenView(
                            onStartInstall: { activeScreen = .connectTV },
                            onOpenBackup: { activeScreen = .systemBackup },
                            onOpenRestore: { activeScreen = .restoreOriginalOS },
                            onOpenUpdates: { activeScreen = .updateSystem },
                            onOpenHistory: { activeScreen = .installationHistory }
                        )

                    case .connectTV:
                        ConnectTVScreenView(
                            selectedMethod: $selectedMethod,
                            manualTVIP: $manualTVIP,
                            localWiFiIP: discovery.localWiFiIP,
                            onProceedDetect: { activeScreen = .detectingDevice }
                        )

                    case .detectingDevice:
                        DetectingDeviceScreenView(
                            discovery: discovery,
                            method: selectedMethod,
                            manualTVIP: manualTVIP,
                            selectedDevice: $selectedDevice,
                            onProceedCompatibility: { activeScreen = .compatibilityCheck },
                            onChangeConnection: { activeScreen = .connectTV }
                        )

                    case .compatibilityCheck:
                        CompatibilityCheckScreenView(
                            device: selectedDevice,
                            method: selectedMethod,
                            onProceedInstall: { activeScreen = .installation },
                            onBackToConnect: { activeScreen = .connectTV }
                        )

                    case .installation:
                        InstallationScreenView(
                            installer: installer,
                            historyStore: historyStore,
                            device: selectedDevice ?? Self.defaultReferenceTV,
                            iphoneIP: discovery.localWiFiIP,
                            onCompleted: { activeScreen = .installationComplete }
                        )

                    case .installationComplete:
                        InstallationCompleteScreenView(
                            installer: installer,
                            device: selectedDevice ?? Self.defaultReferenceTV,
                            onGoBackup: { activeScreen = .systemBackup },
                            onGoHistory: { activeScreen = .installationHistory }
                        )

                    case .systemBackup:
                        SystemBackupScreenView(
                            backupManager: backupManager,
                            installer: installer,
                            iphoneIP: discovery.localWiFiIP,
                            onGoRestore: { activeScreen = .restoreOriginalOS }
                        )

                    case .restoreOriginalOS:
                        RestoreOriginalOSScreenView(
                            backupManager: backupManager,
                            historyStore: historyStore,
                            device: selectedDevice ?? Self.defaultReferenceTV
                        )

                    case .updateSystem:
                        UpdateSystemScreenView(
                            updateManager: updateManager,
                            historyStore: historyStore
                        )

                    case .installationHistory:
                        InstallationHistoryScreenView(historyStore: historyStore)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(red: 0.04, green: 0.06, blue: 0.09))
            }
            .navigationTitle("NEXUS TV Installer")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
        }
    }

    private static let defaultReferenceTV = DetectedTVDevice(
        friendlyName: "Samsung UE40ES7507U",
        modelCode: "UE40ES7507U",
        platformName: "Samsung Legacy Orsay (SDK 3.5)",
        releaseYear: 2012,
        firmwareBranch: "T-ECPDEUC",
        firmwareVersion: "2022.0 / 2023.0",
        ipAddress: "Локальная сеть / USB",
        legacyRemotePort55000Open: false,
        detectionSource: "Эталонный профиль UE40ES7507U"
    )
}
