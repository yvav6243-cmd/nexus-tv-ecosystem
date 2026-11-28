/* NEXUS TV - Samsung Orsay SDK 3.5 Hardware & SEF Bridge (UE40ES7507U) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    /* Orsay SEF Video/Window hardware plane is fixed at 960x540 regardless of DOM viewport */
    var ORSAY_PLANE_WIDTH = 960;
    var ORSAY_PLANE_HEIGHT = 540;
    var PL_WINDOW_SOURCE_TV = 0;

    var state = {
        initialized: false,
        environment: 'BROWSER_SIMULATOR', /* ORSAY_HARDWARE | ORSAY_EMULATOR | BROWSER_SIMULATOR */
        widgetAPI: null,
        tvKey: null,
        pluginAPI: null,
        plugins: {
            sef: null,
            player: null,
            audio: null,
            tvmw: null,
            windowPlugin: null,
            nnavi: null,
            network: null,
            tv: null
        },
        tunerActive: false,
        simulatedVolume: 24,
        simulatedMuted: false,
        networkStatus: {
            online: true,
            type: 'Unknown',
            ip: '0.0.0.0',
            checkedAt: 0
        }
    };

    function hasSefMethod(obj, methodName) {
        return !!(obj && (typeof obj[methodName] === 'function' || typeof obj[methodName] === 'object'));
    }

    function detectEnvironment() {
        var ua = (window.navigator && window.navigator.userAgent) ? window.navigator.userAgent : '';
        var hasCommonWidget = !!(window.Common && window.Common.API && window.Common.API.Widget);
        var hasMaple = ua.indexOf('Maple') !== -1 || ua.indexOf('SmartTV') !== -1;

        if (hasCommonWidget && hasMaple) {
            if (ua.indexOf('Simulator') !== -1 || ua.indexOf('Emulator') !== -1) {
                return 'ORSAY_EMULATOR';
            }
            return 'ORSAY_HARDWARE';
        }
        if (hasCommonWidget) {
            return 'ORSAY_EMULATOR';
        }
        return 'BROWSER_SIMULATOR';
    }

    var OrsayBridge = {
        init: function () {
            if (state.initialized) {
                return state.environment;
            }

            state.environment = detectEnvironment();

            state.plugins.sef = Nexus.DOM.byId('pluginObjectSEF');
            state.plugins.player = Nexus.DOM.byId('pluginObjectPlayer');
            state.plugins.audio = Nexus.DOM.byId('pluginObjectAudio');
            state.plugins.tvmw = Nexus.DOM.byId('pluginObjectTVMW');
            state.plugins.windowPlugin = Nexus.DOM.byId('pluginObjectWindow');
            state.plugins.nnavi = Nexus.DOM.byId('pluginObjectNNavi');
            state.plugins.network = Nexus.DOM.byId('pluginObjectNetwork');
            state.plugins.tv = Nexus.DOM.byId('pluginObjectTV');

            if (window.Common && window.Common.API) {
                try {
                    if (window.Common.API.Widget) {
                        state.widgetAPI = new window.Common.API.Widget();
                        state.widgetAPI.sendReadyEvent();
                    }
                    if (window.Common.API.TVKeyValue) {
                        state.tvKey = new window.Common.API.TVKeyValue();
                    }
                    if (window.Common.API.Plugin) {
                        state.pluginAPI = new window.Common.API.Plugin();
                    }
                } catch (err) {
                    Nexus.log('WARN', 'Orsay Common.API init error: ' + err.message);
                }
            }

            /* Configure NNavi banner state so TV volume OSD works cleanly alongside custom keys */
            if (hasSefMethod(state.plugins.nnavi, 'SetBannerState')) {
                try {
                    state.plugins.nnavi.SetBannerState(1);
                } catch (e1) {}
            }

            this.registerRemoteKeys();
            this.checkNetwork(function () {});

            state.initialized = true;
            Nexus.log('INFO', 'OrsayBridge initialized. Mode=' + state.environment);
            return state.environment;
        },

        getEnvironment: function () {
            return state.environment;
        },

        isRealOrsay: function () {
            return state.environment === 'ORSAY_HARDWARE' || state.environment === 'ORSAY_EMULATOR';
        },

        getTVKey: function () {
            return state.tvKey;
        },

        getPlugins: function () {
            return state.plugins;
        },

        blockDefaultReturn: function (event) {
            if (state.widgetAPI && typeof state.widgetAPI.blockNavigation === 'function') {
                try {
                    state.widgetAPI.blockNavigation(event);
                } catch (e) {}
            }
            if (event && typeof event.preventDefault === 'function') {
                event.preventDefault();
            }
        },

        exitToSmartHub: function () {
            this.closeTunerWindow();
            if (Nexus.MediaPlayer) {
                Nexus.MediaPlayer.stop();
            }
            if (state.widgetAPI && typeof state.widgetAPI.sendReturnEvent === 'function') {
                state.widgetAPI.sendReturnEvent();
                return true;
            }
            Nexus.Util.toast('В среде симулятора выход в Smart Hub недоступен (требуется Orsay Common.API.Widget)', 'info');
            return false;
        },

        exitToNativeTV: function () {
            this.closeTunerWindow();
            if (Nexus.MediaPlayer) {
                Nexus.MediaPlayer.stop();
            }
            if (state.widgetAPI && typeof state.widgetAPI.sendExitEvent === 'function') {
                state.widgetAPI.sendExitEvent();
                return true;
            }
            Nexus.Util.toast('Переход в штатный ТВ-тюнер доступен только на реальном Samsung UE40ES7507U (sendExitEvent)', 'warn');
            return false;
        },

        setScreenSaver: function (enabled) {
            if (!state.pluginAPI) {
                return;
            }
            try {
                if (enabled && typeof state.pluginAPI.setOnScreenSaver === 'function') {
                    state.pluginAPI.setOnScreenSaver();
                } else if (!enabled && typeof state.pluginAPI.setOffScreenSaver === 'function') {
                    state.pluginAPI.setOffScreenSaver();
                }
            } catch (e) {}
        },

        registerRemoteKeys: function () {
            if (!state.pluginAPI || !state.tvKey || typeof state.pluginAPI.registKey !== 'function') {
                return;
            }
            var k = state.tvKey;
            var keysToReg = [
                k.KEY_RED, k.KEY_GREEN, k.KEY_YELLOW, k.KEY_BLUE,
                k.KEY_CH_UP, k.KEY_CH_DOWN, k.KEY_PRECH,
                k.KEY_PLAY, k.KEY_PAUSE, k.KEY_STOP, k.KEY_FF, k.KEY_RW,
                k.KEY_TOOLS, k.KEY_INFO, k.KEY_GUIDE,
                k.KEY_0, k.KEY_1, k.KEY_2, k.KEY_3, k.KEY_4,
                k.KEY_5, k.KEY_6, k.KEY_7, k.KEY_8, k.KEY_9
            ];
            var i;
            for (i = 0; i < keysToReg.length; i++) {
                if (typeof keysToReg[i] === 'number') {
                    try {
                        state.pluginAPI.registKey(keysToReg[i]);
                    } catch (e) {}
                }
            }
        },

        /* Converts viewport CSS coordinates into Samsung Orsay 960x540 hardware video plane */
        toOrsayPlaneRect: function (x, y, width, height) {
            var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
            var vh = window.innerHeight || document.documentElement.clientHeight || 720;
            if (x === undefined || width === undefined) {
                return { x: 0, y: 0, w: ORSAY_PLANE_WIDTH, h: ORSAY_PLANE_HEIGHT };
            }
            return {
                x: Math.max(0, Math.round((x / vw) * ORSAY_PLANE_WIDTH)),
                y: Math.max(0, Math.round((y / vh) * ORSAY_PLANE_HEIGHT)),
                w: Math.min(ORSAY_PLANE_WIDTH, Math.round((width / vw) * ORSAY_PLANE_WIDTH)),
                h: Math.min(ORSAY_PLANE_HEIGHT, Math.round((height / vh) * ORSAY_PLANE_HEIGHT))
            };
        },

        /* System Audio via SAMSUNG-INFOLINK-AUDIO */
        volumeStep: function (direction) {
            /* Orsay SetVolumeWithKey: 0 = UP, 1 = DOWN */
            var audio = state.plugins.audio;
            if (hasSefMethod(audio, 'SetVolumeWithKey')) {
                try {
                    audio.SetVolumeWithKey(direction > 0 ? 0 : 1);
                    return this.getVolume();
                } catch (e) {}
            }
            state.simulatedVolume = Math.max(0, Math.min(100, state.simulatedVolume + (direction > 0 ? 2 : -2)));
            state.simulatedMuted = false;
            return state.simulatedVolume;
        },

        toggleMute: function () {
            var audio = state.plugins.audio;
            if (hasSefMethod(audio, 'SetSystemMute') && hasSefMethod(audio, 'GetSystemMute')) {
                try {
                    var cur = audio.GetSystemMute();
                    var next = cur === 1 ? 0 : 1;
                    audio.SetSystemMute(next);
                    return next === 1;
                } catch (e) {}
            }
            state.simulatedMuted = !state.simulatedMuted;
            return state.simulatedMuted;
        },

        getVolume: function () {
            var audio = state.plugins.audio;
            if (hasSefMethod(audio, 'GetVolume')) {
                try {
                    var v = Number(audio.GetVolume());
                    if (!isNaN(v)) {
                        return v;
                    }
                } catch (e) {}
            }
            return state.simulatedVolume;
        },

        /* Network Status via SAMSUNG-INFOLINK-NETWORK + HTTP fallback */
        checkNetwork: function (callback) {
            var net = state.plugins.network;
            var info = {
                online: true,
                type: 'Browser / LAN',
                ip: 'Local',
                checkedAt: new Date().getTime()
            };

            if (hasSefMethod(net, 'GetActiveType')) {
                try {
                    var activeType = net.GetActiveType(); /* 0: Wi-Fi, 1: Wired */
                    var phys = hasSefMethod(net, 'CheckPhysicalConnection') ? net.CheckPhysicalConnection(activeType) : 1;
                    var httpOk = hasSefMethod(net, 'CheckHTTP') ? net.CheckHTTP(activeType) : phys;
                    info.type = activeType === 1 ? 'Ethernet (LAN)' : (activeType === 0 ? 'Wi-Fi' : 'Disconnect');
                    info.online = (phys === 1 && httpOk === 1);
                    if (hasSefMethod(net, 'GetIP')) {
                        info.ip = net.GetIP(activeType) || '0.0.0.0';
                    }
                    state.networkStatus = info;
                    Nexus.emit('network:status', info);
                    if (callback) {
                        callback(info);
                    }
                    return;
                } catch (e) {}
            }

            if (window.navigator && typeof window.navigator.onLine === 'boolean') {
                info.online = window.navigator.onLine;
            }
            state.networkStatus = info;
            Nexus.emit('network:status', info);
            if (callback) {
                callback(info);
            }
        },

        getNetworkStatus: function () {
            return state.networkStatus;
        },

        /* Hardware DVB-T/T2/C/S2 Tuner Access via SAMSUNG-INFOLINK-WINDOW & TVMW */
        hasHardwareTunerAPI: function () {
            return hasSefMethod(state.plugins.windowPlugin, 'SetSource') ||
                   hasSefMethod(state.plugins.tvmw, 'SetSource');
        },

        openTunerWindow: function (x, y, width, height) {
            var win = state.plugins.windowPlugin || state.plugins.tvmw;
            if (!hasSefMethod(win, 'SetSource')) {
                state.tunerActive = false;
                return {
                    ok: false,
                    reason: 'Плагин SAMSUNG-INFOLINK-WINDOW / TVMW недоступен вне телевизора Samsung Orsay.'
                };
            }

            if (Nexus.PerformanceManager) {
                Nexus.PerformanceManager.acquireStreamLock('antenna-tuner', function () {
                    OrsayBridge.closeTunerWindow();
                });
            }

            var rect = this.toOrsayPlaneRect(x, y, width, height);
            try {
                win.SetSource(PL_WINDOW_SOURCE_TV);
                if (hasSefMethod(win, 'SetRect')) {
                    win.SetRect(rect.x, rect.y, rect.w, rect.h);
                }
                if (hasSefMethod(win, 'Show')) {
                    win.Show();
                }
                state.tunerActive = true;
                return { ok: true, rect: rect };
            } catch (err) {
                state.tunerActive = false;
                return { ok: false, reason: 'Ошибка обращения к тюнеру: ' + err.message };
            }
        },

        resizeTunerWindow: function (x, y, width, height) {
            var win = state.plugins.windowPlugin || state.plugins.tvmw;
            if (!state.tunerActive || !hasSefMethod(win, 'SetRect')) {
                return false;
            }
            var rect = this.toOrsayPlaneRect(x, y, width, height);
            try {
                win.SetRect(rect.x, rect.y, rect.w, rect.h);
                return true;
            } catch (e) {
                return false;
            }
        },

        closeTunerWindow: function () {
            var win = state.plugins.windowPlugin || state.plugins.tvmw;
            state.tunerActive = false;
            if (!win) {
                return;
            }
            try {
                if (hasSefMethod(win, 'SetRect')) {
                    win.SetRect(0, 0, 0, 0);
                }
                if (hasSefMethod(win, 'Hide')) {
                    win.Hide();
                }
            } catch (e) {}
        },

        tunerStepChannel: function (dir) {
            var win = state.plugins.windowPlugin || state.plugins.tvmw;
            if (!win) {
                return false;
            }
            try {
                if (dir > 0 && hasSefMethod(win, 'ChannelUp')) {
                    win.ChannelUp();
                    return true;
                }
                if (dir < 0 && hasSefMethod(win, 'ChannelDown')) {
                    win.ChannelDown();
                    return true;
                }
            } catch (e) {}
            return false;
        },

        tunerSetChannel: function (major, minor) {
            var win = state.plugins.windowPlugin || state.plugins.tvmw;
            if (!win || !hasSefMethod(win, 'SetChannel')) {
                return false;
            }
            try {
                win.SetChannel(Number(major) || 1, Number(minor) || 0);
                return true;
            } catch (e) {
                return false;
            }
        },

        tunerGetCurrentInfo: function () {
            var tvmw = state.plugins.tvmw;
            var tv = state.plugins.tv;
            var win = state.plugins.windowPlugin;
            var info = {
                available: this.hasHardwareTunerAPI(),
                major: null,
                minor: 0,
                name: '',
                program: '',
                signalStandard: 'DVB-T2 / DVB-T / DVB-C / DVB-S2 (UE40ES7507U)',
                signalStrength: null
            };
            if (!info.available) {
                return info;
            }
            try {
                if (hasSefMethod(tvmw, 'GetCurrentChannel_Name')) {
                    info.name = String(tvmw.GetCurrentChannel_Name() || '');
                } else if (hasSefMethod(win, 'GetCurrentChannel_Name')) {
                    info.name = String(win.GetCurrentChannel_Name() || '');
                }
                if (hasSefMethod(tvmw, 'GetCurrentChannel_Major')) {
                    info.major = Number(tvmw.GetCurrentChannel_Major());
                }
                if (hasSefMethod(tvmw, 'GetCurrentChannel_Minor')) {
                    info.minor = Number(tvmw.GetCurrentChannel_Minor());
                }
                if (hasSefMethod(tv, 'GetPresentProgramTitle')) {
                    info.program = String(tv.GetPresentProgramTitle() || '');
                }
            } catch (e) {}
            return info;
        },

        /* Scan attached USB drive on UE40ES7507U (/dtv/usb/sda1 etc.) for user M3U or Backup files */
        readUsbTextFile: function (relativeFileName) {
            if (typeof window.FileSystem !== 'function') {
                return null;
            }
            var mountPoints = ['/dtv/usb/sda1/', '/dtv/usb/sdb1/', '/dtv/usb/sdc1/', '/dtv/usb/sda/', '/dtv/usb/sdb/'];
            var fs;
            var i;
            var handle;
            var content;
            try {
                fs = new window.FileSystem();
                for (i = 0; i < mountPoints.length; i++) {
                    if (typeof fs.openFile === 'function') {
                        handle = fs.openFile(mountPoints[i] + relativeFileName, 'r');
                        if (handle && typeof handle.readAll === 'function') {
                            content = handle.readAll();
                            fs.closeFile(handle);
                            if (content) {
                                return { path: mountPoints[i] + relativeFileName, content: content };
                            }
                        }
                    }
                }
            } catch (e) {}
            return null;
        },

        getSystemDiagnostics: function () {
            var ua = (window.navigator && window.navigator.userAgent) ? window.navigator.userAgent : 'Unknown';
            var webkitMatch = ua.match(/AppleWebKit\/([0-9.]+)/);
            var nnavi = state.plugins.nnavi;
            var firmwareVer = 'Недоступно из песочницы браузера (ветка T-ECPDEUC)';
            var modelCode = Nexus.TARGET_MODEL;

            if (hasSefMethod(nnavi, 'GetFirmware')) {
                try {
                    firmwareVer = String(nnavi.GetFirmware() || firmwareVer);
                } catch (e) {}
            }
            if (hasSefMethod(nnavi, 'GetModelCode')) {
                try {
                    modelCode = String(nnavi.GetModelCode() || modelCode);
                } catch (e2) {}
            }

            return {
                environment: state.environment,
                modelCode: modelCode,
                firmware: firmwareVer,
                webkitVersion: webkitMatch ? webkitMatch[1] : 'Unknown',
                userAgent: ua,
                viewport: (window.innerWidth || 1280) + 'x' + (window.innerHeight || 720),
                orsayVideoPlane: ORSAY_PLANE_WIDTH + 'x' + ORSAY_PLANE_HEIGHT,
                hasFileSystem: typeof window.FileSystem === 'function',
                hasSEFPlayer: hasSefMethod(state.plugins.sef, 'Open') || hasSefMethod(state.plugins.player, 'Play'),
                hasHardwareTuner: this.hasHardwareTunerAPI(),
                hasMSE: typeof window.MediaSource !== 'undefined'
            };
        }
    };

    Nexus.OrsayBridge = OrsayBridge;
})(window);
