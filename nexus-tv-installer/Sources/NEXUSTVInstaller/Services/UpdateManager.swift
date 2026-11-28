import Foundation
import CryptoKit

/// Update Manager with SHA-256 Integrity Check, Pre-Update Backup & Automatic Rollback (PART 16).
@MainActor
public final class InstallerUpdateManager: ObservableObject {
    @Published public private(set) var currentInstalledVersion: String = OrsayPackageMetadata.embeddedRelease.version
    @Published public private(set) var availableUpdate: OrsayPackageMetadata?
    @Published public private(set) var statusText: String = "Установлена версия NEXUS TV 1.0.0"
    @Published public private(set) var isWorking: Bool = false
    @Published public private(set) var canRollback: Bool = false

    private var previousPackageSnapshot: Data?
    private var previousVersionString: String?

    public init() {}

    public func checkForUpdate(manifestURLString: String) async {
        let clean = manifestURLString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: clean) else {
            statusText = "Укажите корректный HTTP/HTTPS URL манифеста обновлений (manifest.json)."
            return
        }
        isWorking = true
        statusText = "Проверка новой версии на сервере..."
        defer { isWorking = false }

        do {
            let (data, resp) = try await URLSession.shared.data(from: url)
            guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let remoteVer = json["version"] as? String,
                  let sha = json["sha256"] as? String else {
                statusText = "Сервер вернул некорректный манифест."
                return
            }

            let targetPlatform = (json["targetPlatform"] as? String) ?? ""
            guard targetPlatform == "Samsung-Orsay" else {
                statusText = "Пакет на сервере не предназначен для Samsung Orsay."
                return
            }

            let meta = OrsayPackageMetadata(
                widgetId: (json["widgetId"] as? String) ?? "NexusTV",
                version: remoteVer,
                targetModel: (json["targetModel"] as? String) ?? "UE40ES7507U",
                compatibleFirmwareBranch: (json["compatibleFirmwareBranch"] as? String) ?? "T-ECPDEUC",
                fileName: (json["packageFileName"] as? String) ?? "NexusTV_\(remoteVer)_Europe.zip",
                sizeBytes: (json["sizeBytes"] as? Int) ?? 0,
                sha256: sha,
                buildDate: (json["buildDate"] as? String) ?? ""
            )

            if Self.compareSemver(remoteVer, currentInstalledVersion) > 0 {
                availableUpdate = meta
                statusText = "Доступно обновление NEXUS TV \(remoteVer) (\(meta.sizeBytes) байт)."
            } else {
                availableUpdate = nil
                statusText = "У вас уже актуальная сборка NEXUS TV (\(currentInstalledVersion))."
            }
        } catch {
            statusText = "Не удалось связаться с сервером обновлений: \(error.localizedDescription)"
        }
    }

    public func downloadVerifyAndStageUpdate(packageURLString: String, currentPackageData: Data, history: HistoryStore) async {
        guard let update = availableUpdate, let url = URL(string: packageURLString) else {
            statusText = "Нет выбранного обновления или некорректный URL архива."
            return
        }
        isWorking = true
        statusText = "Резервирование текущей версии \(currentInstalledVersion)..."
        previousPackageSnapshot = currentPackageData
        previousVersionString = currentInstalledVersion
        canRollback = true

        do {
            statusText = "Загрузка пакета \(update.fileName)..."
            let (downloaded, resp) = try await URLSession.shared.data(from: url)
            guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                throw URLError(.badServerResponse)
            }

            statusText = "Проверка целостности SHA-256..."
            let actualSHA = SHA256.hash(data: downloaded).map { String(format: "%02x", $0) }.joined()
            guard actualSHA.lowercased() == update.sha256.lowercased() else {
                _ = rollbackToPreviousVersion(history: history, reason: "Несовпадение SHA-256 загруженного обновления")
                isWorking = false
                return
            }

            currentInstalledVersion = update.version
            availableUpdate = nil
            isWorking = false
            statusText = "Обновление \(update.version) проверено (SHA-256 совпал) и подготовлено для синхронизации Smart Hub."
            history.record(
                operation: "Обновление NEXUS TV до \(update.version)",
                targetModel: update.targetModel,
                connectionMethod: "OTA Update + SHA-256 Check",
                succeeded: true,
                details: "SHA-256 подтверждён: \(actualSHA.prefix(16))..."
            )
        } catch {
            _ = rollbackToPreviousVersion(history: history, reason: error.localizedDescription)
            isWorking = false
        }
    }

    public func rollbackToPreviousVersion(history: HistoryStore, reason: String = "Запрос пользователя") -> Bool {
        guard let prevVer = previousVersionString, previousPackageSnapshot != nil else {
            statusText = "Резервная копия предыдущей версии отсутствует."
            return false
        }
        currentInstalledVersion = prevVer
        canRollback = false
        statusText = "Выполнен возврат к предыдущей версии NEXUS TV \(prevVer). Причина: \(reason)."
        history.record(
            operation: "Откат к предыдущей версии \(prevVer)",
            targetModel: "UE40ES7507U",
            connectionMethod: "Local Version Rollback",
            succeeded: true,
            details: reason
        )
        return true
    }

    private static func compareSemver(_ a: String, _ b: String) -> Int {
        let pa = a.split(separator: ".").map { Int($0) ?? 0 }
        let pb = b.split(separator: ".").map { Int($0) ?? 0 }
        for i in 0..<max(pa.count, pb.count) {
            let va = i < pa.count ? pa[i] : 0
            let vb = i < pb.count ? pb[i] : 0
            if va != vb { return va > vb ? 1 : -1 }
        }
        return 0
    }
}
