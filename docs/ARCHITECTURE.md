# АРХИТЕКТУРА ЭКОСИСТЕМЫ NEXUS TV

Проект разделён на независимые подсистемы с чёткими границами ответственности, нулевым дублированием медиапотоков и строгой совместимостью с целевыми платформами (**Samsung Orsay SDK 3.5 / ES5** для телевизора и **Swift 5.9+ / SwiftUI / iOS 16+** для установщика).

---

## 1. Структура репозитория

```text
TV/
├── docs/
│   ├── COMPATIBILITY_REPORT_UE40ES7507U.md   # Технический отчёт по аппаратуре и API UE40ES7507U
│   ├── ARCHITECTURE.md                       # Архитектура всей экосистемы
│   └── USER_AND_INSTALLATION_GUIDE.md        # Руководство по установке, эксплуатации и возврату к штатной ОС
├── nexus-tv/                                 # Основная Smart TV оболочка (Samsung Orsay Widget, Vanilla ES5)
│   ├── config.xml                            # Официальный манифест виджета Samsung Orsay SDK 3.5
│   ├── widget.info                           # Метаданные пакета Orsay
│   ├── index.html                            # Точка входа с объявлениями SEF <object> плагинов
│   ├── assets/
│   │   └── icons/                            # Лёгкие иконки виджета для Smart Hub (106x87, 95x78)
│   ├── css/
│   │   ├── base.css                          # Сброс, сетка 16:9, типографика (без Grid/Flex/CSS-переменных)
│   │   ├── themes.css                        # Dark/Light темы, акценты, масштабы, режимы производительности
│   │   └── components.css                    # Карточки, фокус, плеер, EPG, модальные окна, боковые панели
│   └── js/
│       ├── core/
│       │   ├── namespace.js                  # Инициализация глобального пространства Nexus и ES5-утилит DOM
│       │   ├── orsay-bridge.js               # Адаптер SEF-плагинов Samsung Orsay + честный индикатор среды
│       │   ├── storage.js                    # Двухуровневое хранилище: Orsay FileSystem + localStorage
│       │   ├── performance.js                # Performance Manager (Standard / Low / Ultra Low + очистка ресурсов)
│       │   ├── focus.js                      # Пространственный 2D-менеджер фокуса D-Pad с памятью зон
│       │   ├── remote.js                     # Обработчик ИК-пульта Orsay + переназначение кнопок и детектор конфликтов
│       │   └── router.js                     # Жизненный цикл экранов с гарантированной выгрузкой DOM и потоков
│       ├── data/
│       │   └── catalog.js                    # Проверенные легальные FTA-каналы, радиостанции, Open Cinema и справочник каналов
│       ├── player/
│       │   └── media-player.js               # Универсальный лёгкий плеер (Orsay SEF Player |COMPONENT=HLS + HTML5 fallback)
│       ├── modules/
│       │   ├── home.js                       # Главный экран + Application Launcher + Избранное + Недавние
│       │   ├── youtube.js                    # YouTube TV (Leanback UI, Data API v3 / LAN Bridge, диагностика Orsay)
│       │   ├── live-tv.js                    # Live TV с категориями, проверкой потоков, CH+/CH- и привязкой M3U
│       │   ├── antenna-tv.js                 # Эфирное ТВ DVB-T/T2/C/S/S2 через SAMSUNG-INFOLINK-WINDOW / TVMW
│       │   ├── iptv.js                       # Парсер M3U/M3U8, управление плейлистами, импорт с USB (/dtv/usb) и по URL
│       │   ├── radio.js                      # Интернет-радио с пользовательскими станциями и фоновым аудиорежимом
│       │   ├── epg.js                        # Телепрограмма EPG с расписанием по дням и парсером XMLTV
│       │   ├── vod-browser.js                # Разделы Movies, Series и легковесный ТВ-браузер / быстрые закладки
│       │   ├── settings.js                   # Системные настройки + кастомизация пульта + обновления NEXUS TV
│       │   └── updater.js                    # Менеджер обновлений, проверки целостности и отката конфигурации
│       └── app.js                            # Главный загрузчик и координатор системы NEXUS TV
├── nexus-tv-installer/                       # iOS-приложение NEXUS TV Installer (Swift + SwiftUI)
│   ├── Package.swift                         # Манифест Swift Package для сборки и проверки типов
│   ├── NEXUSTVInstaller.xcodeproj/           # Проект Xcode для сборки на iPhone (iOS 16.0+)
│   │   └── project.pbxproj
│   └── Sources/NEXUSTVInstaller/
│       ├── NEXUSTVInstallerApp.swift         # Точка входа SwiftUI и навигационный контейнер
│       ├── Models/
│       │   └── InstallerModels.swift         # Модели ТВ, профилей совместимости, бэкапов, обновлений и истории
│       ├── Services/
│       │   ├── TVDiscoveryService.swift      # Реальное обнаружение по SSDP/UPnP + проверка портов Samsung Orsay
│       │   ├── CompatibilityChecker.swift    # Матрица совместимости моделей (ES7507U / T-ECPDEUC / ограничения USB/Port 80)
│       │   ├── InstallationManager.swift     # Упаковка, проверка SHA-256, локальный HTTP-сервер :8787 и экспорт на USB
│       │   ├── BackupRestoreManager.swift    # Резервное копирование настроек и безопасный возврат к заводской Samsung OS
│       │   ├── UpdateManager.swift           # Проверка версий, загрузка, сверка хешей и откат при сбое
│       │   └── HistoryStore.swift            # Энергонезависимый журнал операций установки и восстановления
│       └── Views/
│           ├── MainFlowContainerView.swift   # Навигация по 10 экранам установщика
│           ├── WelcomeAndConnectViews.swift  # 1. Welcome, 2. Connect TV, 3. Detecting Device, 4. Compatibility Check
│           ├── InstallationViews.swift       # 5. Installation, 6. Installation Complete
│           └── MaintenanceViews.swift        # 7. System Backup, 8. Restore Original OS, 9. Update System, 10. History
├── tools/
│   ├── build_orsay_package.py                # Сборщик архива NexusTV_Orsay.zip, SHA-256 и widgetlist.xml
│   ├── orsay_sync_server.py                  # Сервер синхронизации Port 80 для Smart Hub + LAN TLS Bridge для ТВ
│   └── dist/                                 # Готовый установочный пакет .zip, widgetlist.xml и манифест обновлений
└── tests/
    └── orsay_verification_suite.js           # Автотесты: ES5/CSS-аудит + эмулятор SEF-плагинов Orsay + интеграционные тесты всех модулей
```

---

## 2. Поток управления и управление ресурсами в NEXUS TV

```mermaid
flowchart TD
    IR["ИК-пульт Samsung UE40ES7507U"] --> RC["RemoteController (TVKeyValue + Custom Map)"]
    RC -->|"Глобальное переназначенное действие"| RT["ScreenRouter"]
    RC -->|"Навигация D-Pad / OK / Back"| FM["FocusManager (2D Spatial Zones)"]
    RC -->|"CH+ / CH- / Play / Pause"| MP["Universal MediaPlayer"]
    RT -->|"Перед открытием нового экрана: teardown() старого DOM и стоп лишних потоков"| MOD["Активный модуль (Home / LiveTV / Antenna / YouTube / IPTV / Radio / EPG / Settings)"]
    MOD --> PM["PerformanceManager (Standard / Low / Ultra Low)"]
    MOD --> ST["Storage (Orsay FileSystem + localStorage)"]
    MP -->|"Потоки HLS/MP4"| SEFP["SAMSUNG-INFOLINK-SEF Player (|COMPONENT=HLS)"]
    MOD -->|"Эфир DVB-T2/C/S2"| SEFW["SAMSUNG-INFOLINK-WINDOW / TVMW"]
```

### Ключевые архитектурные гарантии производительности:
1. **Единственный активный поток (`Single-Pipeline Media Rule`):** перед запуском любого IPTV/Live TV/Radio/VOD потока `MediaPlayer` принудительно закрывает окно эфирного тюнера `AntennaTV` (`Window.SetRect(0,0,0,0)`), а перед открытием `AntennaTV` принудительно вызывает `Player.Stop()`. Одновременное декодирование двух потоков на Echo-P полностью исключено.
2. **Очистка DOM при смене экрана:** `ScreenRouter` хранит в DOM только разметку текущего активного экрана и верхнюю системную панель, удерживая общее число узлов DOM в пределах **80–280 узлов** (вместо тысяч узлов в SPA-приложениях).
3. **Ленивая подгрузка и отключение декора в `Ultra Low Performance Mode`:** в режиме `Ultra Low` сетевые обложки вообще не декодируются в растровые битмапы (заменяются мгновенными типографическими плитками), все переходы `-webkit-transition` отключаются на уровне CSS, фоновые таймеры сводятся к одному минутному обновлению часов.
