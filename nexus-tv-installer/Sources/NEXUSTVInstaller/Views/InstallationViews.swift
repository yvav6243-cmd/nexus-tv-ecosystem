import SwiftUI

// MARK: - 5. Installation Screen
public struct InstallationScreenView: View {
    @ObservedObject var installer: InstallationManager
    @ObservedObject var historyStore: HistoryStore
    let device: DetectedTVDevice
    let iphoneIP: String
    let onCompleted: () -> Void

    @State private var port80ServerIP: String = ""
    @State private var showConfirmDialog: Bool = false
    @State private var showUSBExporter: Bool = false

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Установка NEXUS TV \(OrsayPackageMetadata.embeddedRelease.version)")
                    .font(.title3.weight(.bold))

                VStack(alignment: .leading, spacing: 6) {
                    Text("Целевое устройство: \(device.modelCode) (\(device.firmwareBranch))")
                        .font(.subheadline.weight(.semibold))
                    Text("Режим установки: Пользовательский виджет Samsung Orsay Smart Hub (без модификации заводской прошивки).")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .padding()
                .background(Color(white: 0.11))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                VStack(alignment: .leading, spacing: 8) {
                    Text("IP-адрес локального HTTP-сервера порта 80 для генерации widgetlist.xml:")
                        .font(.caption.weight(.semibold))
                    TextField("Например 192.168.1.100", text: $port80ServerIP)
                        .textFieldStyle(.roundedBorder)
                        .autocorrectionDisabled()
                }
                .padding()
                .background(Color(white: 0.11))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                VStack(alignment: .leading, spacing: 10) {
                    ProgressView(value: installer.progress)
                        .tint(.cyan)
                    Text("\(Int(installer.progress * 100))% — \(installer.currentStageText)")
                        .font(.caption)

                    if !installer.computedSHA256.isEmpty {
                        Text("Проверенный SHA-256 пакета: \(installer.computedSHA256)")
                            .font(.system(.caption2, design: .monospaced))
                            .foregroundStyle(.green)
                    }
                    if installer.companionServerRunning {
                        Text("Сервер сопровождения на iPhone активен: \(installer.companionEndpointURL)")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.cyan)
                    }
                    if let err = installer.lastError {
                        Text("Ошибка: \(err)")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.red)
                    }
                }
                .padding()
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                HStack(spacing: 10) {
                    Button {
                        showConfirmDialog = true
                    } label: {
                        Text(installer.isInstalling ? "Выполняется проверка..." : "Проверить и подготовить установку")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.cyan)
                    .foregroundStyle(.black)
                    .disabled(installer.isInstalling)
                }

                if let bundle = installer.generatedBundleData {
                    HStack {
                        Button("Экспорт комплекта на USB-флешку / в Файлы") {
                            showUSBExporter = true
                        }
                        .buttonStyle(.bordered)

                        if installer.installationSucceeded {
                            Button("Завершить и показать шаги на ТВ →", action: onCompleted)
                                .buttonStyle(.borderedProminent)
                                .tint(.green)
                                .foregroundStyle(.black)
                        }
                    }
                    .fileExporter(
                        isPresented: $showUSBExporter,
                        document: DeploymentBundleDocument(content: bundle),
                        contentType: .json,
                        defaultFilename: "NEXUS_TV_UE40ES7507U_InstallKit.json"
                    ) { _ in }
                }
            }
            .padding()
        }
        .alert("Подтверждение установки NEXUS TV", isPresented: $showConfirmDialog) {
            Button("Подтвердить и запустить", role: .none) {
                Task {
                    await installer.runVerifiedInstallation(
                        device: device,
                        hostIPForPort80Sync: port80ServerIP,
                        iphoneLocalIP: iphoneIP,
                        packageArchiveData: nil,
                        historyStore: historyStore
                    )
                }
            }
            Button("Отмена", role: .cancel) {}
        } message: {
            Text("Будет выполнена криптографическая проверка целостности (SHA-256), сборка widgetlist.xml для \(device.modelCode) и запуск локального сервера сопровождения. Заводская система Samsung T-ECPDEUC не затрагивается.")
        }
    }
}

// MARK: - 6. Installation Complete Screen
public struct InstallationCompleteScreenView: View {
    @ObservedObject var installer: InstallationManager
    let device: DetectedTVDevice
    let onGoBackup: () -> Void
    let onGoHistory: () -> Void

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Label("Комплект готов и верифицирован", systemImage: "checkmark.seal.fill")
                    .font(.title2.weight(.bold))
                    .foregroundStyle(.green)

                Text("Контрольная сумма SHA-256 подтверждена. Выполните финальную штатную синхронизацию на телевизоре \(device.modelCode), после чего NEXUS TV будет работать полностью автономно без подключения iPhone:")
                    .font(.subheadline)

                VStack(alignment: .leading, spacing: 8) {
                    Text("1. Запустите сервер порта 80 из комплекта tools/orsay_sync_server.py на ПК/Mac в той же сети.")
                    Text("2. На пульте ТВ откройте Smart Hub → нажмите TOOLS → Настройки → Учётная запись Samsung → войдите под логином develop (пароль 000000 или пустой).")
                    Text("3. Удерживайте кнопку OK на любой иконке в Smart Hub 3 секунды → выберите «IP Setting» → укажите IP сервера порта 80.")
                    Text("4. Снова удерживайте OK → выберите «Start App Sync». В списке появится иконка NEXUS TV!")
                    Text("5. Автономная работа: NEXUS TV сохраняется во внутренней флеш-памяти ТВ (/mtd_rwcommon/widgets/user/NexusTV) и работает независимо от телефона и ПК.")
                    Text("6. Опциональный автозапуск: Меню → Smart Hub → Автозапуск Ticker → NEXUS TV.")
                }
                .font(.caption)
                .padding()
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                HStack {
                    Button("Открыть System Backup", action: onGoBackup)
                        .buttonStyle(.borderedProminent)
                        .tint(.cyan)
                        .foregroundStyle(.black)

                    Button("Журнал операций", action: onGoHistory)
                        .buttonStyle(.bordered)
                }
            }
            .padding()
        }
    }
}
