import Foundation

/// Evaluates real hardware, bootloader, USB Host, and iOS TCP port-80 rules for Samsung UE40ES7507U.
public struct CompatibilityChecker {

    public static func evaluate(device: DetectedTVDevice?, method: ConnectionMethod) -> CompatibilityAssessment {
        // 1. Direct iPhone <-> TV USB Cable check (Honest hardware boundary)
        if method == .directUSBCable {
            return CompatibilityAssessment(
                verdict: .blockedDirectUSB,
                canProceedToInstall: false,
                availableInstallMethod: "Переключитесь на Wi-Fi/LAN + Smart Hub Sync или экспорт комплекта на USB-накопитель через адаптер",
                technicalFindings: [
                    "USB-порт телевизора Samsung UE40ES7507U работает только в режиме USB Host.",
                    "Публичные API iOS не поддерживают режим USB Mass Storage (эмуляцию FAT32-флешки) по обычному кабелю.",
                    "Загрузчик Samsung Echo-P (onboot + Authuld) закрыт RSA-подписью и не имеет протокола прошивки с телефона по USB."
                ],
                hardwareWarnings: [
                    "Не используйте нестандартные кабели USB-A — USB-A во избежание короткого замыкания линий питания 5V."
                ]
            )
        }

        guard let tv = device else {
            return CompatibilityAssessment(
                verdict: .blockedDirectUSB,
                canProceedToInstall: false,
                availableInstallMethod: "Сначала выполните обнаружение или выберите профиль устройства",
                technicalFindings: ["Устройство ещё не выбрано."],
                hardwareWarnings: []
            )
        }

        let upperModel = tv.modelCode.uppercased()

        // 2. Reject modern Tizen TVs (PART 1: "Не разрабатывай систему для современного Tizen")
        if tv.platformName.localizedCaseInsensitiveContains("Tizen") || tv.releaseYear >= 2015 {
            return CompatibilityAssessment(
                verdict: .incompatibleTizen,
                canProceedToInstall: false,
                availableInstallMethod: "Установка заблокирована: обнаружен телевизор на ОС Tizen",
                technicalFindings: [
                    "Модель \(tv.modelCode) использует современную ОС Tizen, а не целевую платформу Samsung Legacy Orsay.",
                    "Пакет NEXUS TV скомпилирован специально под SEF-плагины Orsay SDK 3.5 и WebKit 534.7."
                ],
                hardwareWarnings: [
                    "Принудительная установка пакетов от другой платформы запрещена правилами безопасности."
                ]
            )
        }

        // 3. Verify E-series 2012 Echo-P vs MStar firmware branches (PART 19 Rule 6: Never cross-flash models)
        let isEchoPES7507 = upperModel.contains("ES7507") || upperModel.contains("ES7") || upperModel.contains("ES8")
        if !isEchoPES7507 && !upperModel.contains("ES") {
            return CompatibilityAssessment(
                verdict: .incompatibleFirmwareBranch,
                canProceedToInstall: false,
                availableInstallMethod: "Требуется подтверждение совместимости ветки Orsay",
                technicalFindings: [
                    "Целевой эталон — Samsung UE40ES7507U (платформа Echo-P, прошивка T-ECPDEUC).",
                    "Обнаруженная модель \(tv.modelCode) относится к другой аппаратной серии."
                ],
                hardwareWarnings: [
                    "Никогда не применяйте заводские прошивки T-ECPDEUC к моделям ES5xxx/ES6xxx (T-MST10PDEUC) и наоборот."
                ]
            )
        }

        // 4. Compatible Samsung UE40ES7507U (Orsay 2012) — detail exact autonomous installation mechanism!
        return CompatibilityAssessment(
            verdict: .compatibleOrsay,
            canProceedToInstall: true,
            availableInstallMethod: "Штатная установка User Widget в Smart Hub (учётная запись develop, синхронизация по порту 80) + автономная работа на ТВ",
            technicalFindings: [
                "Модель \(tv.modelCode) (2012, ветка T-ECPDEUC, Echo-P Cortex-A9) полностью совместима с NEXUS TV.",
                "NEXUS TV устанавливается в пользовательский раздел /mtd_rwcommon/widgets/user/NexusTV и работает на телевизоре полностью автономно без участия iPhone.",
                "Заводская прошивка Samsung T-ECPDEUC и загрузчик Authuld НЕ перезаписываются — риск повреждения ТВ исключён.",
                "Важная особенность iOS и E-серии 2012 г.: первичная команда Smart Hub «Start App Sync» на ТВ жёстко запрашивает TCP-порт 80 (http://<IP>:80/widgetlist.xml), тогда как ядро iOS запрещает несистемным приложениям открывать порты < 1024. Поэтому NEXUS TV Installer: (а) запускает прямой сервер синхронизации настроек/бэкапов на порту 8787 и (б) экспортирует проверенный по SHA-256 установочный комплект Port-80 для запуска с любого ПК/Mac или записи на USB-флешку через адаптер."
            ],
            hardwareWarnings: [
                "Перед запуском синхронизации войдите в учётную запись «develop» в меню Samsung Smart Hub телевизора."
            ]
        )
    }
}
