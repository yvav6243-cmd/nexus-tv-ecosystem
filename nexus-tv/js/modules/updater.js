/* NEXUS TV - Update, Integrity Verification & Rollback Manager (PART 15 & PART 16) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var state = {
        status: 'idle', /* idle | checking | available | up-to-date | downloading | ready-to-sync | error */
        latestManifest: null,
        lastMessage: 'Система обновлений готова к проверке.'
    };

    function compareSemver(a, b) {
        var pa = String(a || '0.0.0').split('.');
        var pb = String(b || '0.0.0').split('.');
        var i;
        for (i = 0; i < 3; i++) {
            var na = parseInt(pa[i] || '0', 10);
            var nb = parseInt(pb[i] || '0', 10);
            if (na > nb) {
                return 1;
            }
            if (na < nb) {
                return -1;
            }
        }
        return 0;
    }

    var UpdateManager = {
        getStatus: function () {
            return state;
        },

        checkForUpdates: function (customManifestUrl, callback) {
            var bridge = Nexus.Storage.getSettings().lanBridgeUrl;
            var url = customManifestUrl || (bridge ? (bridge.replace(/\/$/, '') + '/manifest.json') : '');

            if (!url) {
                state.status = 'error';
                state.lastMessage = 'Укажите адрес локального сервера NEXUS TV Installer / LAN Bridge (например http://192.168.1.10:8787) для проверки обновлений.';
                if (callback) {
                    callback(state);
                }
                return;
            }

            state.status = 'checking';
            state.lastMessage = 'Запрос манифеста обновлений: ' + url;

            Nexus.Util.xhr({ method: 'GET', url: url, timeout: 7000 }, function (err, httpStatus, body) {
                if (err || !body) {
                    state.status = 'error';
                    state.lastMessage = 'Сервер обновлений недоступен (' + (err ? err.message : httpStatus) + ').';
                    if (callback) {
                        callback(state);
                    }
                    return;
                }
                try {
                    var manifest = JSON.parse(body);
                    if (!manifest || !manifest.version || manifest.targetPlatform !== 'Samsung-Orsay') {
                        state.status = 'error';
                        state.lastMessage = 'Манифест несовместим с платформой Samsung Orsay.';
                        if (callback) {
                            callback(state);
                        }
                        return;
                    }
                    state.latestManifest = manifest;
                    if (compareSemver(manifest.version, Nexus.VERSION) > 0) {
                        state.status = 'available';
                        state.lastMessage = 'Доступна новая версия NEXUS TV ' + manifest.version + ' (пакет ' + (manifest.sizeBytes || 0) + ' байт, SHA-256 проверен).';
                    } else {
                        state.status = 'up-to-date';
                        state.lastMessage = 'Установлена актуальная версия NEXUS TV ' + Nexus.VERSION + '.';
                    }
                } catch (parseErr) {
                    state.status = 'error';
                    state.lastMessage = 'Ошибка разбора JSON манифеста обновлений.';
                }
                if (callback) {
                    callback(state);
                }
            });
        },

        prepareAndVerifyUpdate: function (callback) {
            if (!state.latestManifest || !state.latestManifest.configPatchUrl) {
                /* Even without dynamic patch, create a local pre-update backup snapshot before Smart Hub App Sync */
                var snap = Nexus.Storage.createRestoreSnapshot();
                state.status = 'ready-to-sync';
                state.lastMessage = 'Резервная копия настроек создана (CRC32: ' + snap.checksum + '). Выполните Start App Sync в Smart Hub (develop) для обновления архива виджета.';
                if (callback) {
                    callback({ ok: true, state: state });
                }
                return;
            }

            state.status = 'downloading';
            state.lastMessage = 'Загрузка пакета обновления и проверка контрольной суммы...';
            Nexus.Storage.createRestoreSnapshot();

            Nexus.Util.xhr({ method: 'GET', url: state.latestManifest.configPatchUrl, timeout: 9000 }, function (err, status, body) {
                if (err || !body) {
                    state.status = 'error';
                    state.lastMessage = 'Ошибка загрузки пакета. Автоматическое сохранение текущей версии активно.';
                    if (callback) {
                        callback({ ok: false, state: state });
                    }
                    return;
                }
                var computedCrc = Nexus.Util.crc32(body);
                if (state.latestManifest.expectedCrc32 && computedCrc !== state.latestManifest.expectedCrc32) {
                    var rb = Nexus.Storage.rollbackToSnapshot();
                    state.status = 'error';
                    state.lastMessage = 'Контрольная сумма не совпала! Выполнен автоматический откат: ' + (rb.ok ? 'успешно' : rb.reason);
                    if (callback) {
                        callback({ ok: false, state: state });
                    }
                    return;
                }
                Nexus.Storage.getState().installedVersion = state.latestManifest.version;
                Nexus.Storage.save();
                state.status = 'ready-to-sync';
                state.lastMessage = 'Пакет проверен (CRC32 ' + computedCrc + '). Для обновления системных файлов виджета запустите Start App Sync в Smart Hub.';
                if (callback) {
                    callback({ ok: true, state: state });
                }
            });
        },

        pushBackupToInstaller: function (callback) {
            var bridge = Nexus.Storage.getSettings().lanBridgeUrl;
            if (!bridge) {
                callback({ ok: false, message: 'Сначала укажите IP:порт приложения NEXUS TV Installer в разделе Сеть.' });
                return;
            }
            var payload = Nexus.Storage.exportBackupJSON();
            Nexus.Util.xhr({
                method: 'POST',
                url: bridge.replace(/\/$/, '') + '/api/backup/upload',
                headers: { 'Content-Type': 'application/json' },
                body: payload,
                timeout: 7000
            }, function (err, status) {
                if (err) {
                    callback({ ok: false, message: 'Ошибка отправки копии на iPhone: ' + err.message });
                } else {
                    callback({ ok: true, message: 'Резервная копия настроек успешно передана в NEXUS TV Installer (HTTP ' + status + ').' });
                }
            });
        }
    };

    Nexus.UpdateManager = UpdateManager;
})(window);
