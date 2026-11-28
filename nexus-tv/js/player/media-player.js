/* NEXUS TV - Universal Lightweight Media Player (Orsay SEF Player |COMPONENT=HLS + HTML5) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var state = {
        active: false,
        paused: false,
        buffering: false,
        fullscreen: false,
        backend: 'none', /* orsay-sef | html5 */
        currentItem: null, /* { id, title, subtitle, program, streamUrl, isLive, mediaType, channelNumber } */
        currentTime: 0,
        duration: 0,
        videoInfo: '',
        retryCount: 0,
        maxRetries: 4,
        retryTimer: null,
        osdTimer: null,
        osdVisible: true,
        sefOpened: false,
        channelStepHandler: null
    };

    function formatOrsayStreamUrl(url, mediaType) {
        var clean = String(url || '');
        if (!clean) {
            return '';
        }
        /* Samsung Orsay SEF Player requires |COMPONENT=HLS suffix for .m3u8 adaptive streams */
        if ((clean.indexOf('.m3u8') !== -1 || mediaType === 'hls') && clean.indexOf('|COMPONENT=') === -1) {
            return clean + '|COMPONENT=HLS';
        }
        return clean;
    }

    function getHtmlVideoEl() {
        return Nexus.DOM.byId('nexus-html5-video');
    }

    function getOverlayEl() {
        return Nexus.DOM.byId('nexus-player-overlay');
    }

    function clearTimers() {
        if (state.retryTimer) {
            clearTimeout(state.retryTimer);
            state.retryTimer = null;
        }
        if (state.osdTimer) {
            clearTimeout(state.osdTimer);
            state.osdTimer = null;
        }
    }

    function scheduleOsdHide() {
        if (state.osdTimer) {
            clearTimeout(state.osdTimer);
        }
        state.osdTimer = setTimeout(function () {
            if (state.active && state.fullscreen && !state.paused) {
                state.osdVisible = false;
                renderOverlay();
            }
        }, 4500);
    }

    function renderOverlay() {
        var overlay = getOverlayEl();
        if (!overlay) {
            return;
        }
        if (!state.active || !state.fullscreen) {
            overlay.style.display = 'none';
            Nexus.DOM.clear(overlay);
            return;
        }

        overlay.style.display = 'block';
        var item = state.currentItem || {};
        var chPrefix = item.channelNumber ? ('Канал ' + item.channelNumber + ' • ') : '';
        var statusText = state.buffering ? 'Буферизация / подключение...' : (state.paused ? 'Пауза' : (item.isLive ? 'ПРЯМОЙ ЭФИР' : 'Воспроизведение'));
        var timeInfo = item.isLive ? 'LIVE' : (Nexus.Util.formatDuration(state.currentTime) + ' / ' + Nexus.Util.formatDuration(state.duration));

        if (!state.osdVisible) {
            overlay.innerHTML = '<div class="player-minimal-hint">Нажмите OK или INFO для панели управления</div>';
            return;
        }

        overlay.innerHTML =
            '<div class="player-osd-top">' +
                '<div class="player-osd-badge">' + Nexus.DOM.escape(statusText) + '</div>' +
                '<div class="player-osd-title">' + Nexus.DOM.escape(chPrefix + (item.title || 'Поток')) + '</div>' +
                '<div class="player-osd-sub">' + Nexus.DOM.escape(item.program || item.subtitle || '') + '</div>' +
                '<div class="player-osd-tech">Декодер: ' + Nexus.DOM.escape(state.backend.toUpperCase()) +
                    (state.videoInfo ? ' • ' + Nexus.DOM.escape(state.videoInfo) : '') +
                    ' • Громкость: ' + Nexus.OrsayBridge.getVolume() + '%</div>' +
            '</div>' +
            '<div class="player-osd-bottom">' +
                '<div class="player-osd-time">' + Nexus.DOM.escape(timeInfo) + '</div>' +
                '<div class="player-osd-controls">' +
                    '<span class="osd-key-pill">OK: Пауза/Пуск</span>' +
                    (item.isLive ? '<span class="osd-key-pill">CH+ / CH-: Канал</span>' : '<span class="osd-key-pill">◀ / ▶: Перемотка 15с</span>') +
                    '<span class="osd-key-pill">VOL+ / VOL-: Звук</span>' +
                    '<span class="osd-key-pill">RETURN: Свернуть / Назад</span>' +
                '</div>' +
            '</div>';
    }

    function scheduleAutoReconnect(reason) {
        if (!state.active || !state.currentItem) {
            return;
        }
        if (state.retryCount >= state.maxRetries) {
            state.buffering = false;
            Nexus.Util.toast('Поток недоступен после ' + state.maxRetries + ' попыток: ' + reason, 'error');
            Nexus.emit('player:error', { item: state.currentItem, reason: reason, fatal: true });
            renderOverlay();
            return;
        }
        state.retryCount += 1;
        state.buffering = true;
        var delay = Math.min(8000, 1200 * state.retryCount);
        Nexus.Util.toast('Восстановление соединения (' + state.retryCount + '/' + state.maxRetries + ')...', 'warn');
        renderOverlay();

        if (state.retryTimer) {
            clearTimeout(state.retryTimer);
        }
        state.retryTimer = setTimeout(function () {
            if (state.active && state.currentItem) {
                startInternalPlayback(state.currentItem, true);
            }
        }, delay);
    }

    function startOrsaySefPlayback(item) {
        var plugins = Nexus.OrsayBridge.getPlugins();
        var sef = plugins.sef;
        var rect = Nexus.OrsayBridge.toOrsayPlaneRect(item.rect ? item.rect.x : undefined, item.rect ? item.rect.y : undefined, item.rect ? item.rect.w : undefined, item.rect ? item.rect.h : undefined);
        var orsayUrl = formatOrsayStreamUrl(item.streamUrl, item.mediaType);

        try {
            if (!state.sefOpened) {
                sef.Open('Player', '1.000', 'Player');
                state.sefOpened = true;
            } else {
                sef.Execute('Stop');
            }
            sef.OnEvent = function (evType, param1) {
                /* Orsay SEF Player Event Codes:
                   1: CONNECTION_FAILED, 2: AUTH_FAILED, 3: STREAM_NOT_FOUND,
                   4: NETWORK_DISCONNECTED, 6: RENDER_ERROR, 7: RENDERING_START,
                   8: RENDERING_COMPLETE, 9: STREAM_INFO_READY, 11: BUFFERING_START,
                   12: BUFFERING_COMPLETE, 14: CURRENT_PLAYBACK_TIME */
                if (evType === 7 || evType === 12) {
                    state.buffering = false;
                    state.retryCount = 0;
                    renderOverlay();
                    Nexus.emit('player:playing', item);
                } else if (evType === 11) {
                    state.buffering = true;
                    renderOverlay();
                } else if (evType === 9) {
                    try {
                        var w = sef.Execute('GetVideoWidth');
                        var h = sef.Execute('GetVideoHeight');
                        var dur = sef.Execute('GetDuration');
                        if (w && h) {
                            state.videoInfo = w + 'x' + h + ' H.264 HW';
                        }
                        if (dur > 0) {
                            state.duration = Math.floor(dur / 1000);
                        }
                    } catch (e) {}
                    renderOverlay();
                } else if (evType === 14) {
                    state.currentTime = Math.floor((Number(param1) || 0) / 1000);
                } else if (evType === 1 || evType === 3 || evType === 4 || evType === 6) {
                    scheduleAutoReconnect('SEF код ошибки ' + evType);
                }
            };

            sef.Execute('InitPlayer', orsayUrl);
            sef.Execute('SetDisplayArea', rect.x, rect.y, rect.w, rect.h);
            if (item.isLive) {
                sef.Execute('SetInitialBuffer', 640 * 1024);
            }
            sef.Execute('StartPlayback', 0);
            state.backend = 'orsay-sef-hw';
            return true;
        } catch (err) {
            Nexus.log('WARN', 'Orsay SEF Player start failed, falling back to HTML5: ' + err.message);
            return false;
        }
    }

    function startHtml5Playback(item) {
        var video = getHtmlVideoEl();
        if (!video) {
            return false;
        }
        state.backend = 'html5-media';
        video.style.display = (item.mediaType === 'audio') ? 'none' : 'block';
        if (item.rect && !state.fullscreen) {
            video.style.left = item.rect.x + 'px';
            video.style.top = item.rect.y + 'px';
            video.style.width = item.rect.w + 'px';
            video.style.height = item.rect.h + 'px';
        } else {
            video.style.left = '0';
            video.style.top = '0';
            video.style.width = '100%';
            video.style.height = '100%';
        }

        video.onplaying = function () {
            state.buffering = false;
            state.retryCount = 0;
            if (video.videoWidth && video.videoHeight) {
                state.videoInfo = video.videoWidth + 'x' + video.videoHeight;
            } else if (item.mediaType === 'audio') {
                state.videoInfo = 'Audio Stream';
            }
            renderOverlay();
            Nexus.emit('player:playing', item);
        };
        video.onwaiting = function () {
            state.buffering = true;
            renderOverlay();
        };
        video.ontimeupdate = function () {
            state.currentTime = video.currentTime || 0;
            state.duration = isFinite(video.duration) ? (video.duration || 0) : 0;
        };
        video.onerror = function () {
            scheduleAutoReconnect('Ошибка загрузки медиапотока');
        };

        try {
            video.src = item.streamUrl;
            video.load();
            var playResult = video.play();
            if (playResult && typeof playResult.catch === 'function') {
                playResult.catch(function (err) {
                    if (state.active) {
                        scheduleAutoReconnect(err && err.message ? err.message : 'Autoplay/CORS');
                    }
                });
            }
            return true;
        } catch (ex) {
            scheduleAutoReconnect(ex.message);
            return false;
        }
    }

    function startInternalPlayback(item, isRetry) {
        var plugins = Nexus.OrsayBridge.getPlugins();
        var canUseSef = !!(plugins.sef && typeof plugins.sef.Open === 'function');

        state.buffering = true;
        if (!isRetry) {
            state.retryCount = 0;
            state.currentTime = 0;
            state.duration = 0;
            state.videoInfo = '';
        }

        if (canUseSef && startOrsaySefPlayback(item)) {
            renderOverlay();
            return;
        }
        startHtml5Playback(item);
        renderOverlay();
    }

    var MediaPlayer = {
        init: function () {
            Nexus.on('remote:before', function (payload) {
                if (!state.active || !state.fullscreen) {
                    return;
                }
                var k = payload.key;
                state.osdVisible = true;
                scheduleOsdHide();

                if (k === 'ENTER' || k === 'PLAY' || k === 'PAUSE') {
                    MediaPlayer.togglePause();
                    renderOverlay();
                    payload.handled = true;
                } else if (k === 'INFO') {
                    renderOverlay();
                    payload.handled = true;
                } else if (k === 'STOP') {
                    MediaPlayer.stop();
                    payload.handled = true;
                } else if ((k === 'LEFT' || k === 'RW') && state.currentItem && !state.currentItem.isLive) {
                    MediaPlayer.seekBy(-15);
                    renderOverlay();
                    payload.handled = true;
                } else if ((k === 'RIGHT' || k === 'FF') && state.currentItem && !state.currentItem.isLive) {
                    MediaPlayer.seekBy(15);
                    renderOverlay();
                    payload.handled = true;
                } else if (k === 'CH_UP' && typeof state.channelStepHandler === 'function') {
                    state.channelStepHandler(1);
                    payload.handled = true;
                } else if (k === 'CH_DOWN' && typeof state.channelStepHandler === 'function') {
                    state.channelStepHandler(-1);
                    payload.handled = true;
                } else if (k === 'RETURN' || k === 'EXIT') {
                    MediaPlayer.exitFullscreenOverlay();
                    payload.handled = true;
                }
            });
        },

        play: function (item, options) {
            if (!item || !item.streamUrl) {
                Nexus.Util.toast('Отсутствует URL потока для воспроизведения.', 'error');
                return false;
            }
            var opts = options || {};

            /* Acquire single-stream lock so Antenna tuner or previous video stops first */
            Nexus.PerformanceManager.acquireStreamLock('media-player', function () {
                MediaPlayer.stop();
            });
            Nexus.OrsayBridge.closeTunerWindow();
            Nexus.OrsayBridge.setScreenSaver(false);

            clearTimers();
            state.active = true;
            state.paused = false;
            state.fullscreen = opts.fullscreen !== false;
            state.osdVisible = true;
            state.channelStepHandler = opts.onChannelStep || null;
            state.currentItem = Nexus.Util.clone(item);

            if (opts.recordHistory !== false) {
                Nexus.Storage.recordHistory({
                    id: item.id || item.streamUrl,
                    type: item.historyType || (item.isLive ? 'live' : 'vod'),
                    title: item.title || 'Поток',
                    subtitle: item.subtitle || '',
                    streamUrl: item.streamUrl,
                    channelNumber: item.channelNumber || null
                });
            }

            if (state.fullscreen) {
                Nexus.DOM.addClass(document.body, 'video-passthrough');
                scheduleOsdHide();
            }

            startInternalPlayback(state.currentItem, false);
            Nexus.emit('player:started', state.currentItem);
            return true;
        },

        enterFullscreenOverlay: function () {
            if (!state.active) {
                return;
            }
            state.fullscreen = true;
            state.osdVisible = true;
            Nexus.DOM.addClass(document.body, 'video-passthrough');
            var video = getHtmlVideoEl();
            if (video && state.backend === 'html5-media' && (!state.currentItem || state.currentItem.mediaType !== 'audio')) {
                video.style.left = '0';
                video.style.top = '0';
                video.style.width = '100%';
                video.style.height = '100%';
            }
            var plugins = Nexus.OrsayBridge.getPlugins();
            if (state.backend === 'orsay-sef-hw' && plugins.sef) {
                try {
                    plugins.sef.Execute('SetDisplayArea', 0, 0, 960, 540);
                } catch (e) {}
            }
            renderOverlay();
            scheduleOsdHide();
        },

        exitFullscreenOverlay: function () {
            if (!state.fullscreen) {
                return;
            }
            state.fullscreen = false;
            Nexus.DOM.removeClass(document.body, 'video-passthrough');
            renderOverlay();
            /* Stop video if no embedded preview container requested keep-alive */
            if (!state.currentItem || !state.currentItem.keepPlayingInBackground) {
                this.stop();
            }
        },

        isFullscreenOverlayOpen: function () {
            return state.active && state.fullscreen;
        },

        isActive: function () {
            return state.active;
        },

        getCurrentItem: function () {
            return state.currentItem;
        },

        togglePause: function () {
            if (!state.active) {
                return;
            }
            var plugins = Nexus.OrsayBridge.getPlugins();
            var video = getHtmlVideoEl();

            if (state.backend === 'orsay-sef-hw' && plugins.sef) {
                try {
                    if (state.paused) {
                        plugins.sef.Execute('Resume');
                        state.paused = false;
                    } else {
                        plugins.sef.Execute('Pause');
                        state.paused = true;
                    }
                } catch (e) {}
            } else if (video) {
                if (video.paused) {
                    video.play();
                    state.paused = false;
                } else {
                    video.pause();
                    state.paused = true;
                }
            }
            renderOverlay();
        },

        seekBy: function (deltaSeconds) {
            if (!state.active || (state.currentItem && state.currentItem.isLive)) {
                return;
            }
            var plugins = Nexus.OrsayBridge.getPlugins();
            var video = getHtmlVideoEl();

            if (state.backend === 'orsay-sef-hw' && plugins.sef) {
                try {
                    if (deltaSeconds > 0) {
                        plugins.sef.Execute('JumpForward', Math.abs(deltaSeconds));
                    } else {
                        plugins.sef.Execute('JumpBackward', Math.abs(deltaSeconds));
                    }
                } catch (e) {}
            } else if (video) {
                try {
                    video.currentTime = Math.max(0, (video.currentTime || 0) + deltaSeconds);
                } catch (e2) {}
            }
        },

        stop: function () {
            clearTimers();
            var plugins = Nexus.OrsayBridge.getPlugins();
            var video = getHtmlVideoEl();

            if (state.sefOpened && plugins.sef) {
                try {
                    plugins.sef.Execute('Stop');
                } catch (e) {}
            }
            if (video) {
                try {
                    video.onplaying = null;
                    video.onerror = null;
                    video.onwaiting = null;
                    video.pause();
                    video.removeAttribute('src');
                    video.load();
                    video.style.display = 'none';
                } catch (e2) {}
            }

            state.active = false;
            state.paused = false;
            state.buffering = false;
            state.fullscreen = false;
            state.currentItem = null;
            state.channelStepHandler = null;
            Nexus.DOM.removeClass(document.body, 'video-passthrough');
            Nexus.OrsayBridge.setScreenSaver(true);
            Nexus.PerformanceManager.releaseStreamLock('media-player');
            renderOverlay();
            Nexus.emit('player:stopped', null);
        }
    };

    Nexus.MediaPlayer = MediaPlayer;
})(window);
