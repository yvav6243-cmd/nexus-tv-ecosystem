/* NEXUS TV - Live TV Module (Categories, Search, CH+/CH-, Reachability Verification) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var state = {
        container: null,
        category: 'all',
        searchQuery: '',
        selectedChannelId: null,
        numericBuffer: '',
        numericTimer: null,
        probeResults: {}, /* channelId -> 'checking' | 'online' | 'unreachable' */
        keyHandler: null,
        stepHandler: null
    };

    function getFilteredChannels() {
        var all = Nexus.Catalog.getResolvedLiveChannels();
        var out = [];
        var q = state.searchQuery.toLowerCase();
        var i;
        var ch;

        for (i = 0; i < all.length; i++) {
            ch = all[i];
            if (state.category === 'fta-only' && !ch.streamUrl) {
                continue;
            } else if (state.category === 'favorites') {
                if (!Nexus.Storage.isFavorite('channels', ch.id)) {
                    continue;
                }
            } else if (state.category !== 'all' && state.category !== 'fta-only' && ch.category !== state.category) {
                continue;
            }

            if (q && ch.name.toLowerCase().indexOf(q) === -1 && String(ch.number).indexOf(q) === -1) {
                continue;
            }
            out.push(ch);
        }
        return out;
    }

    function findChannelById(id) {
        var all = Nexus.Catalog.getResolvedLiveChannels();
        var i;
        for (i = 0; i < all.length; i++) {
            if (all[i].id === id) {
                return all[i];
            }
        }
        return all[0] || null;
    }

    function probeStreamReachability(channel) {
        if (!channel || !channel.streamUrl) {
            return;
        }
        state.probeResults[channel.id] = 'checking';
        renderDetailPane();

        Nexus.Util.xhr({
            method: 'GET',
            url: channel.streamUrl,
            timeout: 5500
        }, function (err, status) {
            if (!err && status >= 200 && status < 400) {
                state.probeResults[channel.id] = 'online';
                Nexus.Util.toast('Поток ' + channel.name + ' проверен и доступен (HTTP ' + status + ')', 'success');
            } else {
                /* Note: Cross-origin CORS in desktop browsers may block XHR even when <video>/Orsay SEF plays fine */
                state.probeResults[channel.id] = Nexus.OrsayBridge.isRealOrsay() ? 'unreachable' : 'cors-or-restricted';
                Nexus.Util.toast('Проверка XHR: ' + (err ? err.message : 'CORS/ограничение региона'), 'warn');
            }
            if (state.container) {
                renderDetailPane();
            }
        });
    }

    function playChannel(channel) {
        if (!channel) {
            return;
        }
        if (!channel.streamUrl) {
            Nexus.Util.toast('Для канала «' + channel.name + '» требуется легальный M3U-плейлист оператора (раздел IPTV) или приём DVB-T2.', 'warn');
            return;
        }
        var epgInfo = Nexus.Catalog.getCurrentAndNextProgram(channel);
        Nexus.MediaPlayer.play({
            id: channel.id,
            title: channel.name,
            subtitle: 'Канал ' + channel.number,
            program: epgInfo.current ? (epgInfo.current.startText + '–' + epgInfo.current.endText + ' • ' + epgInfo.current.title) : '',
            streamUrl: channel.streamUrl,
            isLive: true,
            mediaType: channel.streamUrl.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4',
            historyType: 'live',
            channelNumber: channel.number
        }, {
            fullscreen: true,
            onChannelStep: function (dir) {
                stepPlayableChannel(dir);
            }
        });
    }

    function stepPlayableChannel(dir) {
        var list = Nexus.Catalog.getResolvedLiveChannels();
        var playable = [];
        var i;
        var curIdx = 0;

        for (i = 0; i < list.length; i++) {
            if (list[i].streamUrl) {
                playable.push(list[i]);
            }
        }
        if (!playable.length) {
            return;
        }
        var activeItem = Nexus.MediaPlayer.getCurrentItem();
        var curId = activeItem ? activeItem.id : state.selectedChannelId;

        for (i = 0; i < playable.length; i++) {
            if (playable[i].id === curId) {
                curIdx = i;
                break;
            }
        }
        var nextIdx = (curIdx + dir + playable.length) % playable.length;
        state.selectedChannelId = playable[nextIdx].id;
        playChannel(playable[nextIdx]);
    }

    function renderDetailPane() {
        var pane = Nexus.DOM.byId('livetv-detail-pane');
        if (!pane) {
            return;
        }
        var ch = findChannelById(state.selectedChannelId);
        if (!ch) {
            pane.innerHTML = '<div class="empty-box">Канал не выбран.</div>';
            return;
        }
        var epg = Nexus.Catalog.getCurrentAndNextProgram(ch);
        var isFav = Nexus.Storage.isFavorite('channels', ch.id);
        var probe = state.probeResults[ch.id] || '';
        var availBadge = '';

        if (ch.availability === 'fta') {
            availBadge = '<span class="status-pill pill-ok">FTA ОТКРЫТЫЙ ПОТОК</span>';
        } else if (ch.availability === 'user-m3u') {
            availBadge = '<span class="status-pill pill-ok">ПОДКЛЮЧЁН ИЗ ВАШЕГО M3U</span>';
        } else {
            availBadge = '<span class="status-pill pill-locked">ТРЕБУЕТСЯ ЛЕГАЛЬНЫЙ M3U / DVB-T2</span>';
        }

        if (probe === 'online') {
            availBadge += ' <span class="status-pill pill-ok">HTTP OK</span>';
        } else if (probe === 'checking') {
            availBadge += ' <span class="status-pill pill-info">ПРОВЕРКА...</span>';
        } else if (probe === 'unreachable') {
            availBadge += ' <span class="status-pill pill-err">НЕДОСТУПЕН</span>';
        }

        pane.innerHTML =
            '<div class="detail-card">' +
                '<div class="detail-ch-header">' +
                    '<span class="detail-ch-num">№ ' + ch.number + '</span> ' + availBadge +
                '</div>' +
                '<h2 class="detail-title">' + Nexus.DOM.escape(ch.name) + '</h2>' +
                (ch.note ? '<p class="detail-note">' + Nexus.DOM.escape(ch.note) + '</p>' : '') +
                '<div class="epg-mini-box">' +
                    '<div class="epg-mini-label">Сейчас в эфире (' + epg.current.startText + ' – ' + epg.current.endText + ')</div>' +
                    '<div class="epg-mini-title">' + Nexus.DOM.escape(epg.current.title) + '</div>' +
                    '<div class="epg-progress-track"><div class="epg-progress-fill" style="width:' + epg.progress + '%;"></div></div>' +
                    '<div class="epg-mini-desc">' + Nexus.DOM.escape(epg.current.description) + '</div>' +
                    '<div class="epg-mini-next">Далее (' + epg.next.startText + '): ' + Nexus.DOM.escape(epg.next.title) + '</div>' +
                '</div>' +
                '<div class="detail-actions">' +
                    (ch.streamUrl
                        ? '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="livetv-actions" data-action="livetv:play" data-param="' + ch.id + '">▶ Смотреть в полном экране</button>' +
                          '<button class="tv-btn" data-focusable="true" data-zone="livetv-actions" data-action="livetv:probe" data-param="' + ch.id + '">Проверить поток</button>'
                        : '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="livetv-actions" data-action="open:iptv">Подключить легальный M3U плейлист</button>' +
                          (ch.country === 'KZ' || ch.country === 'RU'
                            ? '<button class="tv-btn" data-focusable="true" data-zone="livetv-actions" data-action="open:antenna-tv">Открыть Antenna TV (DVB-T2)</button>'
                            : '')
                    ) +
                    '<button class="tv-btn" data-focusable="true" data-zone="livetv-actions" data-action="livetv:fav" data-param="' + ch.id + '">' +
                        (isFav ? '★ Убрать из избранного' : '☆ В избранное') +
                    '</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="livetv-actions" data-action="open:epg">Телепрограмма (EPG)</button>' +
                '</div>' +
            '</div>';
    }

    function renderChannelList() {
        var listEl = Nexus.DOM.byId('livetv-channel-list');
        if (!listEl) {
            return;
        }
        var channels = getFilteredChannels();
        if (!channels.length) {
            listEl.innerHTML = '<div class="empty-box">В выбранной категории нет каналов по текущему фильтру.</div>';
            return;
        }

        if (!state.selectedChannelId) {
            state.selectedChannelId = channels[0].id;
        }

        var html = [];
        var i;
        var ch;
        for (i = 0; i < channels.length; i++) {
            ch = channels[i];
            var isFav = Nexus.Storage.isFavorite('channels', ch.id);
            var activeCls = ch.id === state.selectedChannelId ? ' is-selected' : '';
            var dotCls = ch.streamUrl ? 'dot-live' : 'dot-locked';

            html.push(
                '<div class="channel-row' + activeCls + '" id="lv_ch_' + ch.id + '" data-focusable="true" data-zone="livetv-list" ' +
                    'data-action="livetv:select-or-play" data-param="' + ch.id + '">' +
                    '<span class="ch-row-num">' + ch.number + '</span>' +
                    '<span class="ch-row-dot ' + dotCls + '"></span>' +
                    '<span class="ch-row-name">' + Nexus.DOM.escape(ch.name) + '</span>' +
                    '<span class="ch-row-tag">' + (isFav ? '★ ' : '') + (ch.streamUrl ? 'LIVE' : 'M3U/ТВ') + '</span>' +
                '</div>'
            );
        }
        listEl.innerHTML = html.join('');
    }

    function render(container) {
        var cats = Nexus.Catalog.getLiveCategories();
        var catHtml = [];
        var i;
        for (i = 0; i < cats.length; i++) {
            var active = cats[i].id === state.category ? ' active-tab' : '';
            catHtml.push(
                '<button class="tab-pill' + active + '" data-focusable="true" data-zone="livetv-cats" ' +
                    'data-action="livetv:cat" data-param="' + cats[i].id + '">' +
                    Nexus.DOM.escape(cats[i].label) +
                '</button>'
            );
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">Live TV — Телеканалы</h1>' +
                        '<p class="screen-subtitle">Открытые FTA-трансляции + автоматическая привязка каналов из вашего легального M3U. Цифры 0–9: быстрый набор номера.</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<input id="livetv-search-input" class="tv-input" type="text" placeholder="Поиск канала или номера..." value="' + Nexus.DOM.escape(state.searchQuery) + '" data-focusable="true" data-zone="livetv-top" />' +
                        '<button class="tv-btn" data-focusable="true" data-zone="livetv-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                '<div class="tabs-strip">' + catHtml.join('') + '</div>' +
                '<div class="split-columns">' +
                    '<div class="col-left scroll-pane" id="livetv-channel-list"></div>' +
                    '<div class="col-right" id="livetv-detail-pane"></div>' +
                '</div>' +
            '</div>';

        var searchEl = Nexus.DOM.byId('livetv-search-input');
        if (searchEl) {
            searchEl.oninput = function () {
                state.searchQuery = searchEl.value || '';
                renderChannelList();
                renderDetailPane();
            };
        }

        renderChannelList();
        renderDetailPane();
    }

    var LiveTVModule = {
        mount: function (container, params) {
            state.container = container;
            if (params && params.category) {
                state.category = params.category;
            }
            render(container);

            state.keyHandler = function (payload) {
                var k = payload.key;
                if (k && k.indexOf('NUM_') === 0) {
                    var digit = k.substring(4);
                    state.numericBuffer += digit;
                    Nexus.Util.toast('Набор канала: ' + state.numericBuffer, 'info');
                    if (state.numericTimer) {
                        clearTimeout(state.numericTimer);
                    }
                    state.numericTimer = setTimeout(function () {
                        var num = parseInt(state.numericBuffer, 10);
                        state.numericBuffer = '';
                        var all = Nexus.Catalog.getResolvedLiveChannels();
                        var idx;
                        for (idx = 0; idx < all.length; idx++) {
                            if (all[idx].number === num) {
                                state.selectedChannelId = all[idx].id;
                                renderChannelList();
                                renderDetailPane();
                                if (all[idx].streamUrl) {
                                    playChannel(all[idx]);
                                }
                                return;
                            }
                        }
                        Nexus.Util.toast('Канал № ' + num + ' не найден', 'warn');
                    }, 1100);
                }
            };

            state.stepHandler = function (dir) {
                if (Nexus.Router.getCurrentScreenId() === 'live-tv') {
                    stepPlayableChannel(dir);
                }
            };

            Nexus.on('remote:key', state.keyHandler);
            Nexus.on('command:channel-step', state.stepHandler);

            Nexus.on('focus:changed', LiveTVModule.onFocusPreview);
        },

        onFocusPreview: function (el) {
            if (!state.container || !el) {
                return;
            }
            if (el.getAttribute('data-action') === 'livetv:select-or-play') {
                var chId = el.getAttribute('data-param');
                if (chId && chId !== state.selectedChannelId) {
                    state.selectedChannelId = chId;
                    renderDetailPane();
                }
            }
        },

        handleAction: function (action, param) {
            if (action === 'livetv:cat') {
                state.category = param || 'all';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'livetv:select-or-play') {
                state.selectedChannelId = param;
                renderDetailPane();
                var ch = findChannelById(param);
                playChannel(ch);
                return true;
            }
            if (action === 'livetv:play') {
                playChannel(findChannelById(param));
                return true;
            }
            if (action === 'livetv:probe') {
                probeStreamReachability(findChannelById(param));
                return true;
            }
            if (action === 'livetv:fav') {
                var added = Nexus.Storage.toggleFavorite('channels', param);
                Nexus.Util.toast(added ? 'Канал добавлен в Избранное' : 'Канал удалён из Избранного', 'success');
                renderChannelList();
                renderDetailPane();
                return true;
            }
            return false;
        },

        unmount: function () {
            if (state.keyHandler) {
                Nexus.off('remote:key', state.keyHandler);
            }
            if (state.stepHandler) {
                Nexus.off('command:channel-step', state.stepHandler);
            }
            Nexus.off('focus:changed', LiveTVModule.onFocusPreview);
            if (state.numericTimer) {
                clearTimeout(state.numericTimer);
            }
            state.container = null;
        }
    };

    Nexus.LiveTVModule = LiveTVModule;
})(window);
