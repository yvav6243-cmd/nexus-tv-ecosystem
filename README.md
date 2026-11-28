# NEXUS TV — Complete Smart TV Ecosystem for Samsung UE40ES7507U (Orsay) + iPhone Installer

Полноценная легковесная альтернативная Smart TV-оболочка **NEXUS TV** для телевизора **Samsung UE40ES7507U** (2012 г., платформа **Samsung Legacy Orsay SDK 3.5**, ветка прошивки `T-ECPDEUC`, разрешение Full HD `1920×1080`) и отдельное нативное iOS-приложение **NEXUS TV Installer** на **Swift + SwiftUI**.

---

## Состав проекта

1. **[docs/COMPATIBILITY_REPORT_UE40ES7507U.md](docs/COMPATIBILITY_REPORT_UE40ES7507U.md)** — детальное инженерное исследование аппаратной платформы Echo-P, ограничений ОЗУ/GPU, загрузчика `Authuld`, движка Maple WebKit `534.7`, SEF-плагинов Orsay, встроенного тюнера `DVB-T2/C/S2`, статуса YouTube и аппаратных ограничений iOS USB/TCP Port 80.
2. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — модульная архитектура обеих систем и правила управления памятью и медиапотоками.
3. **[docs/USER_AND_INSTALLATION_GUIDE.md](docs/USER_AND_INSTALLATION_GUIDE.md)** — пошаговая инструкция по установке через учётную запись `develop`, настройке автозапуска Ticker и безопасному возврату к заводской ОС Samsung.
4. **`nexus-tv/`** — основная Smart TV-система (чистый **Vanilla ES5**, нулевые внешние зависимости, совместимый с WebKit `534.7` CSS без Grid/Flex/CSS-переменных, нативная интеграция `SAMSUNG-INFOLINK-SEF`, `PLAYER`, `WINDOW`, `TVMW`, `AUDIO`, `NETWORK`, `FileSystem`).
5. **`nexus-tv-installer/`** — нативное приложение для iPhone (**Swift 5.9+, SwiftUI, Network, CryptoKit, UniformTypeIdentifiers**) со всеми 10 требуемыми экранами установки, обнаружения по SSDP/UPnP, проверки совместимости, резервного копирования, обновлений и восстановления `RESTORE ORIGINAL SAMSUNG OS`.
6. **`tools/`** — сборщик официального пакета `NexusTV_1.0.0_Europe.zip` + `widgetlist.xml` (`build_orsay_package.py`) и двухпортовый сервер синхронизации Smart Hub Port 80 + локальный мост TLS 1.3 (`orsay_sync_server.py`).
7. **`tests/orsay_verification_suite.js`** — автоматизированный комплекс статического аудита ES5/CSS и интеграционного тестирования в эмуляторе аппаратных SEF-плагинов Samsung Orsay.

---

## Быстрая сборка и проверка

```bash
# 1. Сборка пакета виджета Orsay (.zip + widgetlist.xml + manifest.json с SHA-256)
python tools/build_orsay_package.py

# 2. Запуск полного набора тестов совместимости с Samsung Orsay SDK 3.5
node tests/orsay_verification_suite.js

# 3. Запуск локального сервера установки Smart Hub (порт 80) и LAN-моста (порт 8787)
python tools/orsay_sync_server.py --sync-port 80 --bridge-port 8787
```
