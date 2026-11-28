import Foundation
import UniformTypeIdentifiers
import SwiftUI

public enum InstallerScreen: String, CaseIterable, Identifiable {
    case welcome = "1. Welcome"
    case connectTV = "2. Connect TV"
    case detectingDevice = "3. Detecting Device"
    case compatibilityCheck = "4. Compatibility Check"
    case installation = "5. Installation"
    case installationComplete = "6. Installation Complete"
    case systemBackup = "7. System Backup"
    case restoreOriginalOS = "8. Restore Original Samsung OS"
    case updateSystem = "9. Update System"
    case installationHistory = "10. Installation History"

    public var id: String { rawValue }
}

public enum ConnectionMethod: String, Codable, CaseIterable, Identifiable {
    case directUSBCable = "Прямой кабель iPhone ↔ USB ТВ"
    case usbFlashAdapter = "USB-накопитель через адаптер Lightning / USB-C"
    case localNetworkWiFi = "Локальная сеть Wi-Fi / LAN (UPnP + Smart Hub Sync)"

    public var id: String { rawValue }
}

public enum CompatibilityVerdict: String, Codable {
    case compatibleOrsay = "СОВМЕСТИМО (Samsung Orsay E-Series)"
    case blockedDirectUSB = "ПРЯМАЯ УСТАНОВКА ПО КАБЕЛЮ НЕДОСТУПНА (Ограничение USB Host / iOS)"
    case incompatibleTizen = "НЕСОВМЕСТИМО (Современная платформа Tizen)"
    case incompatibleFirmwareBranch = "НЕСОВМЕСТИМАЯ ПРОШИВКА ДРУГОЙ МОДЕЛИ"
}

public struct DetectedTVDevice: Identifiable, Codable, Equatable {
    public var id: String
    public var friendlyName: String
    public var modelCode: String
    public var platformName: String
    public var releaseYear: Int
    public var firmwareBranch: String
    public var firmwareVersion: String
    public var ipAddress: String
    public var legacyRemotePort55000Open: Bool
    public var detectionSource: String

    public init(
        id: String = UUID().uuidString,
        friendlyName: String,
        modelCode: String,
        platformName: String,
        releaseYear: Int,
        firmwareBranch: String,
        firmwareVersion: String,
        ipAddress: String,
        legacyRemotePort55000Open: Bool,
        detectionSource: String
    ) {
        self.id = id
        self.friendlyName = friendlyName
        self.modelCode = modelCode
        self.platformName = platformName
        self.releaseYear = releaseYear
        self.firmwareBranch = firmwareBranch
        self.firmwareVersion = firmwareVersion
        self.ipAddress = ipAddress
        self.legacyRemotePort55000Open = legacyRemotePort55000Open
        self.detectionSource = detectionSource
    }
}

public struct CompatibilityAssessment: Equatable {
    public let verdict: CompatibilityVerdict
    public let canProceedToInstall: Bool
    public let availableInstallMethod: String
    public let technicalFindings: [String]
    public let hardwareWarnings: [String]
}

public struct OrsayPackageMetadata: Codable, Equatable {
    public let widgetId: String
    public let version: String
    public let targetModel: String
    public let compatibleFirmwareBranch: String
    public let fileName: String
    public let sizeBytes: Int
    public let sha256: String
    public let buildDate: String

    public static let embeddedRelease = OrsayPackageMetadata(
        widgetId: "NexusTV",
        version: "1.0.0",
        targetModel: "UE40ES7507U",
        compatibleFirmwareBranch: "T-ECPDEUC",
        fileName: "NexusTV_1.0.0_Europe.zip",
        sizeBytes: 94370,
        sha256: "72f999a0f225448b6c0932f85e147818a93aaf5c33254d50570d1c36ce1976cd",
        buildDate: "2026-11-28"
    )
}

public struct SystemBackupItem: Identifiable, Codable {
    public let id: String
    public let createdAt: Date
    public let tvModel: String
    public let firmwareBranch: String
    public let nexusVersion: String
    public let configJSON: String
    public let sha256Checksum: String
    public let verifiedFactoryFirmwareFile: String?
    public let verifiedFactoryFirmwareSHA256: String?
}

public struct InstallationHistoryEntry: Identifiable, Codable {
    public let id: String
    public let timestamp: Date
    public let operation: String
    public let targetModel: String
    public let connectionMethod: String
    public let succeeded: Bool
    public let details: String
}

/// Exportable folder/archive document for writing deployment & recovery files to an external FAT32 USB drive via iOS Files picker
public struct DeploymentBundleDocument: FileDocument {
    public static var readableContentTypes: [UTType] { [.json, .xml, .plainText] }
    public var content: Data

    public init(content: Data) {
        self.content = content
    }

    public init(configuration: ReadConfiguration) throws {
        self.content = configuration.file.regularFileContents ?? Data()
    }

    public func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: content)
    }
}
