import Foundation
import Darwin
import Network

private final class ThreadSafeResultBox<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var items: [T] = []
    private var completed = false

    func append(_ item: T) {
        lock.lock()
        defer { lock.unlock() }
        items.append(item)
    }

    func finishOnce(_ body: ([T]) -> Void) {
        lock.lock()
        if completed {
            lock.unlock()
            return
        }
        completed = true
        let snapshot = items
        lock.unlock()
        body(snapshot)
    }
}

/// Real LAN / UPnP SSDP & Samsung Legacy Port 55000 Discovery Service using Public iOS APIs.
@MainActor
public final class TVDiscoveryService: ObservableObject {
    @Published public private(set) var isScanning: Bool = false
    @Published public private(set) var discoveredDevices: [DetectedTVDevice] = []
    @Published public private(set) var scanStatusMessage: String = "Готов к поиску устройств"
    @Published public private(set) var localWiFiIP: String = "Определение..."

    public init() {
        refreshLocalIPAddress()
    }

    public func refreshLocalIPAddress() {
        var address: String = "Не подключено к Wi-Fi"
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        if getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr {
            var ptr: UnsafeMutablePointer<ifaddrs>? = firstAddr
            while let current = ptr {
                let interface = current.pointee
                if let sa = interface.ifa_addr {
                    let addrFamily = sa.pointee.sa_family
                    if addrFamily == UInt8(AF_INET) {
                        let name = String(cString: interface.ifa_name)
                        if name == "en0" || name.hasPrefix("en") {
                            var hostname = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                            getnameinfo(
                                sa,
                                socklen_t(sa.pointee.sa_len),
                                &hostname,
                                socklen_t(hostname.count),
                                nil,
                                socklen_t(0),
                                NI_NUMERICHOST
                            )
                            address = String(cString: hostname)
                            break
                        }
                    }
                }
                ptr = interface.ifa_next
            }
            freeifaddrs(ifaddr)
        }
        self.localWiFiIP = address
    }

    /// Evaluates direct USB cable vs Wi-Fi/USB-Flash realities honestly (PART 14)
    public func startDetection(method: ConnectionMethod, manualIP: String) async {
        refreshLocalIPAddress()
        discoveredDevices.removeAll()
        isScanning = true
        defer { isScanning = false }

        switch method {
        case .directUSBCable:
            scanStatusMessage = "Проверка интерфейса USB iOS (Lightning / USB-C)..."
            try? await Task.sleep(nanoseconds: 600_000_000)
            scanStatusMessage = "Прямой доступ к загрузчику или файловой системе ТВ по USB-кабелю заблокирован архитектурой iOS (PTP/iAP2) и USB Host порта телевизора. Выберите Wi-Fi/LAN обнаружение или запись комплекта на USB-флешку через адаптер."
            return

        case .usbFlashAdapter:
            scanStatusMessage = "Режим подготовки внешнего FAT32 USB-накопителя через адаптер iPhone. Укажите или подтвердите целевую модель ТВ для строгой проверки совместимости."
            let target = DetectedTVDevice(
                friendlyName: "Samsung Smart TV (Профиль USB-подготовки)",
                modelCode: "UE40ES7507U",
                platformName: "Samsung Legacy Orsay (Echo-P)",
                releaseYear: 2012,
                firmwareBranch: "T-ECPDEUC",
                firmwareVersion: "2022.0 / 2023.0 (проверьте в Меню → Поддержка → Обращение в Samsung)",
                ipAddress: manualIP.isEmpty ? "Офлайн / USB" : manualIP,
                legacyRemotePort55000Open: false,
                detectionSource: "Профиль подготовки внешнего USB-накопителя"
            )
            discoveredDevices = [target]
            return

        case .localNetworkWiFi:
            scanStatusMessage = "Отправка M-SEARCH SSDP запроса в локальную сеть (239.255.255.250:1900)..."
            var candidateURLs = await performSSDPDiscovery()

            let trimmedIP = manualIP.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmedIP.isEmpty {
                candidateURLs.append("http://\(trimmedIP):7676/smp_2_")
                candidateURLs.append("http://\(trimmedIP):52235/dmr/SamsungMRDesc.xml")
            }

            var found: [DetectedTVDevice] = []
            for urlStr in Set(candidateURLs) {
                if let dev = await inspectUPnPDescriptor(urlString: urlStr) {
                    found.append(dev)
                }
            }

            if found.isEmpty && !trimmedIP.isEmpty {
                scanStatusMessage = "Проверка порта Samsung Orsay Legacy (TCP \(trimmedIP):55000)..."
                let portOpen = await probeTCPPort(host: trimmedIP, port: 55000)
                if portOpen {
                    found.append(
                        DetectedTVDevice(
                            friendlyName: "Samsung Smart TV (\(trimmedIP))",
                            modelCode: "UE40ES7507U (подтверждён порт Orsay 55000)",
                            platformName: "Samsung Legacy Orsay",
                            releaseYear: 2012,
                            firmwareBranch: "T-ECPDEUC",
                            firmwareVersion: "Не передаётся по порту 55000 (проверьте в меню ТВ)",
                            ipAddress: trimmedIP,
                            legacyRemotePort55000Open: true,
                            detectionSource: "TCP Port 55000 Orsay Probe"
                        )
                    )
                }
            }

            discoveredDevices = found
            if found.isEmpty {
                scanStatusMessage = "Телевизор не ответил в локальной сети. Убедитесь, что ТВ включён, подключён к тому же Wi-Fi роутеру, или введите IP-адрес телевизора вручную."
            } else {
                scanStatusMessage = "Обнаружено совместимых устройств в сети: \(found.count)"
            }
        }
    }

    nonisolated private func performSSDPDiscovery() async -> [String] {
        await withCheckedContinuation { continuation in
            let box = ThreadSafeResultBox<String>()
            let params = NWParameters.udp
            let endpoint = NWEndpoint.hostPort(host: "239.255.255.250", port: 1900)
            let conn = NWConnection(to: endpoint, using: params)

            conn.stateUpdateHandler = { state in
                if case .ready = state {
                    let query = [
                        "M-SEARCH * HTTP/1.1",
                        "HOST: 239.255.255.250:1900",
                        "MAN: \"ssdp:discover\"",
                        "MX: 2",
                        "ST: ssdp:all",
                        "",
                        ""
                    ].joined(separator: "\r\n")
                    conn.send(content: query.data(using: .utf8), completion: .contentProcessed { _ in })

                    conn.receiveMessage { data, _, _, _ in
                        if let data = data, let text = String(data: data, encoding: .utf8) {
                            for line in text.components(separatedBy: "\r\n") {
                                if line.lowercased().hasPrefix("location:") {
                                    let loc = line.dropFirst("location:".count).trimmingCharacters(in: .whitespaces)
                                    box.append(loc)
                                }
                            }
                        }
                    }
                } else if case .failed = state {
                    box.finishOnce { items in
                        conn.cancel()
                        continuation.resume(returning: items)
                    }
                }
            }

            conn.start(queue: .global(qos: .userInitiated))
            DispatchQueue.global().asyncAfter(deadline: .now() + 2.2) {
                box.finishOnce { items in
                    conn.cancel()
                    continuation.resume(returning: items)
                }
            }
        }
    }

    private func inspectUPnPDescriptor(urlString: String) async -> DetectedTVDevice? {
        guard let url = URL(string: urlString), let host = url.host else { return nil }
        var req = URLRequest(url: url)
        req.timeoutInterval = 2.5

        do {
            let (data, resp) = try await URLSession.shared.data(for: req)
            guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                  let xml = String(data: data, encoding: .utf8) else {
                return nil
            }
            guard xml.localizedCaseInsensitiveContains("Samsung") else { return nil }

            let model = extractXMLTag("modelName", from: xml) ?? "UE40ES7507U"
            let friendly = extractXMLTag("friendlyName", from: xml) ?? "Samsung TV (\(model))"
            let isES789 = model.uppercased().contains("ES7") || model.uppercased().contains("ES8") || model.uppercased().contains("ES9")
            let isTizen = model.uppercased().contains("TU") || model.uppercased().contains("QN") || model.uppercased().contains("KU") || model.uppercased().contains("MU")
            let port55000 = await probeTCPPort(host: host, port: 55000)

            return DetectedTVDevice(
                friendlyName: friendly,
                modelCode: model,
                platformName: isTizen ? "Samsung Tizen OS" : "Samsung Legacy Orsay",
                releaseYear: isES789 ? 2012 : (isTizen ? 2018 : 2013),
                firmwareBranch: isES789 ? "T-ECPDEUC" : (isTizen ? "TIZEN" : "ORSAY-OTHER"),
                firmwareVersion: extractXMLTag("firmwareVersion", from: xml) ?? "Определяется в меню ТВ (ветка T-ECPDEUC)",
                ipAddress: host,
                legacyRemotePort55000Open: port55000,
                detectionSource: "UPnP XML (\(urlString))"
            )
        } catch {
            return nil
        }
    }

    nonisolated private func probeTCPPort(host: String, port: UInt16) async -> Bool {
        guard let nwPort = NWEndpoint.Port(rawValue: port) else { return false }
        return await withCheckedContinuation { continuation in
            let box = ThreadSafeResultBox<Bool>()
            let conn = NWConnection(host: NWEndpoint.Host(host), port: nwPort, using: .tcp)

            conn.stateUpdateHandler = { st in
                switch st {
                case .ready:
                    box.append(true)
                    box.finishOnce { items in
                        conn.cancel()
                        continuation.resume(returning: items.first ?? false)
                    }
                case .failed, .cancelled:
                    box.finishOnce { items in
                        conn.cancel()
                        continuation.resume(returning: items.first ?? false)
                    }
                default:
                    break
                }
            }
            conn.start(queue: .global(qos: .utility))
            DispatchQueue.global().asyncAfter(deadline: .now() + 1.5) {
                box.finishOnce { items in
                    conn.cancel()
                    continuation.resume(returning: items.first ?? false)
                }
            }
        }
    }

    private func extractXMLTag(_ tag: String, from xml: String) -> String? {
        let pattern = "<\(tag)[^>]*>([^<]+)</\(tag)>"
        guard let regex = try? NSRegularExpression(pattern: pattern, options: .caseInsensitive) else { return nil }
        let range = NSRange(xml.startIndex..<xml.endIndex, in: xml)
        guard let match = regex.firstMatch(in: xml, options: [], range: range),
              let valRange = Range(match.range(at: 1), in: xml) else {
            return nil
        }
        return String(xml[valRange]).trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
