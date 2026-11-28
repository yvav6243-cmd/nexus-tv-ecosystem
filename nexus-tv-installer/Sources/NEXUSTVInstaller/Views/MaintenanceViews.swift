import SwiftUI
import UniformTypeIdentifiers

// MARK: - 7. System Backup Screen
public struct SystemBackupScreenView: View {
    @ObservedObject var backupManager: BackupRestoreManager
    @ObservedObject var installer: InstallationManager
    let iphoneIP: String
    let onGoRestore: () -> Void

    @State private var showBackupImporter: Bool = false

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("System Backup — Резервное копирование")
                    .font(.title3.weight(.bold))

                Text("Сохраняйте резервные копии настроек, назначений кнопок пульта и плейлистов NEXUS TV по локальной сети (порт 8787) или через USB-накопитель.")
                    .font(.caption)
                    .foregroundStyle(.secondary)

                VStack(alignment: .leading, spacing: 8) {
                    Text(backupManager.restoreStatusMessage)
                        .font(.caption)
                    HStack {
                        Button("Включить приём копий с ТВ (:8787)") {
                            _ = installer.startCompanionHTTPServer(localIP: iphoneIP)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.cyan)
                        .foregroundStyle(.black)

                        Button("Импорт копии JSON из Файлов/USB") {
                            showBackupImporter = true
                        }
                        .buttonStyle(.bordered)
                    }
                }
                .padding()
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .fileImporter(
                    isPresented: $showBackupImporter,
                    allowedContentTypes: [.json, .plainText]
                ) { result in
                    if case .success(let url) = result {
                        let accessed = url.startAccessingSecurityScopedResource()
                        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
                        if let data = try? Data(contentsOf: url),
                           let str = String(data: data, encoding: .utf8) {
                            _ = backupManager.importNexusBackupJSON(str, tvModel: "UE40ES7507U")
                        }
                    }
                }

                Text("Сохранённые резервные копии (\(backupManager.backups.count)):")
                    .font(.subheadline.weight(.bold))

                if backupManager.backups.isEmpty {
                    Text("Резервные копии ещё не созданы. В настройках NEXUS TV на телевизоре выберите «Отправить резервную копию на iPhone» или импортируйте JSON.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                } else {
                    ForEach(backupManager.backups) { item in
                        let valid = backupManager.verifyBackupIntegrity(item)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("\(item.tvModel) • NEXUS TV v\(item.nexusVersion)")
                                .font(.subheadline.weight(.bold))
                            Text("Дата: \(item.createdAt.formatted())")
                                .font(.caption2)
                            Text("Целостность SHA-256: \(valid ? "ПРОВЕРЕНА (\(item.sha256Checksum.prefix(12))...)" : "ПОВРЕЖДЕНА")")
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(valid ? .green : .red)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color(white: 0.13))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }

                Button("Перейти к разделу Restore Original Samsung OS →", action: onGoRestore)
                    .buttonStyle(.bordered)
            }
            .padding()
        }
    }
}

// MARK: - 8. Restore Original Samsung OS Screen (PART 15 Mandatory)
public struct RestoreOriginalOSScreenView: View {
    @ObservedObject var backupManager: BackupRestoreManager
    @ObservedObject var historyStore: HistoryStore
    let device: DetectedTVDevice

    @State private var useUSBFactoryReflash: Bool = false
    @State private var showConfirmRestoreAlert: Bool = false
    @State private var showFirmwareImporter: Bool = false

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Restore Original Samsung OS")
                    .font(.title3.weight(.bold))

                VStack(alignment: .leading, spacing: 6) {
                    Text("Целевая модель: \(device.modelCode)")
                        .font(.subheadline.weight(.semibold))
                    Text("Штатная ветка заводской прошивки: \(device.firmwareBranch)")
                        .font(.caption)
                    Text("Статус заводского образа USB: \(backupManager.factoryFirmwareName)")
                        .font(.caption)
                        .foregroundStyle(backupManager.factoryFirmwareVerified ? .green : .orange)
                }
                .padding()
                .background(Color(white: 0.11))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                Toggle("Дополнительно проверить и подготовить USB-обновление заводской прошивки T-ECPDEUC", isOn: $useUSBFactoryReflash)
                    .font(.caption)
                    .padding()
                    .background(Color(white: 0.11))
                    .clipShape(RoundedRectangle(cornerRadius: 12))

                if useUSBFactoryReflash {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Проверка целостности официального пакета Samsung T-ECPDEUC:")
                            .font(.caption.weight(.bold))
                        Text("Восстановление заводской прошивки через USB разрешено ТОЛЬКО при наличии проверенного оригинального архива ветки T-ECPDEUC. Пакеты от других моделей (например T-MST10PDEUC) блокируются автоматически.")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                        Button("Выбрать и проверить файл заводской прошивки T-ECPDEUC") {
                            showFirmwareImporter = true
                        }
                        .buttonStyle(.bordered)
                    }
                    .padding()
                    .background(Color(white: 0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    .fileImporter(
                        isPresented: $showFirmwareImporter,
                        allowedContentTypes: [.data, .archive]
                    ) { res in
                        if case .success(let url) = res {
                            let accessed = url.startAccessingSecurityScopedResource()
                            defer { if accessed { url.stopAccessingSecurityScopedResource() } }
                            if let data = try? Data(contentsOf: url) {
                                _ = backupManager.validateOfficialSamsungFirmwareFile(fileName: url.lastPathComponent, data: data)
                            }
                        }
                    }
                }

                // Mandatory prominent button required by PART 15
                Button {
                    showConfirmRestoreAlert = true
                } label: {
                    Text("RESTORE ORIGINAL SAMSUNG OS")
                        .font(.headline.weight(.heavy))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                }
                .buttonStyle(.borderedProminent)
                .tint(.red)
                .foregroundStyle(.white)

                Text(backupManager.restoreStatusMessage)
                    .font(.caption)
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color(white: 0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .padding()
        }
        .alert("Подтвердите возврат к заводской системе Samsung", isPresented: $showConfirmRestoreAlert) {
            Button("Подтвердить RESTORE ORIGINAL SAMSUNG OS", role: .destructive) {
                _ = backupManager.executeRestoreOriginalSamsungOS(
                    deviceModel: device.modelCode,
                    requireUSBFactoryReflash: useUSBFactoryReflash,
                    historyStore: historyStore
                )
            }
            Button("Отмена", role: .cancel) {}
        } message: {
            Text(
                useUSBFactoryReflash
                ? "Будет проверено наличие официального образа T-ECPDEUC и его контрольная сумма SHA-256 перед подготовкой восстановления по USB."
                : "Поскольку NEXUS TV установлена без изменения системных разделов T-ECPDEUC, будет выполнена штатная процедура удаления пользовательской оболочки и возврата к заводскому Smart Hub Samsung."
            )
        }
    }
}

// MARK: - 9. Update System Screen (PART 16)
public struct UpdateSystemScreenView: View {
    @ObservedObject var updateManager: InstallerUpdateManager
    @ObservedObject var historyStore: HistoryStore

    @State private var manifestURL: String = "http://127.0.0.1:8787/manifest.json"
    @State private var packageURL: String = "http://127.0.0.1:8787/NexusTV_1.0.0_Europe.zip"

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Update System — Обновления NEXUS TV")
                    .font(.title3.weight(.bold))

                VStack(alignment: .leading, spacing: 6) {
                    Text("Текущая подготовленная версия: \(updateManager.currentInstalledVersion)")
                        .font(.subheadline.weight(.semibold))
                    Text(updateManager.statusText)
                        .font(.caption)
                        .foregroundStyle(.cyan)
                }
                .padding()
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                VStack(alignment: .leading, spacing: 8) {
                    Text("URL манифеста обновлений (manifest.json):")
                        .font(.caption.weight(.semibold))
                    TextField("http://.../manifest.json", text: $manifestURL)
                        .textFieldStyle(.roundedBorder)
                        .autocorrectionDisabled()

                    Button("Проверить наличие новой версии") {
                        Task { await updateManager.checkForUpdate(manifestURLString: manifestURL) }
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.cyan)
                    .foregroundStyle(.black)
                    .disabled(updateManager.isWorking)
                }
                .padding()
                .background(Color(white: 0.11))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                if let upd = updateManager.availableUpdate {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Найдена версия \(upd.version) (SHA-256: \(upd.sha256.prefix(16))...)")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(.green)
                        TextField("URL архива обновления .zip", text: $packageURL)
                            .textFieldStyle(.roundedBorder)
                        Button("Резервировать текущую версию, проверить SHA-256 и обновить") {
                            Task {
                                await updateManager.downloadVerifyAndStageUpdate(
                                    packageURLString: packageURL,
                                    currentPackageData: Data("v\(updateManager.currentInstalledVersion)".utf8),
                                    history: historyStore
                                )
                            }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.green)
                        .foregroundStyle(.black)
                    }
                    .padding()
                    .background(Color(white: 0.13))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                if updateManager.canRollback {
                    Button("Откатить к зарезервированной предыдущей версии") {
                        _ = updateManager.rollbackToPreviousVersion(history: historyStore)
                    }
                    .buttonStyle(.bordered)
                }
            }
            .padding()
        }
    }
}

// MARK: - 10. Installation History Screen
public struct InstallationHistoryScreenView: View {
    @ObservedObject var historyStore: HistoryStore

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text("Installation History — Журнал")
                        .font(.title3.weight(.bold))
                    Spacer()
                    if !historyStore.entries.isEmpty {
                        Button("Очистить") {
                            historyStore.clear()
                        }
                        .buttonStyle(.bordered)
                    }
                }

                if historyStore.entries.isEmpty {
                    Text("Журнал операций пока пуст.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .padding(.top, 12)
                } else {
                    ForEach(historyStore.entries) { entry in
                        VStack(alignment: .leading, spacing: 5) {
                            HStack {
                                Image(systemName: entry.succeeded ? "checkmark.circle.fill" : "exclamationmark.triangle.fill")
                                    .foregroundStyle(entry.succeeded ? .green : .orange)
                                Text(entry.operation)
                                    .font(.subheadline.weight(.bold))
                            }
                            Text("\(entry.targetModel) • \(entry.connectionMethod) • \(entry.timestamp.formatted())")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                            Text(entry.details)
                                .font(.caption)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color(white: 0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }
            }
            .padding()
        }
    }
}
