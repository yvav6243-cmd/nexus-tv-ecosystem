import SwiftUI

// MARK: - 1. Welcome Screen
public struct WelcomeScreenView: View {
    let onStartInstall: () -> Void
    let onOpenBackup: () -> Void
    let onOpenRestore: () -> Void
    let onOpenUpdates: () -> Void
    let onOpenHistory: () -> Void

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("NEXUS TV INSTALLER")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.cyan)
                    Text("Установка, обновление и восстановление NEXUS TV")
                        .font(.title2.weight(.bold))
                    Text("Специализированный инженерный инструмент для телевизора Samsung UE40ES7507U (платформа Orsay 2012, ветка прошивки T-ECPDEUC). Это НЕ пульт ежедневного управления, а система развёртывания и резервного копирования.")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .padding()
                .background(Color(white: 0.11))
                .clipShape(RoundedRectangle(cornerRadius: 14))

                Button(action: onStartInstall) {
                    Label("Начать подключение и установку NEXUS TV", systemImage: "tv.and.mediabox")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                }
                .buttonStyle(.borderedProminent)
                .tint(.cyan)
                .foregroundStyle(.black)

                VStack(spacing: 10) {
                    installerMenuButton("System Backup — Резервные копии", icon: "externaldrive.badge.checkmark", action: onOpenBackup)
                    installerMenuButton("Restore Original Samsung OS", icon: "arrow.counterclockwise.shield", action: onOpenRestore)
                    installerMenuButton("Update System — Обновления NEXUS TV", icon: "arrow.triangle.2.circlepath.circle", action: onOpenUpdates)
                    installerMenuButton("Installation History — Журнал операций", icon: "clock.arrow.circlepath", action: onOpenHistory)
                }
            }
            .padding()
        }
    }

    private func installerMenuButton(_ title: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                Image(systemName: icon)
                    .foregroundStyle(.cyan)
                Text(title)
                    .font(.subheadline.weight(.semibold))
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            .padding()
            .background(Color(white: 0.12))
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
        .buttonStyle(.plain)
    }
}

// MARK: - 2. Connect TV Screen
public struct ConnectTVScreenView: View {
    @Binding var selectedMethod: ConnectionMethod
    @Binding var manualTVIP: String
    let localWiFiIP: String
    let onProceedDetect: () -> Void

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Подключение к телевизору")
                    .font(.title3.weight(.bold))

                Text("Выберите физический интерфейс подключения между iPhone и телевизором Samsung UE40ES7507U:")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)

                ForEach(ConnectionMethod.allCases) { method in
                    Button {
                        selectedMethod = method
                    } label: {
                        HStack(alignment: .top, spacing: 12) {
                            Image(systemName: selectedMethod == method ? "checkmark.circle.fill" : "circle")
                                .foregroundStyle(selectedMethod == method ? .cyan : .secondary)
                                .font(.title3)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(method.rawValue)
                                    .font(.subheadline.weight(.bold))
                                Text(descriptionForMethod(method))
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                        }
                        .padding()
                        .background(Color(white: selectedMethod == method ? 0.16 : 0.10))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                }

                if selectedMethod == .localNetworkWiFi {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Локальный IP вашего iPhone: \(localWiFiIP)")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.cyan)
                        TextField("IP телевизора (необязательно, например 192.168.1.50)", text: $manualTVIP)
                            .textFieldStyle(.roundedBorder)
                            .autocorrectionDisabled()
                    }
                    .padding()
                    .background(Color(white: 0.11))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                Button(action: onProceedDetect) {
                    Text("Перейти к обнаружению устройства →")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                }
                .buttonStyle(.borderedProminent)
                .tint(.cyan)
                .foregroundStyle(.black)
            }
            .padding()
        }
    }

    private func descriptionForMethod(_ method: ConnectionMethod) -> String {
        switch method {
        case .directUSBCable:
            return "Проверка прямого USB-соединения. Внимание: iOS и USB Host порт ТВ имеют аппаратные ограничения (будут показаны на проверке)."
        case .usbFlashAdapter:
            return "Подключите FAT32 USB-флешку к iPhone через адаптер Lightning/USB-C для записи проверенного комплекта установки и восстановления."
        case .localNetworkWiFi:
            return "Автоматическое обнаружение ТВ по протоколу UPnP/SSDP и проверка порта Orsay 55000 в одной сети Wi-Fi/LAN."
        }
    }
}

// MARK: - 3. Detecting Device Screen
public struct DetectingDeviceScreenView: View {
    @ObservedObject var discovery: TVDiscoveryService
    let method: ConnectionMethod
    let manualTVIP: String
    @Binding var selectedDevice: DetectedTVDevice?
    let onProceedCompatibility: () -> Void
    let onChangeConnection: () -> Void

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Обнаружение устройства")
                    .font(.title3.weight(.bold))

                HStack(spacing: 12) {
                    if discovery.isScanning {
                        ProgressView()
                    } else {
                        Image(systemName: "antenna.radiowaves.left.and.right")
                            .foregroundStyle(.cyan)
                    }
                    Text(discovery.scanStatusMessage)
                        .font(.subheadline)
                }
                .padding()
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                ForEach(discovery.discoveredDevices) { tv in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(tv.friendlyName)
                            .font(.headline)
                        Text("Модель: \(tv.modelCode) • Платформа: \(tv.platformName)")
                            .font(.caption)
                        Text("Ветка прошивки: \(tv.firmwareBranch) • IP: \(tv.ipAddress)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Button("Выбрать это устройство и проверить совместимость") {
                            selectedDevice = tv
                            onProceedCompatibility()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.cyan)
                        .foregroundStyle(.black)
                        .padding(.top, 4)
                    }
                    .padding()
                    .background(Color(white: 0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                if !discovery.isScanning && discovery.discoveredDevices.isEmpty && method != .directUSBCable {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Если маршрутизатор блокирует широковещательные SSDP-пакеты, вы можете продолжить с ручным подтверждением целевой модели Samsung UE40ES7507U:")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Button("Подтвердить профиль Samsung UE40ES7507U вручную") {
                            selectedDevice = DetectedTVDevice(
                                friendlyName: "Samsung UE40ES7507U (Ручной профиль)",
                                modelCode: "UE40ES7507U",
                                platformName: "Samsung Legacy Orsay (SDK 3.5)",
                                releaseYear: 2012,
                                firmwareBranch: "T-ECPDEUC",
                                firmwareVersion: "Проверьте в Меню → Поддержка → Обращение в Samsung",
                                ipAddress: manualTVIP.isEmpty ? "Локальная сеть" : manualTVIP,
                                legacyRemotePort55000Open: false,
                                detectionSource: "Подтверждено пользователем"
                            )
                            onProceedCompatibility()
                        }
                        .buttonStyle(.bordered)
                    }
                    .padding()
                    .background(Color(white: 0.11))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                HStack {
                    Button("Повторить поиск") {
                        Task { await discovery.startDetection(method: method, manualIP: manualTVIP) }
                    }
                    .buttonStyle(.bordered)

                    if method == .directUSBCable {
                        Button("Показать отчёт об ограничениях USB →") {
                            selectedDevice = nil
                            onProceedCompatibility()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.orange)
                    }

                    Button("Изменить способ подключения", action: onChangeConnection)
                        .buttonStyle(.bordered)
                }
            }
            .padding()
        }
        .task {
            await discovery.startDetection(method: method, manualIP: manualTVIP)
        }
    }
}

// MARK: - 4. Compatibility Check Screen
public struct CompatibilityCheckScreenView: View {
    let device: DetectedTVDevice?
    let method: ConnectionMethod
    let onProceedInstall: () -> Void
    let onBackToConnect: () -> Void

    public var body: some View {
        let report = CompatibilityChecker.evaluate(device: device, method: method)

        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Проверка совместимости")
                    .font(.title3.weight(.bold))

                Text(report.verdict.rawValue)
                    .font(.subheadline.weight(.bold))
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(report.canProceedToInstall ? Color.green.opacity(0.22) : Color.orange.opacity(0.25))
                    .clipShape(RoundedRectangle(cornerRadius: 10))

                if let tv = device {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Модель: \(tv.modelCode) (\(tv.releaseYear))")
                            .font(.subheadline.weight(.semibold))
                        Text("Платформа: \(tv.platformName)")
                            .font(.caption)
                        Text("Ветка прошивки: \(tv.firmwareBranch) • Версия: \(tv.firmwareVersion)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    .padding()
                    .background(Color(white: 0.11))
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text("Доступный метод установки:")
                        .font(.subheadline.weight(.bold))
                    Text(report.availableInstallMethod)
                        .font(.caption)
                        .foregroundStyle(.cyan)

                    Divider()

                    Text("Результаты инженерной проверки:")
                        .font(.subheadline.weight(.bold))
                    ForEach(report.technicalFindings, id: \.self) { item in
                        Text("• \(item)")
                            .font(.caption)
                    }

                    if !report.hardwareWarnings.isEmpty {
                        Divider()
                        ForEach(report.hardwareWarnings, id: \.self) { warn in
                            Text("⚠ \(warn)")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.yellow)
                        }
                    }
                }
                .padding()
                .background(Color(white: 0.12))
                .clipShape(RoundedRectangle(cornerRadius: 12))

                HStack {
                    Button("← Назад к выбору подключения", action: onBackToConnect)
                        .buttonStyle(.bordered)

                    if report.canProceedToInstall {
                        Button("Перейти к установке →", action: onProceedInstall)
                            .buttonStyle(.borderedProminent)
                            .tint(.cyan)
                            .foregroundStyle(.black)
                    }
                }
            }
            .padding()
        }
    }
}
