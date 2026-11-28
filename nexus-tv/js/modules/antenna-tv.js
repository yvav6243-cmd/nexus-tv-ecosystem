/* NEXUS TV - Antenna TV Module (DVB-T / DVB-T2 / DVB-C / DVB-S / DVB-S2 via Orsay WINDOW/TVMW) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    /*
     * CRITICAL HARDWARE ACCURACY (PART 5):
     * - Samsung UE40ES7507U ("7U" CIS model) integrates hardware demodulators for:
     *   DVB-T, DVB-T2, DVB-C, DVB-S, and DVB-S2.
     * - Orsay SDK 3.5 exposes live broadcast rendering & channel switching via SAMSUNG-INFOLINK-WINDOW / TVMW
     *   (SetSource(0), SetRect, ChannelUp, ChannelDown, SetChannel, GetCurrentChannel_Name),
     *   while RF frequency transponder scanning (Auto Tuning) is handled exclusively by native Samsung firmware
     *   (Menu -> Channel -> Auto Tuning, reachable via widgetAPI.sendExitEvent()).
     * - NEVER simulate antenna broadcast using an internet/file <video> stream!
     */
    var state = {
        container: null,
        selectedStandard: 'ALL',
        tunerFullscreen: false,
        showAddModal: false,
        syncInProgress: false,
        stepListener: null
    };

    var STANDARDS = [
        { id: 'ALL', label: 'Все стандарты' },
        { id: 'DVB-T2', label: 'DVB-T2 (Цифровой эфир HD)' },
        { id: 'DVB-T', label: 'DVB-T' },
        { id: 'DVB-C', label: 'DVB-C (Кабель)' },
        { id: 'DVB-S2', label: 'DVB-S2 (Спутник HD)' },
        { id: 'DVB-S', label: 'DVB-S' },
        { id: 'FAV', label: 'Избранные' }
    ];

    function getSavedChannels() {
        var list = Nexus.Storage.getState().antennaChannels || [];
        var out = [];
        var i;
        for (i = 0; i < list.length; i++) {
            if (state.selectedStandard === 'FAV') {
                if (!list[i].favorite) {
                    continue;
                }
            } else if (state.selectedStandard !== 'ALL' && list[i].standard !== state.selectedStandard) {
                continue;
            }
            out.push(list[i]);
        }
        return out;
    }

    function activateHardwareTunerViewport() {
        var viewportBox = Nexus.DOM.byId('antenna-tuner-box');
        if (!viewportBox) {
            return;
        }
        if (!Nexus.OrsayBridge.hasHardwareTunerAPI()) {
            return;
        }
        var rect = viewportBox.getBoundingClientRect();
        Nexus.OrsayBridge.openTunerWindow(rect.left, rect.top, rect.width, rect.height);
    }

    /* Synchronizes saved channel list by stepping through active channels already tuned in TVMW */
    function autoSyncFromHardwareTuner() {
        if (!Nexus.OrsayBridge.hasHardwareTunerAPI()) {
            Nexus.Util.toast('Аппаратный тюнер недоступен в браузере ПК. Для RF-поиска необходим телевизор Samsung UE40ES7507U.', 'warn');
            return;
        }
        if (state.syncInProgress) {
            return;
        }
        state.syncInProgress = true;
        Nexus.Util.toast('Опрос настроенных каналов встроенного тюнера Samsung TVMW...', 'info');

        var discovered = Nexus.Storage.getState().antennaChannels;
        var seenMajors = {};
        var i;
        for (i = 0; i < discovered.length; i++) {
            seenMajors[discovered[i].major] = true;
        }

        var steps = 0;
        var maxSteps = 20;

        function pollNext() {
            var info = Nexus.OrsayBridge.tunerGetCurrentInfo();
            if (info && info.major !== null && !isNaN(info.major) && info.major > 0 && !seenMajors[info.major]) {
                seenMajors[info.major] = true;
                discovered.push({
                    id: 'ant_' + info.major + '_' + (info.minor || 0),
                    major: info.major,
                    minor: info.minor || 0,
                    name: info.name || ('Канал DVB №' + info.major),
                    standard: 'DVB-T2',
                    frequencyMhz: '',
                    favorite: false
                });
            }
            steps++;
            if (steps < maxSteps && Nexus.OrsayBridge.tunerStepChannel(1)) {
                setTimeout(pollNext, 180);
            } else {
                state.syncInProgress = false;
                Nexus.Storage.save();
                Nexus.Util.toast('Синхронизация тюнера завершена. Найдено в таблице: ' + discovered.length, 'success');
                if (state.container) {
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                }
            }
        }

        activateHardwareTunerViewport();
        pollNext();
    }

    function tuneChannelEntry(entry) {
        if (!entry) {
            return;
        }
        Nexus.Storage.recordHistory({
            id: entry.id,
            type: 'antenna',
            title: entry.name + ' (' + entry.standard + ')',
            subtitle: 'Эфирный канал № ' + entry.major,
            streamUrl: 'orsay-tuner://' + entry.major,
            channelNumber: entry.major
        });

        if (!Nexus.OrsayBridge.hasHardwareTunerAPI()) {
            Nexus.Util.toast('Команда SetChannel(' + entry.major + ') доступна только на реальном ТВ UE40ES7507U (без фальшивого видео).', 'warn');
            return;
        }
        activateHardwareTunerViewport();
        Nexus.OrsayBridge.tunerSetChannel(entry.major, entry.minor || 0);
        Nexus.Util.toast('Тюнер переключён: № ' + entry.major + ' — ' + entry.name, 'success');
        if (state.container) {
            renderSignalPanel();
        }
    }

    function renderSignalPanel() {
        var sigBox = Nexus.DOM.byId('antenna-signal-info');
        if (!sigBox) {
            return;
        }
        var live = Nexus.OrsayBridge.tunerGetCurrentInfo();
        if (!live.available) {
            sigBox.innerHTML =
                '<div class="diag-banner diag-warn">' +
                    '<strong>Режим проверки вне телевизора:</strong> Плагины <code>SAMSUNG-INFOLINK-WINDOW</code> и <code>TVMW</code> отсутствуют. ' +
                    'Согласно архитектурным правилам NEXUS TV, приём эфира DVB-T2/C/S2 НЕ имитируется обычным видеоплеером. ' +
                    'На реальном <strong>Samsung UE40ES7507U</strong> в этой области выводится аппаратный видеопоток встроенного тюнера.' +
                '</div>';
            return;
        }

        sigBox.innerHTML =
            '<div class="diag-banner diag-ok">' +
                '<strong>Аппаратный тюнер активен (UE40ES7507U):</strong> ' +
                'Канал: <b>' + Nexus.DOM.escape((live.major ? '№' + live.major + ' ' : '') + (live.name || 'Прямой эфир')) + '</b>' +
                (live.program ? ' • Передача: ' + Nexus.DOM.escape(live.program) : '') +
                ' • Демодулятор: DVB-T/T2/C/S2' +
            '</div>';
    }

    function render(container) {
        var channels = getSavedChannels();
        var stdHtml = [];
        var i;

        for (i = 0; i < STANDARDS.length; i++) {
            var cls = STANDARDS[i].id === state.selectedStandard ? ' active-tab' : '';
            stdHtml.push(
                '<button class="tab-pill' + cls + '" data-focusable="true" data-zone="ant-tabs" ' +
                    'data-action="antenna:std" data-param="' + STANDARDS[i].id + '">' +
                    Nexus.DOM.escape(STANDARDS[i].label) +
                '</button>'
            );
        }

        var listHtml = [];
        if (!channels.length) {
            listHtml.push(
                '<div class="empty-box">' +
                    'Список сохранённых каналов эфира пуст.<br/><br/>' +
                    '1. Если каналы уже настроены в памяти телевизора — нажмите <b>«Автоопрос тюнера TVMW»</b>.<br/>' +
                    '2. Для первичного RF-сканирования частот DVB-T2/C/S2 нажмите <b>«Штатная автонастройка Samsung»</b>.<br/>' +
                    '3. Вы также можете внести номер и стандарт канала вручную.' +
                '</div>'
            );
        } else {
            for (i = 0; i < channels.length; i++) {
                var c = channels[i];
                listHtml.push(
                    '<div class="channel-row" data-focusable="true" data-zone="ant-list" data-action="antenna:tune" data-param="' + c.id + '">' +
                        '<span class="ch-row-num">' + c.major + '</span>' +
                        '<span class="ch-row-name">' + Nexus.DOM.escape(c.name) +
                            (c.frequencyMhz ? ' <small>(' + Nexus.DOM.escape(c.frequencyMhz) + ' МГц)</small>' : '') +
                        '</span>' +
                        '<span class="ch-row-tag">' + (c.favorite ? '★ ' : '') + Nexus.DOM.escape(c.standard) + '</span>' +
                    '</div>' +
                    '<div class="inline-row-tools">' +
                        '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="ant-list" data-action="antenna:fav" data-param="' + c.id + '">' +
                            (c.favorite ? 'Убрать ★' : 'В избранное ★') +
                        '</button>' +
                        '<button class="tv-btn tv-btn-sm tv-btn-danger" data-focusable="true" data-zone="ant-list" data-action="antenna:delete" data-param="' + c.id + '">Удалить</button>' +
                    '</div>'
                );
            }
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">Antenna TV — Эфирное, кабельное и спутниковое ТВ</h1>' +
                        '<p class="screen-subtitle">Аппаратная совместимость Samsung UE40ES7507U: DVB-T • DVB-T2 • DVB-C • DVB-S • DVB-S2</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="ant-top" data-action="antenna:auto-sync">Автоопрос тюнера TVMW</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="ant-top" data-action="antenna:manual-open">+ Ручное добавление</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="ant-top" data-action="antenna:native-tv">Штатная автонастройка Samsung</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="ant-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                '<div class="tabs-strip">' + stdHtml.join('') + '</div>' +
                '<div id="antenna-signal-info"></div>' +
                '<div class="split-columns">' +
                    '<div class="col-left scroll-pane">' + listHtml.join('') + '</div>' +
                    '<div class="col-right">' +
                        '<div id="antenna-tuner-box" class="tuner-hardware-window">' +
                            '<div class="tuner-window-caption">' +
                                (Nexus.OrsayBridge.hasHardwareTunerAPI()
                                    ? 'Окно прямого вывода SAMSUNG-INFOLINK-WINDOW (DVB-T2/C/S2)'
                                    : 'Область аппаратного окна тюнера (требуется запуск на ТВ Samsung Orsay)') +
                            '</div>' +
                        '</div>' +
                        '<div class="detail-actions" style="margin-top:12px;">' +
                            '<button class="tv-btn" data-focusable="true" data-zone="ant-ctrl" data-action="antenna:ch-up">CH+ Следующий</button>' +
                            '<button class="tv-btn" data-focusable="true" data-zone="ant-ctrl" data-action="antenna:ch-down">CH- Предыдущий</button>' +
                            '<button class="tv-btn" data-focusable="true" data-zone="ant-ctrl" data-action="antenna:fullscreen">Развернуть окно тюнера</button>' +
                        '</div>' +
                        (state.showAddModal ? renderManualAddForm() : '') +
                    '</div>' +
                '</div>' +
            '</div>';

        renderSignalPanel();
        activateHardwareTunerViewport();
    }

    function renderManualAddForm() {
        return (
            '<div class="panel-box" style="margin-top:14px;">' +
                '<h3>Ручная регистрация канала тюнера</h3>' +
                '<div class="form-row">' +
                    '<label>Номер канала (Major):</label>' +
                    '<input id="ant-in-major" class="tv-input" type="text" value="1" data-focusable="true" data-zone="ant-form" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>Название канала:</label>' +
                    '<input id="ant-in-name" class="tv-input" type="text" placeholder="Например: Qazaqstan HD / Первый мультиплекс" data-focusable="true" data-zone="ant-form" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>Стандарт приёма (DVB-T2 / DVB-T / DVB-C / DVB-S2 / DVB-S):</label>' +
                    '<input id="ant-in-std" class="tv-input" type="text" value="DVB-T2" data-focusable="true" data-zone="ant-form" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>Частота МГц / Транспондер (справочно):</label>' +
                    '<input id="ant-in-freq" class="tv-input" type="text" placeholder="538" data-focusable="true" data-zone="ant-form" />' +
                '</div>' +
                '<div class="detail-actions">' +
                    '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="ant-form" data-action="antenna:manual-save">Сохранить канал</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="ant-form" data-action="antenna:manual-cancel">Отмена</button>' +
                '</div>' +
            '</div>'
        );
    }

    var AntennaTVModule = {
        mount: function (container) {
            state.container = container;
            state.tunerFullscreen = false;
            render(container);

            state.stepListener = function (dir) {
                if (Nexus.Router.getCurrentScreenId() === 'antenna-tv') {
                    Nexus.OrsayBridge.tunerStepChannel(dir);
                    renderSignalPanel();
                }
            };
            Nexus.on('command:channel-step', state.stepListener);
        },

        handleAction: function (action, param) {
            var list = Nexus.Storage.getState().antennaChannels;
            var i;

            if (action === 'antenna:std') {
                state.selectedStandard = param || 'ALL';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:auto-sync') {
                autoSyncFromHardwareTuner();
                return true;
            }
            if (action === 'antenna:native-tv') {
                /* Official Orsay handoff to stock Samsung TV tuner where RF Auto Tuning lives */
                Nexus.OrsayBridge.exitToNativeTV();
                return true;
            }
            if (action === 'antenna:manual-open') {
                state.showAddModal = true;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:manual-cancel') {
                state.showAddModal = false;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:manual-save') {
                var majorVal = parseInt((Nexus.DOM.byId('ant-in-major') || {}).value, 10) || 1;
                var nameVal = ((Nexus.DOM.byId('ant-in-name') || {}).value || '').replace(/^\s+|\s+$/g, '') || ('Канал №' + majorVal);
                var stdVal = (((Nexus.DOM.byId('ant-in-std') || {}).value || 'DVB-T2').toUpperCase());
                var freqVal = ((Nexus.DOM.byId('ant-in-freq') || {}).value || '').replace(/^\s+|\s+$/g, '');

                if (stdVal !== 'DVB-T' && stdVal !== 'DVB-T2' && stdVal !== 'DVB-C' && stdVal !== 'DVB-S' && stdVal !== 'DVB-S2') {
                    stdVal = 'DVB-T2';
                }
                list.push({
                    id: Nexus.Util.uid('ant'),
                    major: majorVal,
                    minor: 0,
                    name: nameVal,
                    standard: stdVal,
                    frequencyMhz: freqVal,
                    favorite: false
                });
                Nexus.Storage.save();
                state.showAddModal = false;
                Nexus.Util.toast('Канал №' + majorVal + ' сохранён в Antenna TV', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:tune') {
                for (i = 0; i < list.length; i++) {
                    if (list[i].id === param) {
                        tuneChannelEntry(list[i]);
                        break;
                    }
                }
                return true;
            }
            if (action === 'antenna:fav') {
                for (i = 0; i < list.length; i++) {
                    if (list[i].id === param) {
                        list[i].favorite = !list[i].favorite;
                        Nexus.Storage.save();
                        break;
                    }
                }
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:delete') {
                for (i = list.length - 1; i >= 0; i--) {
                    if (list[i].id === param) {
                        list.splice(i, 1);
                        Nexus.Storage.save();
                        break;
                    }
                }
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'antenna:ch-up') {
                if (!Nexus.OrsayBridge.tunerStepChannel(1)) {
                    Nexus.Util.toast('Переключение CH+ требует активного тюнера Samsung UE40ES7507U', 'warn');
                }
                renderSignalPanel();
                return true;
            }
            if (action === 'antenna:ch-down') {
                if (!Nexus.OrsayBridge.tunerStepChannel(-1)) {
                    Nexus.Util.toast('Переключение CH- требует активного тюнера Samsung UE40ES7507U', 'warn');
                }
                renderSignalPanel();
                return true;
            }
            if (action === 'antenna:fullscreen') {
                if (!Nexus.OrsayBridge.hasHardwareTunerAPI()) {
                    Nexus.Util.toast('Полноэкранный вывод тюнера доступен на телевизоре Samsung UE40ES7507U', 'warn');
                    return true;
                }
                Nexus.OrsayBridge.openTunerWindow(0, 0, window.innerWidth || 1280, window.innerHeight || 720);
                Nexus.Util.toast('Тюнер развёрнут на весь экран (RETURN для возврата)', 'info');
                return true;
            }
            return false;
        },

        unmount: function () {
            Nexus.OrsayBridge.closeTunerWindow();
            if (state.stepListener) {
                Nexus.off('command:channel-step', state.stepListener);
            }
            state.container = null;
        }
    };

    Nexus.AntennaTVModule = AntennaTVModule;
})(window);
