/* NEXUS TV - Samsung Orsay Remote Controller & Custom Button Mapping Engine */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    /* Authentic Samsung Orsay SDK 3.5 Common.API.TVKeyValue scan codes */
    var ORSAY_FALLBACK_CODES = {
        29460: 'UP',
        29461: 'DOWN',
        4: 'LEFT',
        5: 'RIGHT',
        29443: 'ENTER',
        88: 'RETURN',
        45: 'EXIT',
        108: 'RED',
        20: 'GREEN',
        21: 'YELLOW',
        22: 'BLUE',
        68: 'CH_UP',
        65: 'CH_DOWN',
        259: 'PRECH',
        7: 'VOL_UP',
        11: 'VOL_DOWN',
        27: 'MUTE',
        71: 'PLAY',
        74: 'PAUSE',
        70: 'STOP',
        72: 'FF',
        69: 'RW',
        75: 'TOOLS',
        31: 'INFO',
        651: 'GUIDE',
        17: 'NUM_0',
        101: 'NUM_1',
        98: 'NUM_2',
        6: 'NUM_3',
        8: 'NUM_4',
        9: 'NUM_5',
        10: 'NUM_6',
        12: 'NUM_7',
        13: 'NUM_8',
        14: 'NUM_9'
    };

    /* Standard PC / Emulator keyboard codes for SDK & Browser testing */
    var DESKTOP_KEY_CODES = {
        38: 'UP',
        40: 'DOWN',
        37: 'LEFT',
        39: 'RIGHT',
        13: 'ENTER',
        8: 'RETURN',
        27: 'RETURN',
        112: 'RED',     /* F1 */
        113: 'GREEN',   /* F2 */
        114: 'YELLOW',  /* F3 */
        115: 'BLUE',    /* F4 */
        33: 'CH_UP',    /* PageUp */
        34: 'CH_DOWN',  /* PageDown */
        71: 'GUIDE',    /* G (outside input) */
        73: 'INFO',     /* I */
        84: 'TOOLS',    /* T */
        80: 'PLAY',     /* P */
        48: 'NUM_0',
        49: 'NUM_1',
        50: 'NUM_2',
        51: 'NUM_3',
        52: 'NUM_4',
        53: 'NUM_5',
        54: 'NUM_6',
        55: 'NUM_7',
        56: 'NUM_8',
        57: 'NUM_9'
    };

    /* Core navigation keys protected from accidental remapping so user cannot brick D-Pad control */
    var PROTECTED_KEYS = {
        'UP': true,
        'DOWN': true,
        'LEFT': true,
        'RIGHT': true,
        'ENTER': true
    };

    /* Firmware-locked physical buttons on UE40ES7507U (intercepted by exeDSP, honest disclosure) */
    var FIRMWARE_LOCKED_BUTTONS = [
        { button: 'POWER', reason: 'Аппаратное управление питанием контроллером Micom' },
        { button: 'SOURCE', reason: 'Системное меню видеовходов HDMI/AV процесса exeDSP' },
        { button: 'MENU', reason: 'Системное меню настроек изображения/тюнера T-ECPDEUC' },
        { button: 'SMART HUB', reason: 'Зарезервировано прошивкой для вызова/закрытия Smart Hub' },
        { button: '3D / E-MANUAL', reason: 'Системные функции панели Samsung ES7507U' }
    ];

    var AVAILABLE_ACTIONS = [
        { id: 'open:home', label: 'Открыть Главный экран NEXUS TV' },
        { id: 'open:youtube', label: 'Открыть YouTube' },
        { id: 'open:live-tv', label: 'Открыть Live TV (Каналы)' },
        { id: 'open:antenna-tv', label: 'Открыть Antenna TV (Эфир DVB-T2)' },
        { id: 'open:iptv', label: 'Открыть IPTV Плейлисты' },
        { id: 'open:radio', label: 'Открыть Радио' },
        { id: 'open:epg', label: 'Открыть Телепрограмму (EPG)' },
        { id: 'open:favorites', label: 'Открыть Избранное' },
        { id: 'open:history', label: 'Открыть Недавно просмотренные' },
        { id: 'open:settings', label: 'Открыть Настройки' },
        { id: 'nav:back', label: 'Предыдущий экран (Back)' },
        { id: 'player:next-channel', label: 'Следующий канал (CH+)' },
        { id: 'player:prev-channel', label: 'Предыдущий канал (CH-)' },
        { id: 'player:last-channel', label: 'Быстрый возврат к последнему каналу' },
        { id: 'player:toggle-play', label: 'Пауза / Воспроизведение' },
        { id: 'perf:cycle-mode', label: 'Переключить режим производительности' }
    ];

    var KEY_LABELS = {
        'RED': 'Красная кнопка (A)',
        'GREEN': 'Зелёная кнопка (B)',
        'YELLOW': 'Жёлтая кнопка (C)',
        'BLUE': 'Синяя кнопка (D)',
        'RETURN': 'Return / Back',
        'EXIT': 'Exit',
        'CH_UP': 'CH+ (Канал вверх)',
        'CH_DOWN': 'CH- (Канал вниз)',
        'PRECH': 'PRE-CH (Пред. канал)',
        'GUIDE': 'GUIDE (Гид)',
        'INFO': 'INFO (Инфо)',
        'TOOLS': 'TOOLS (Сервис)',
        'PLAY': 'PLAY (Воспр.)',
        'PAUSE': 'PAUSE (Пауза)',
        'STOP': 'STOP (Стоп)',
        'FF': 'FF (Перемотка вперёд)',
        'RW': 'RW (Перемотка назад)',
        'NUM_0': 'Кнопка 0',
        'NUM_1': 'Кнопка 1',
        'NUM_2': 'Кнопка 2',
        'NUM_3': 'Кнопка 3',
        'NUM_4': 'Кнопка 4',
        'NUM_5': 'Кнопка 5',
        'NUM_6': 'Кнопка 6',
        'NUM_7': 'Кнопка 7',
        'NUM_8': 'Кнопка 8',
        'NUM_9': 'Кнопка 9'
    };

    var DEFAULT_BINDINGS = {
        'RED': 'open:youtube',
        'GREEN': 'open:live-tv',
        'YELLOW': 'open:favorites',
        'BLUE': 'open:settings',
        'GUIDE': 'open:epg',
        'CH_UP': 'player:next-channel',
        'CH_DOWN': 'player:prev-channel',
        'PRECH': 'player:last-channel',
        'RETURN': 'nav:back'
    };

    var captureSession = null; /* { actionId, onCaptured, onCancel, timer } */

    function buildRuntimeCodeMap() {
        var map = Nexus.Util.clone(ORSAY_FALLBACK_CODES);
        var tvKey = Nexus.OrsayBridge ? Nexus.OrsayBridge.getTVKey() : null;
        if (!tvKey) {
            return map;
        }
        var pairs = [
            ['KEY_UP', 'UP'], ['KEY_DOWN', 'DOWN'], ['KEY_LEFT', 'LEFT'], ['KEY_RIGHT', 'RIGHT'],
            ['KEY_ENTER', 'ENTER'], ['KEY_RETURN', 'RETURN'], ['KEY_EXIT', 'EXIT'],
            ['KEY_RED', 'RED'], ['KEY_GREEN', 'GREEN'], ['KEY_YELLOW', 'YELLOW'], ['KEY_BLUE', 'BLUE'],
            ['KEY_CH_UP', 'CH_UP'], ['KEY_CH_DOWN', 'CH_DOWN'], ['KEY_PRECH', 'PRECH'],
            ['KEY_VOL_UP', 'VOL_UP'], ['KEY_VOL_DOWN', 'VOL_DOWN'], ['KEY_MUTE', 'MUTE'],
            ['KEY_PLAY', 'PLAY'], ['KEY_PAUSE', 'PAUSE'], ['KEY_STOP', 'STOP'],
            ['KEY_FF', 'FF'], ['KEY_RW', 'RW'], ['KEY_TOOLS', 'TOOLS'],
            ['KEY_INFO', 'INFO'], ['KEY_GUIDE', 'GUIDE'],
            ['KEY_0', 'NUM_0'], ['KEY_1', 'NUM_1'], ['KEY_2', 'NUM_2'], ['KEY_3', 'NUM_3'], ['KEY_4', 'NUM_4'],
            ['KEY_5', 'NUM_5'], ['KEY_6', 'NUM_6'], ['KEY_7', 'NUM_7'], ['KEY_8', 'NUM_8'], ['KEY_9', 'NUM_9']
        ];
        var i;
        for (i = 0; i < pairs.length; i++) {
            if (typeof tvKey[pairs[i][0]] === 'number') {
                map[tvKey[pairs[i][0]]] = pairs[i][1];
            }
        }
        return map;
    }

    var runtimeMap = null;

    var RemoteController = {
        init: function () {
            runtimeMap = buildRuntimeCodeMap();
            document.addEventListener('keydown', function (e) {
                RemoteController.handleDomKeyEvent(e);
            }, false);
        },

        translateKeyCode: function (keyCode, isInputFocused) {
            if (!runtimeMap) {
                runtimeMap = buildRuntimeCodeMap();
            }
            if (runtimeMap[keyCode]) {
                /* Avoid hijacking letter/digit keys on desktop when typing inside an <input> */
                if (isInputFocused && keyCode >= 48 && keyCode <= 90) {
                    return null;
                }
                return runtimeMap[keyCode];
            }
            if (isInputFocused && ((keyCode >= 48 && keyCode <= 90) || keyCode === 8)) {
                return null;
            }
            return DESKTOP_KEY_CODES[keyCode] || null;
        },

        handleDomKeyEvent: function (event) {
            var code = event.keyCode || event.which;
            var activeTag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
            var inTextInput = (activeTag === 'INPUT' || activeTag === 'TEXTAREA');

            /* Allow Escape to exit input focus cleanly */
            if (inTextInput && code === 27) {
                document.activeElement.blur();
                event.preventDefault();
                return;
            }

            var keyName = this.translateKeyCode(code, inTextInput);
            if (!keyName) {
                return;
            }

            if (keyName === 'RETURN' || keyName === 'EXIT') {
                Nexus.OrsayBridge.blockDefaultReturn(event);
            } else if (!inTextInput) {
                if (typeof event.preventDefault === 'function') {
                    event.preventDefault();
                }
            }

            this.dispatchSymbolicKey(keyName, code);
        },

        /* Used by both physical Samsung IR remote and virtual remote testing strip */
        dispatchSymbolicKey: function (keyName, rawScanCode) {
            Nexus.emit('remote:raw', { key: keyName, code: rawScanCode || 0 });

            /* 1. Interactive Button Capture Mode ("Press any button on your remote") */
            if (captureSession) {
                this.finishCapture(keyName);
                return;
            }

            /* 2. Allow active modal/player overlay a chance to handle contextual keys first */
            var interceptPayload = { key: keyName, handled: false };
            Nexus.emit('remote:before', interceptPayload);
            if (interceptPayload.handled) {
                return;
            }

            /* 3. Core D-Pad spatial navigation */
            if (keyName === 'UP' || keyName === 'DOWN' || keyName === 'LEFT' || keyName === 'RIGHT') {
                Nexus.FocusManager.move(keyName.toLowerCase());
                return;
            }
            if (keyName === 'ENTER') {
                Nexus.FocusManager.activateCurrent();
                return;
            }

            /* 4. System Volume keys */
            if (keyName === 'VOL_UP') {
                var vUp = Nexus.OrsayBridge.volumeStep(1);
                Nexus.Util.toast('Громкость: ' + vUp + '%', 'info');
                return;
            }
            if (keyName === 'VOL_DOWN') {
                var vDown = Nexus.OrsayBridge.volumeStep(-1);
                Nexus.Util.toast('Громкость: ' + vDown + '%', 'info');
                return;
            }
            if (keyName === 'MUTE') {
                var muted = Nexus.OrsayBridge.toggleMute();
                Nexus.Util.toast(muted ? 'Звук выключен (Mute)' : 'Звук включён', 'info');
                return;
            }

            /* 5. User-Customized Remote Button Assignments */
            var bindings = Nexus.Storage.getState().remoteBindings || {};
            var assignedAction = bindings[keyName];
            if (assignedAction) {
                this.executeAction(assignedAction, keyName);
                return;
            }

            /* 6. Unbound standard media / numeric keys delegated to current module */
            Nexus.emit('remote:key', { key: keyName });
        },

        executeAction: function (actionId, sourceKey) {
            if (!actionId) {
                return false;
            }
            if (actionId.indexOf('open:') === 0) {
                var targetScreen = actionId.substring(5);
                Nexus.Router.navigate(targetScreen);
                return true;
            }
            if (actionId === 'nav:back') {
                Nexus.Router.back();
                return true;
            }
            if (actionId === 'player:next-channel') {
                Nexus.emit('command:channel-step', 1);
                return true;
            }
            if (actionId === 'player:prev-channel') {
                Nexus.emit('command:channel-step', -1);
                return true;
            }
            if (actionId === 'player:last-channel') {
                var last = Nexus.Storage.getState().lastChannel;
                if (last) {
                    Nexus.emit('command:play-last-channel', last);
                } else {
                    Nexus.Util.toast('Нет сохранённого последнего канала', 'info');
                }
                return true;
            }
            if (actionId === 'player:toggle-play') {
                if (Nexus.MediaPlayer && Nexus.MediaPlayer.isActive()) {
                    Nexus.MediaPlayer.togglePause();
                }
                return true;
            }
            if (actionId === 'perf:cycle-mode') {
                var cur = Nexus.Storage.getSettings().performanceMode;
                var next = cur === 'standard' ? 'low' : (cur === 'low' ? 'ultra' : 'standard');
                Nexus.Storage.updateSettings({ performanceMode: next });
                Nexus.Util.toast('Режим производительности: ' + next.toUpperCase(), 'success');
                return true;
            }
            Nexus.log('INFO', 'Unhandled remote action [' + actionId + '] from ' + sourceKey);
            return false;
        },

        /* Remote Customization API (PART 10) */
        startButtonCapture: function (actionId, callbacks) {
            this.cancelCapture();
            captureSession = {
                actionId: actionId,
                onResult: callbacks && callbacks.onResult,
                onCancel: callbacks && callbacks.onCancel,
                timer: setTimeout(function () {
                    RemoteController.cancelCapture('Время ожидания нажатия кнопки истекло.');
                }, 12000)
            };
        },

        cancelCapture: function (reason) {
            if (!captureSession) {
                return;
            }
            var cb = captureSession.onCancel;
            if (captureSession.timer) {
                clearTimeout(captureSession.timer);
            }
            captureSession = null;
            if (typeof cb === 'function') {
                cb(reason || 'Назначение отменено.');
            }
        },

        finishCapture: function (keyName) {
            if (!captureSession) {
                return;
            }
            var session = captureSession;
            if (session.timer) {
                clearTimeout(session.timer);
            }
            captureSession = null;

            if (PROTECTED_KEYS[keyName]) {
                if (typeof session.onResult === 'function') {
                    session.onResult({
                        ok: false,
                        protectedKey: true,
                        keyName: keyName,
                        message: 'Кнопка ' + keyName + ' зарезервирована для базовой навигации по меню.'
                    });
                }
                return;
            }

            var conflict = this.detectConflict(keyName, session.actionId);
            if (typeof session.onResult === 'function') {
                session.onResult({
                    ok: true,
                    keyName: keyName,
                    keyLabel: this.getKeyLabel(keyName),
                    actionId: session.actionId,
                    conflict: conflict
                });
            }
        },

        detectConflict: function (keyName, newActionId) {
            var bindings = Nexus.Storage.getState().remoteBindings || {};
            var existingAction = bindings[keyName];
            if (existingAction && existingAction !== newActionId) {
                return {
                    keyName: keyName,
                    existingActionId: existingAction,
                    existingActionLabel: this.getActionLabel(existingAction)
                };
            }
            return null;
        },

        assignButton: function (keyName, actionId, overwriteConflict) {
            if (PROTECTED_KEYS[keyName]) {
                return { ok: false, reason: 'Нельзя переназначить базовые навигационные стрелки и OK.' };
            }
            var bindings = Nexus.Storage.getState().remoteBindings;
            var conflict = this.detectConflict(keyName, actionId);
            if (conflict && !overwriteConflict) {
                return { ok: false, conflict: conflict, reason: 'Обнаружен конфликт назначения кнопки.' };
            }
            /* Remove previous key assigned to this same action if reassigning cleanly */
            var k;
            for (k in bindings) {
                if (Object.prototype.hasOwnProperty.call(bindings, k) && bindings[k] === actionId && k !== keyName) {
                    delete bindings[k];
                }
            }
            bindings[keyName] = actionId;
            Nexus.Storage.save();
            Nexus.emit('remote:bindings-changed', bindings);
            return { ok: true, bindings: bindings };
        },

        deleteAssignment: function (keyName) {
            var bindings = Nexus.Storage.getState().remoteBindings;
            if (bindings && Object.prototype.hasOwnProperty.call(bindings, keyName)) {
                delete bindings[keyName];
                Nexus.Storage.save();
                Nexus.emit('remote:bindings-changed', bindings);
                return true;
            }
            return false;
        },

        resetDefaults: function () {
            Nexus.Storage.getState().remoteBindings = Nexus.Util.clone(DEFAULT_BINDINGS);
            Nexus.Storage.save();
            Nexus.emit('remote:bindings-changed', Nexus.Storage.getState().remoteBindings);
            return Nexus.Storage.getState().remoteBindings;
        },

        getAllAssignments: function () {
            var bindings = Nexus.Storage.getState().remoteBindings || {};
            var list = [];
            var k;
            for (k in bindings) {
                if (Object.prototype.hasOwnProperty.call(bindings, k)) {
                    list.push({
                        keyName: k,
                        keyLabel: this.getKeyLabel(k),
                        actionId: bindings[k],
                        actionLabel: this.getActionLabel(bindings[k])
                    });
                }
            }
            return list;
        },

        getAvailableActions: function () {
            return AVAILABLE_ACTIONS.slice(0);
        },

        getFirmwareLockedButtons: function () {
            return FIRMWARE_LOCKED_BUTTONS.slice(0);
        },

        getKeyLabel: function (keyName) {
            return KEY_LABELS[keyName] || keyName;
        },

        getActionLabel: function (actionId) {
            var i;
            for (i = 0; i < AVAILABLE_ACTIONS.length; i++) {
                if (AVAILABLE_ACTIONS[i].id === actionId) {
                    return AVAILABLE_ACTIONS[i].label;
                }
            }
            return actionId;
        }
    };

    Nexus.RemoteController = RemoteController;
})(window);
