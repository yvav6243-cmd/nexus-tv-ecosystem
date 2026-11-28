/* NEXUS TV - Persistent Local Storage Engine (Orsay FileSystem + localStorage Mirror) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;
    var STORAGE_KEY = 'nexus_tv_state_v1';
    var ORSAY_FILE_NAME = 'nexus_state_v1.json';
    var MAX_HISTORY_ITEMS = 40;

    function createDefaultState() {
        return {
            schemaVersion: 1,
            installedVersion: Nexus.VERSION,
            previousStateSnapshot: null,
            lastScreen: 'home',
            lastChannel: null,
            settings: {
                theme: 'dark',           /* dark | light */
                accent: 'cyan',          /* cyan | amber | emerald | rose | violet */
                interfaceScale: 'normal',/* compact | normal | large */
                fontSize: 'normal',      /* normal | large | xlarge */
                cardSize: 'normal',      /* compact | normal | large */
                performanceMode: 'standard', /* standard | low | ultra */
                disableAnimations: false,
                simplifiedInterface: false,
                lanBridgeUrl: '',        /* Optional http://192.168.x.x:8787 for TLS 1.3 / Installer sync */
                youtubeApiKey: '',       /* Optional official Google YouTube Data API v3 key */
                epgXmltvUrl: ''          /* Optional XMLTV EPG feed URL */
            },
            homeLayout: {
                appOrder: [
                    'live-tv',
                    'youtube',
                    'antenna-tv',
                    'iptv',
                    'movies',
                    'series',
                    'radio',
                    'epg',
                    'browser',
                    'applications',
                    'favorites',
                    'history',
                    'settings'
                ],
                hiddenCards: [],
                favoriteApps: ['live-tv', 'youtube', 'antenna-tv', 'iptv'],
                showHeroLastChannel: true,
                showRecentRow: true
            },
            remoteBindings: {
                /* KeyName -> ActionId */
                'RED': 'open:youtube',
                'GREEN': 'open:live-tv',
                'YELLOW': 'open:favorites',
                'BLUE': 'open:settings',
                'GUIDE': 'open:epg',
                'CH_UP': 'player:next-channel',
                'CH_DOWN': 'player:prev-channel',
                'PRECH': 'player:last-channel',
                'RETURN': 'nav:back'
            },
            favorites: {
                channels: [],  /* Array of channel IDs / stream objects */
                radio: [],     /* Array of radio station IDs */
                videos: []     /* Array of video objects */
            },
            iptvPlaylists: [], /* User-added legal M3U/M3U8 playlists ONLY (none preloaded silently) */
            customRadioStations: [],
            antennaChannels: [], /* Saved/synced DVB-T/T2/C/S2 tuner entries */
            watchHistory: []     /* { id, type, title, subtitle, streamUrl, timestamp } */
        };
    }

    var memoryState = createDefaultState();
    var backendInfo = {
        primary: 'memory',
        orsayFileAvailable: false,
        localStorageAvailable: false,
        lastSavedBytes: 0
    };

    function getOrsayWidgetDir() {
        if (window.curWidget && window.curWidget.id) {
            return String(window.curWidget.id);
        }
        return 'NexusTV';
    }

    function readFromOrsayFileSystem() {
        if (typeof window.FileSystem !== 'function') {
            return null;
        }
        var fs;
        var dir;
        var fileObj;
        var raw = null;
        try {
            fs = new window.FileSystem();
            dir = getOrsayWidgetDir();
            if (typeof fs.isValidCommonPath === 'function' && fs.isValidCommonPath(dir) !== 1) {
                if (typeof fs.createCommonDir === 'function') {
                    fs.createCommonDir(dir);
                }
            }
            fileObj = fs.openCommonFile(dir + '/' + ORSAY_FILE_NAME, 'r');
            if (fileObj) {
                raw = fileObj.readAll();
                fs.closeCommonFile(fileObj);
            }
            backendInfo.orsayFileAvailable = true;
        } catch (err) {
            Nexus.log('WARN', 'Orsay FileSystem read error: ' + err.message);
        }
        return raw;
    }

    function writeToOrsayFileSystem(jsonStr) {
        if (typeof window.FileSystem !== 'function') {
            return false;
        }
        var fs;
        var dir;
        var fileObj;
        try {
            fs = new window.FileSystem();
            dir = getOrsayWidgetDir();
            if (typeof fs.isValidCommonPath === 'function' && fs.isValidCommonPath(dir) !== 1) {
                if (typeof fs.createCommonDir === 'function') {
                    fs.createCommonDir(dir);
                }
            }
            fileObj = fs.openCommonFile(dir + '/' + ORSAY_FILE_NAME, 'w');
            if (fileObj) {
                fileObj.writeAll(jsonStr);
                fs.closeCommonFile(fileObj);
                backendInfo.orsayFileAvailable = true;
                return true;
            }
        } catch (err) {
            Nexus.log('WARN', 'Orsay FileSystem write error: ' + err.message);
        }
        return false;
    }

    function mergeWithDefaults(loaded) {
        var base = createDefaultState();
        if (!loaded || typeof loaded !== 'object') {
            return base;
        }
        base.installedVersion = loaded.installedVersion || Nexus.VERSION;
        base.previousStateSnapshot = loaded.previousStateSnapshot || null;
        base.lastScreen = loaded.lastScreen || 'home';
        base.lastChannel = loaded.lastChannel || null;

        if (loaded.settings) {
            Nexus.Util.extend(base.settings, loaded.settings);
        }
        if (loaded.homeLayout) {
            Nexus.Util.extend(base.homeLayout, loaded.homeLayout);
        }
        if (loaded.remoteBindings && typeof loaded.remoteBindings === 'object') {
            base.remoteBindings = Nexus.Util.clone(loaded.remoteBindings);
        }
        if (loaded.favorites) {
            base.favorites.channels = loaded.favorites.channels || [];
            base.favorites.radio = loaded.favorites.radio || [];
            base.favorites.videos = loaded.favorites.videos || [];
        }
        if (loaded.iptvPlaylists && loaded.iptvPlaylists.length !== undefined) {
            base.iptvPlaylists = loaded.iptvPlaylists;
        }
        if (loaded.customRadioStations && loaded.customRadioStations.length !== undefined) {
            base.customRadioStations = loaded.customRadioStations;
        }
        if (loaded.antennaChannels && loaded.antennaChannels.length !== undefined) {
            base.antennaChannels = loaded.antennaChannels;
        }
        if (loaded.watchHistory && loaded.watchHistory.length !== undefined) {
            base.watchHistory = loaded.watchHistory.slice(0, MAX_HISTORY_ITEMS);
        }
        return base;
    }

    var Storage = {
        init: function () {
            var raw = readFromOrsayFileSystem();
            var parsed = null;

            try {
                if (window.localStorage) {
                    backendInfo.localStorageAvailable = true;
                    if (!raw) {
                        raw = window.localStorage.getItem(STORAGE_KEY);
                    }
                }
            } catch (e) {
                backendInfo.localStorageAvailable = false;
            }

            if (raw) {
                try {
                    parsed = JSON.parse(raw);
                } catch (parseErr) {
                    Nexus.log('WARN', 'Corrupted state JSON, falling back to defaults.');
                }
            }

            memoryState = mergeWithDefaults(parsed);

            if (backendInfo.orsayFileAvailable) {
                backendInfo.primary = 'Orsay FileSystem (/mtd_rwcommon/common/' + getOrsayWidgetDir() + ')';
            } else if (backendInfo.localStorageAvailable) {
                backendInfo.primary = 'WebKit localStorage';
            } else {
                backendInfo.primary = 'Volatile RAM';
            }

            this.save();
            return memoryState;
        },

        getState: function () {
            return memoryState;
        },

        getSettings: function () {
            return memoryState.settings;
        },

        updateSettings: function (partial) {
            Nexus.Util.extend(memoryState.settings, partial);
            this.save();
            Nexus.emit('settings:changed', memoryState.settings);
            return memoryState.settings;
        },

        save: function () {
            var jsonStr;
            var wroteOrsay;
            if (memoryState.watchHistory.length > MAX_HISTORY_ITEMS) {
                memoryState.watchHistory = memoryState.watchHistory.slice(0, MAX_HISTORY_ITEMS);
            }
            try {
                jsonStr = JSON.stringify(memoryState);
                backendInfo.lastSavedBytes = jsonStr.length;
            } catch (e) {
                return false;
            }

            wroteOrsay = writeToOrsayFileSystem(jsonStr);

            if (backendInfo.localStorageAvailable) {
                try {
                    window.localStorage.setItem(STORAGE_KEY, jsonStr);
                } catch (quotaErr) {
                    /* Trim history on WebKit 534 small localStorage quota */
                    memoryState.watchHistory = memoryState.watchHistory.slice(0, 10);
                    try {
                        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
                    } catch (e2) {}
                }
            }
            return wroteOrsay || backendInfo.localStorageAvailable;
        },

        recordHistory: function (item) {
            if (!item || !item.id) {
                return;
            }
            var list = memoryState.watchHistory;
            var i;
            for (i = list.length - 1; i >= 0; i--) {
                if (list[i].id === item.id && list[i].type === item.type) {
                    list.splice(i, 1);
                }
            }
            item.timestamp = new Date().getTime();
            list.unshift(item);
            if (list.length > MAX_HISTORY_ITEMS) {
                list.length = MAX_HISTORY_ITEMS;
            }
            if (item.type === 'live' || item.type === 'iptv' || item.type === 'antenna') {
                memoryState.lastChannel = Nexus.Util.clone(item);
            }
            this.save();
            Nexus.emit('history:updated', list);
        },

        clearHistory: function () {
            memoryState.watchHistory = [];
            this.save();
            Nexus.emit('history:updated', []);
        },

        isFavorite: function (bucket, id) {
            var arr = memoryState.favorites[bucket] || [];
            var i;
            for (i = 0; i < arr.length; i++) {
                if ((typeof arr[i] === 'string' && arr[i] === id) || (arr[i] && arr[i].id === id)) {
                    return true;
                }
            }
            return false;
        },

        toggleFavorite: function (bucket, itemOrId) {
            var arr = memoryState.favorites[bucket];
            var id = typeof itemOrId === 'object' ? itemOrId.id : itemOrId;
            var i;
            if (!arr || !id) {
                return false;
            }
            for (i = 0; i < arr.length; i++) {
                if ((typeof arr[i] === 'string' && arr[i] === id) || (arr[i] && arr[i].id === id)) {
                    arr.splice(i, 1);
                    this.save();
                    Nexus.emit('favorites:updated', memoryState.favorites);
                    return false;
                }
            }
            arr.push(itemOrId);
            this.save();
            Nexus.emit('favorites:updated', memoryState.favorites);
            return true;
        },

        createRestoreSnapshot: function () {
            var copy = Nexus.Util.clone(memoryState);
            delete copy.previousStateSnapshot;
            memoryState.previousStateSnapshot = {
                createdAt: new Date().getTime(),
                version: memoryState.installedVersion || Nexus.VERSION,
                checksum: Nexus.Util.crc32(JSON.stringify(copy)),
                payload: copy
            };
            this.save();
            return memoryState.previousStateSnapshot;
        },

        rollbackToSnapshot: function () {
            var snap = memoryState.previousStateSnapshot;
            if (!snap || !snap.payload) {
                return { ok: false, reason: 'Локальная точка отката отсутствует.' };
            }
            var expected = Nexus.Util.crc32(JSON.stringify(snap.payload));
            if (expected !== snap.checksum) {
                return { ok: false, reason: 'Контрольная сумма точки отката не совпала.' };
            }
            memoryState = mergeWithDefaults(snap.payload);
            this.save();
            Nexus.emit('settings:changed', memoryState.settings);
            return { ok: true, version: snap.version };
        },

        exportBackupJSON: function () {
            var payload = Nexus.Util.clone(memoryState);
            delete payload.previousStateSnapshot;
            var raw = JSON.stringify(payload);
            return JSON.stringify({
                product: 'NEXUS_TV_BACKUP',
                targetModel: Nexus.TARGET_MODEL,
                version: Nexus.VERSION,
                exportedAt: new Date().toISOString ? new Date().toISOString() : String(new Date().getTime()),
                checksumCrc32: Nexus.Util.crc32(raw),
                state: payload
            }, null, 2);
        },

        importBackupJSON: function (jsonText) {
            var parsed;
            var rawState;
            try {
                parsed = JSON.parse(jsonText);
            } catch (e) {
                return { ok: false, reason: 'Некорректный JSON резервной копии.' };
            }
            if (!parsed || parsed.product !== 'NEXUS_TV_BACKUP' || !parsed.state) {
                return { ok: false, reason: 'Файл не является резервной копией NEXUS TV.' };
            }
            rawState = JSON.stringify(parsed.state);
            if (parsed.checksumCrc32 && Nexus.Util.crc32(rawState) !== parsed.checksumCrc32) {
                return { ok: false, reason: 'Ошибка проверки целостности резервной копии (CRC32).' };
            }
            this.createRestoreSnapshot();
            memoryState = mergeWithDefaults(parsed.state);
            this.save();
            Nexus.emit('settings:changed', memoryState.settings);
            return { ok: true };
        },

        resetDefaults: function () {
            var defaults = createDefaultState();
            memoryState = defaults;
            this.save();
            Nexus.emit('settings:changed', memoryState.settings);
            return memoryState;
        },

        getStorageDiagnostics: function () {
            return {
                backend: backendInfo.primary,
                orsayFileAvailable: backendInfo.orsayFileAvailable,
                localStorageAvailable: backendInfo.localStorageAvailable,
                usedBytes: backendInfo.lastSavedBytes,
                usedKB: (backendInfo.lastSavedBytes / 1024).toFixed(1),
                historyCount: memoryState.watchHistory.length,
                playlistsCount: memoryState.iptvPlaylists.length,
                hasSnapshot: !!memoryState.previousStateSnapshot
            };
        }
    };

    Nexus.Storage = Storage;
})(window);
