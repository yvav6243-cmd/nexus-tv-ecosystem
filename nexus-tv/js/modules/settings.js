/* NEXUS TV - System Settings & Remote Control Button Customization UI (PART 10 & PART 11) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var SECTIONS = [
        { id: 'appearance', label: 'Appearance (Внешний вид)' },
        { id: 'remote', label: 'Remote Control (Пульт ДУ)' },
        { id: 'performance', label: 'Performance (Ресурсы)' },
        { id: 'network', label: 'Network & Sync (Сеть)' },
        { id: 'system', label: 'System, Updates & Recovery' }
    ];

    var state = {
        container: null,
        activeTab: 'appearance',
        selectedActionToBind: 'open:youtube',
        captureModalOpen: false,
        pendingConflict: null, /* { keyName, keyLabel, actionId, conflict } */
        confirmResetOpen: false
    };

    function renderAppearanceTab() {
        var s = Nexus.Storage.getSettings();
        return (
            '<div class="settings-card">' +
                '<h3>Тема оформления и визуальная адаптация</h3>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Тема интерфейса:</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.theme === 'dark' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="theme:dark">Dark Mode (Тёмная)</button>' +
                        '<button class="tv-btn' + (s.theme === 'light' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="theme:light">Light Mode (Светлая)</button>' +
                    '</div>' +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Акцентный цвет:</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.accent === 'cyan' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="accent:cyan">Cyan</button>' +
                        '<button class="tv-btn' + (s.accent === 'amber' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="accent:amber">Amber</button>' +
                        '<button class="tv-btn' + (s.accent === 'emerald' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="accent:emerald">Emerald</button>' +
                        '<button class="tv-btn' + (s.accent === 'rose' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="accent:rose">Rose</button>' +
                        '<button class="tv-btn' + (s.accent === 'violet' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="accent:violet">Violet</button>' +
                    '</div>' +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Масштаб интерфейса (Interface Scale):</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.interfaceScale === 'compact' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="interfaceScale:compact">Компактный</button>' +
                        '<button class="tv-btn' + (s.interfaceScale === 'normal' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="interfaceScale:normal">Стандартный (1080p)</button>' +
                        '<button class="tv-btn' + (s.interfaceScale === 'large' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="interfaceScale:large">Крупный (издалека)</button>' +
                    '</div>' +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Размер шрифта (Font Size):</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.fontSize === 'normal' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="fontSize:normal">Обычный</button>' +
                        '<button class="tv-btn' + (s.fontSize === 'large' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="fontSize:large">Увеличенный</button>' +
                        '<button class="tv-btn' + (s.fontSize === 'xlarge' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="fontSize:xlarge">Максимальный</button>' +
                    '</div>' +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Размер карточек (Card Size):</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.cardSize === 'compact' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="cardSize:compact">Компактные</button>' +
                        '<button class="tv-btn' + (s.cardSize === 'normal' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="cardSize:normal">Стандартные</button>' +
                        '<button class="tv-btn' + (s.cardSize === 'large' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="cardSize:large">Большие плитки</button>' +
                    '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function renderRemoteTab() {
        var actions = Nexus.RemoteController.getAvailableActions();
        var assignments = Nexus.RemoteController.getAllAssignments();
        var locked = Nexus.RemoteController.getFirmwareLockedButtons();
        var i;

        var actionButtons = [];
        for (i = 0; i < actions.length; i++) {
            var act = actions[i];
            var isSelected = act.id === state.selectedActionToBind;
            actionButtons.push(
                '<button class="tab-pill' + (isSelected ? ' active-tab' : '') + '" data-focusable="true" data-zone="cfg-rem-act" ' +
                    'data-action="rem:select-action" data-param="' + act.id + '">' +
                    Nexus.DOM.escape(act.label) +
                '</button>'
            );
        }

        var bindRows = [];
        if (!assignments.length) {
            bindRows.push('<div class="empty-box">Нет пользовательских назначений кнопок.</div>');
        } else {
            for (i = 0; i < assignments.length; i++) {
                var b = assignments[i];
                bindRows.push(
                    '<div class="app-manager-row">' +
                        '<div class="app-mgr-info">' +
                            '<strong>' + Nexus.DOM.escape(b.keyLabel) + '</strong> → ' + Nexus.DOM.escape(b.actionLabel) +
                        '</div>' +
                        '<div class="app-mgr-btns">' +
                            '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="cfg-rem-list" data-action="rem:reassign" data-param="' + b.actionId + '">Переназначить</button>' +
                            '<button class="tv-btn tv-btn-sm tv-btn-danger" data-focusable="true" data-zone="cfg-rem-list" data-action="rem:delete" data-param="' + b.keyName + '">Удалить</button>' +
                        '</div>' +
                    '</div>'
                );
            }
        }

        var lockedHtml = [];
        for (i = 0; i < locked.length; i++) {
            lockedHtml.push('<li><b>' + Nexus.DOM.escape(locked[i].button) + ':</b> ' + Nexus.DOM.escape(locked[i].reason) + '</li>');
        }

        var captureOverlay = '';
        if (state.captureModalOpen) {
            captureOverlay =
                '<div class="capture-modal-box" id="remote-capture-modal">' +
                    '<div class="capture-pulse-badge">ОЖИДАНИЕ СИГНАЛА ИК-ПУЛЬТА SAMSUNG ORSAY</div>' +
                    '<h3>Press any button on your remote / Нажмите нужную физическую кнопку на пульте</h3>' +
                    '<p>Действие: <strong>' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(state.selectedActionToBind)) + '</strong></p>' +
                    '<p class="muted-text">Поддерживаются цветные кнопки (Red/Green/Yellow/Blue), CH+/CH-, GUIDE, INFO, TOOLS, PRE-CH, Play/Pause/Stop и цифры 0–9.</p>' +
                    '<button class="tv-btn tv-btn-danger" data-default-focus="true" data-focusable="true" data-zone="cfg-capture" data-action="rem:cancel-capture">Отменить назначение (Cancel Assignment)</button>' +
                '</div>';
        }

        var conflictBox = '';
        if (state.pendingConflict) {
            var pc = state.pendingConflict;
            conflictBox =
                '<div class="diag-banner diag-warn">' +
                    '<h4>Обнаружен конфликт назначения (Conflict Detection)</h4>' +
                    '<p>Кнопка <b>' + Nexus.DOM.escape(pc.keyLabel) + '</b> уже назначена на действие «<b>' +
                    Nexus.DOM.escape(pc.conflict.existingActionLabel) + '</b>».</p>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn tv-btn-primary" data-default-focus="true" data-focusable="true" data-zone="cfg-conflict" data-action="rem:confirm-overwrite">Заменить назначение</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-conflict" data-action="rem:discard-conflict">Отмена</button>' +
                    '</div>' +
                '</div>';
        }

        return (
            '<div class="settings-card">' +
                '<h3>Customize Buttons — Настройка физических кнопок пульта</h3>' +
                captureOverlay +
                conflictBox +
                '<div class="setting-group">' +
                    '<div class="setting-label">1. Выберите действие для назначения:</div>' +
                    '<div class="tabs-strip">' + actionButtons.join('') + '</div>' +
                '</div>' +
                '<div class="detail-actions" style="margin-bottom:16px;">' +
                    '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="cfg-rem-top" data-action="rem:start-assign">' +
                        'Assign Button → Назначить кнопку для «' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(state.selectedActionToBind)) + '»' +
                    '</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="cfg-rem-top" data-action="rem:reset-defaults">Reset Defaults (Сбросить по умолчанию)</button>' +
                '</div>' +
                '<h4 class="pane-heading">View All Assignments — Текущие назначения (' + assignments.length + ')</h4>' +
                bindRows.join('') +
                '<div class="panel-box" style="margin-top:16px;">' +
                    '<h4>Системные кнопки, заблокированные прошивкой Samsung T-ECPDEUC (не перехватываются приложением):</h4>' +
                    '<ul class="spec-list">' + lockedHtml.join('') + '</ul>' +
                '</div>' +
            '</div>'
        );
    }

    function renderPerformanceTab() {
        var s = Nexus.Storage.getSettings();
        var m = Nexus.PerformanceManager.getMetrics();
        return (
            '<div class="settings-card">' +
                '<h3>Производительность и управление ресурсами (Samsung Echo-P)</h3>' +
                '<div class="diag-banner diag-ok">' +
                    'Активный профиль: <b>' + Nexus.DOM.escape(m.mode) + '</b> • Узлов DOM: <b>' + m.domNodes + '</b> • ' +
                    'Изображений в DOM: <b>' + m.activeImages + '</b> • Кэш записей: <b>' + m.cachedEntries + '</b> • ' +
                    'Медиапоток: <b>' + Nexus.DOM.escape(m.activeStream) + '</b>' +
                    (m.heapMB ? (' • JS Heap: <b>' + m.heapMB + ' MB</b>') : '') +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Режим производительности:</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.performanceMode === 'standard' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="performanceMode:standard">1. Standard Mode</button>' +
                        '<button class="tv-btn' + (s.performanceMode === 'low' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="performanceMode:low">2. Low Performance Mode</button>' +
                        '<button class="tv-btn' + (s.performanceMode === 'ultra' ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:set" data-param="performanceMode:ultra">3. Ultra Low Performance Mode</button>' +
                    '</div>' +
                '</div>' +
                '<div class="setting-group">' +
                    '<div class="setting-label">Дополнительные оптимизации:</div>' +
                    '<div class="setting-options">' +
                        '<button class="tv-btn' + (s.disableAnimations ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:toggle" data-param="disableAnimations">' +
                            (s.disableAnimations ? '✓ Анимации отключены' : 'Отключить анимации') +
                        '</button>' +
                        '<button class="tv-btn' + (s.simplifiedInterface ? ' tv-btn-primary' : '') + '" data-focusable="true" data-zone="cfg-main" data-action="cfg:toggle" data-param="simplifiedInterface">' +
                            (s.simplifiedInterface ? '✓ Упрощённый интерфейс включён' : 'Включить упрощённый интерфейс') +
                        '</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-main" data-action="cfg:purge-cache">Очистить оперативный кэш и ресурсы</button>' +
                    '</div>' +
                '</div>' +
            '</div>'
        );
    }

    function renderNetworkTab() {
        var net = Nexus.OrsayBridge.getNetworkStatus();
        var s = Nexus.Storage.getSettings();
        return (
            '<div class="settings-card">' +
                '<h3>Сеть и связь с приложением NEXUS TV Installer (iPhone)</h3>' +
                '<ul class="spec-list">' +
                    '<li><b>Статус подключения:</b> ' + (net.online ? 'Подключено к сети' : 'Нет подключения') + '</li>' +
                    '<li><b>Тип интерфейса:</b> ' + Nexus.DOM.escape(net.type) + '</li>' +
                    '<li><b>Локальный IP телевизора:</b> ' + Nexus.DOM.escape(net.ip) + '</li>' +
                '</ul>' +
                '<div class="form-row" style="margin-top:14px;">' +
                    '<label>Адрес сервера NEXUS TV Installer / LAN Bridge (например http://192.168.1.25:8787):</label>' +
                    '<input id="cfg-bridge-input" class="tv-input" type="text" value="' + Nexus.DOM.escape(s.lanBridgeUrl || '') + '" placeholder="http://192.168.1.25:8787" data-focusable="true" data-zone="cfg-main" />' +
                '</div>' +
                '<div class="detail-actions">' +
                    '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="cfg-main" data-action="cfg:save-bridge">Сохранить адрес</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="cfg-main" data-action="cfg:recheck-net">Проверить сеть</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="cfg-main" data-action="cfg:push-backup">Отправить резервную копию на iPhone</button>' +
                '</div>' +
            '</div>'
        );
    }

    function renderSystemTab() {
        var diag = Nexus.OrsayBridge.getSystemDiagnostics();
        var stor = Nexus.Storage.getStorageDiagnostics();
        var upd = Nexus.UpdateManager.getStatus();

        return (
            '<div class="settings-card">' +
                '<h3>Информация о системе, обновления и возврат к заводской Samsung OS</h3>' +
                '<ul class="spec-list">' +
                    '<li><b>Версия NEXUS TV:</b> ' + Nexus.VERSION + ' (сборка ' + Nexus.BUILD_DATE + ')</li>' +
                    '<li><b>Целевая модель:</b> ' + Nexus.DOM.escape(diag.modelCode) + ' (Samsung Orsay 2012)</li>' +
                    '<li><b>Ветка прошивки:</b> ' + Nexus.DOM.escape(diag.firmware) + '</li>' +
                    '<li><b>Среда запуска:</b> ' + Nexus.DOM.escape(diag.environment) + ' • WebKit ' + Nexus.DOM.escape(diag.webkitVersion) + '</li>' +
                    '<li><b>Разрешение UI / Видеоплоскость SEF:</b> ' + diag.viewport + ' / ' + diag.orsayVideoPlane + '</li>' +
                    '<li><b>Хранилище настроек:</b> ' + Nexus.DOM.escape(stor.backend) + ' (' + stor.usedKB + ' КБ занято)</li>' +
                    '<li><b>Точка отката конфигурации:</b> ' + (stor.hasSnapshot ? 'Доступна' : 'Ещё не создана') + '</li>' +
                '</ul>' +
                '<div class="panel-box" style="margin-top:14px;">' +
                    '<h4>Обновления системы NEXUS TV</h4>' +
                    '<p class="muted-text">' + Nexus.DOM.escape(upd.lastMessage) + '</p>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="cfg-sys" data-action="sys:check-update">Проверить новую версию</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-sys" data-action="sys:prepare-update">Создать точку отката и подготовить обновление</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-sys" data-action="sys:rollback">Откатить настройки к предыдущей копии</button>' +
                    '</div>' +
                '</div>' +
                '<div class="panel-box" style="margin-top:14px;">' +
                    '<h4>Возврат к заводской системе Samsung (Original Samsung OS)</h4>' +
                    '<p class="muted-text">NEXUS TV работает в пользовательском контейнере Smart Hub и НЕ модифицирует заводскую прошивку T-ECPDEUC. Вы можете мгновенно выйти в штатный интерфейс телевизора или удалить виджет в меню Smart Hub.</p>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-sys" data-action="sys:return-native-tv">Вернуться в штатный ТВ-режим Samsung</button>' +
                        '<button class="tv-btn tv-btn-danger" data-focusable="true" data-zone="cfg-sys" data-action="sys:ask-reset">Сбросить все настройки NEXUS TV</button>' +
                    '</div>' +
                    (state.confirmResetOpen
                        ? '<div class="diag-banner diag-warn" style="margin-top:10px;">' +
                              '<p>Подтвердите полный сброс всех настроек, назначений кнопок и локальных списков NEXUS TV:</p>' +
                              '<button class="tv-btn tv-btn-danger" data-focusable="true" data-zone="cfg-sys" data-action="sys:confirm-reset">Да, сбросить к заводским настройкам NEXUS TV</button> ' +
                              '<button class="tv-btn" data-focusable="true" data-zone="cfg-sys" data-action="sys:cancel-reset">Отмена</button>' +
                          '</div>'
                        : '') +
                '</div>' +
            '</div>'
        );
    }

    function render(container) {
        var navHtml = [];
        var i;
        for (i = 0; i < SECTIONS.length; i++) {
            var active = SECTIONS[i].id === state.activeTab ? ' active-tab' : '';
            navHtml.push(
                '<button class="tab-pill' + active + '" data-focusable="true" data-zone="cfg-tabs" ' +
                    'data-action="cfg:tab" data-param="' + SECTIONS[i].id + '">' +
                    Nexus.DOM.escape(SECTIONS[i].label) +
                '</button>'
            );
        }

        var bodyHtml = '';
        if (state.activeTab === 'appearance') {
            bodyHtml = renderAppearanceTab();
        } else if (state.activeTab === 'remote') {
            bodyHtml = renderRemoteTab();
        } else if (state.activeTab === 'performance') {
            bodyHtml = renderPerformanceTab();
        } else if (state.activeTab === 'network') {
            bodyHtml = renderNetworkTab();
        } else {
            bodyHtml = renderSystemTab();
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">Settings — Системные настройки NEXUS TV</h1>' +
                        '<p class="screen-subtitle">Персонализация экрана, назначение кнопок пульта, сеть, производительность и восстановление</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<button class="tv-btn" data-focusable="true" data-zone="cfg-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                '<div class="tabs-strip">' + navHtml.join('') + '</div>' +
                '<div class="scroll-pane full-pane">' + bodyHtml + '</div>' +
            '</div>';
    }

    function beginRemoteCapture(actionId) {
        state.selectedActionToBind = actionId;
        state.pendingConflict = null;
        state.captureModalOpen = true;
        render(state.container);
        var modal = Nexus.DOM.byId('remote-capture-modal');
        if (modal) {
            Nexus.FocusManager.setTrapRoot(modal);
            Nexus.FocusManager.focusFirst(modal);
        }

        Nexus.RemoteController.startButtonCapture(actionId, {
            onResult: function (res) {
                state.captureModalOpen = false;
                Nexus.FocusManager.setTrapRoot(null);
                if (!res.ok) {
                    Nexus.Util.toast(res.message, 'warn');
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                    return;
                }
                if (res.conflict) {
                    state.pendingConflict = res;
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                    return;
                }
                Nexus.RemoteController.assignButton(res.keyName, res.actionId, true);
                Nexus.Util.toast('Назначено: ' + res.keyLabel + ' → ' + Nexus.RemoteController.getActionLabel(res.actionId), 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
            },
            onCancel: function (msg) {
                state.captureModalOpen = false;
                Nexus.FocusManager.setTrapRoot(null);
                Nexus.Util.toast(msg, 'info');
                if (state.container) {
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                }
            }
        });
    }

    var SettingsModule = {
        mount: function (container, params) {
            state.container = container;
            if (params && params.tab) {
                state.activeTab = params.tab;
            }
            render(container);
        },

        handleAction: function (action, param) {
            if (action === 'cfg:tab') {
                state.activeTab = param || 'appearance';
                state.pendingConflict = null;
                state.confirmResetOpen = false;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'cfg:set') {
                var parts = String(param || '').split(':');
                if (parts.length === 2) {
                    var patch = {};
                    patch[parts[0]] = parts[1];
                    Nexus.Storage.updateSettings(patch);
                    render(state.container);
                    var btn = Nexus.DOM.qs('[data-action="cfg:set"][data-param="' + param + '"]', state.container);
                    if (btn) {
                        Nexus.FocusManager.setFocus(btn);
                    }
                }
                return true;
            }
            if (action === 'cfg:toggle') {
                var curSettings = Nexus.Storage.getSettings();
                var togglePatch = {};
                togglePatch[param] = !curSettings[param];
                Nexus.Storage.updateSettings(togglePatch);
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'cfg:purge-cache') {
                Nexus.PerformanceManager.clearRuntimeCaches();
                Nexus.Util.toast('Кэш и неиспользуемые ресурсы освобождены', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'cfg:save-bridge') {
                var inp = Nexus.DOM.byId('cfg-bridge-input');
                Nexus.Storage.updateSettings({ lanBridgeUrl: inp ? inp.value.replace(/^\s+|\s+$/g, '') : '' });
                Nexus.Util.toast('Адрес сервера синхронизации сохранён', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'cfg:recheck-net') {
                Nexus.OrsayBridge.checkNetwork(function (info) {
                    Nexus.Util.toast('Сеть проверена: ' + (info.online ? 'Онлайн' : 'Офлайн'), info.online ? 'success' : 'warn');
                    if (state.container) {
                        render(state.container);
                        Nexus.FocusManager.focusFirst(state.container);
                    }
                });
                return true;
            }
            if (action === 'cfg:push-backup') {
                Nexus.UpdateManager.pushBackupToInstaller(function (res) {
                    Nexus.Util.toast(res.message, res.ok ? 'success' : 'warn');
                });
                return true;
            }
            if (action === 'rem:select-action') {
                state.selectedActionToBind = param;
                render(state.container);
                var actBtn = Nexus.DOM.qs('[data-action="rem:select-action"][data-param="' + param + '"]', state.container);
                if (actBtn) {
                    Nexus.FocusManager.setFocus(actBtn);
                }
                return true;
            }
            if (action === 'rem:start-assign') {
                beginRemoteCapture(state.selectedActionToBind);
                return true;
            }
            if (action === 'rem:reassign') {
                beginRemoteCapture(param);
                return true;
            }
            if (action === 'rem:cancel-capture') {
                Nexus.RemoteController.cancelCapture('Назначение отменено пользователем.');
                return true;
            }
            if (action === 'rem:confirm-overwrite') {
                if (state.pendingConflict) {
                    Nexus.RemoteController.assignButton(state.pendingConflict.keyName, state.pendingConflict.actionId, true);
                    Nexus.Util.toast('Назначение перезаписано: ' + state.pendingConflict.keyLabel, 'success');
                    state.pendingConflict = null;
                }
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'rem:discard-conflict') {
                state.pendingConflict = null;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'rem:delete') {
                Nexus.RemoteController.deleteAssignment(param);
                Nexus.Util.toast('Назначение кнопки удалено', 'info');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'rem:reset-defaults') {
                Nexus.RemoteController.resetDefaults();
                Nexus.Util.toast('Восстановлены стандартные назначения пульта', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'sys:check-update') {
                Nexus.UpdateManager.checkForUpdates(null, function () {
                    if (state.container) {
                        render(state.container);
                        Nexus.FocusManager.focusFirst(state.container);
                    }
                });
                return true;
            }
            if (action === 'sys:prepare-update') {
                Nexus.UpdateManager.prepareAndVerifyUpdate(function (res) {
                    Nexus.Util.toast(res.state.lastMessage, res.ok ? 'success' : 'error');
                    if (state.container) {
                        render(state.container);
                        Nexus.FocusManager.focusFirst(state.container);
                    }
                });
                return true;
            }
            if (action === 'sys:rollback') {
                var rb = Nexus.Storage.rollbackToSnapshot();
                Nexus.Util.toast(rb.ok ? 'Выполнен возврат к точке отката настроек' : rb.reason, rb.ok ? 'success' : 'warn');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'sys:return-native-tv') {
                Nexus.OrsayBridge.exitToNativeTV();
                return true;
            }
            if (action === 'sys:ask-reset') {
                state.confirmResetOpen = true;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'sys:cancel-reset') {
                state.confirmResetOpen = false;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'sys:confirm-reset') {
                state.confirmResetOpen = false;
                Nexus.Storage.resetDefaults();
                Nexus.Util.toast('Все настройки NEXUS TV сброшены', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            return false;
        },

        unmount: function () {
            Nexus.RemoteController.cancelCapture();
            Nexus.FocusManager.setTrapRoot(null);
            state.captureModalOpen = false;
            state.container = null;
        }
    };

    Nexus.SettingsModule = SettingsModule;
})(window);
