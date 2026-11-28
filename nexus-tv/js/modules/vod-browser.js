/* NEXUS TV - Movies, Series, Favorites, History & Lightweight TV Browser Modules */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    function createVodScreen(kind) {
        var isSeries = kind === 'series';
        return {
            mount: function (container) {
                var videos = Nexus.Catalog.getOpenVideos();
                var cards = [];
                var i;
                for (i = 0; i < videos.length; i++) {
                    if (isSeries && videos[i].kind !== 'series') {
                        continue;
                    }
                    if (!isSeries && videos[i].kind !== 'movie') {
                        continue;
                    }
                    var v = videos[i];
                    cards.push(
                        '<div class="media-card vod-card" data-focusable="true" data-zone="vod-grid" data-action="vod:play" data-param="' + v.id + '">' +
                            '<div class="card-badge-row">' +
                                '<span class="card-pill">' + Nexus.DOM.escape(v.episode || ('HD • ' + v.year)) + '</span>' +
                                '<span class="card-pill">' + Nexus.DOM.escape(v.duration) + '</span>' +
                            '</div>' +
                            '<div class="card-title">' + Nexus.DOM.escape(v.title) + '</div>' +
                            '<div class="card-sub">' + Nexus.DOM.escape(v.channel) + '</div>' +
                            '<p class="card-desc">' + Nexus.DOM.escape(v.description) + '</p>' +
                        '</div>'
                    );
                }

                container.innerHTML =
                    '<div class="screen-wrap">' +
                        '<div class="screen-header-row">' +
                            '<div>' +
                                '<h1 class="screen-title">' + (isSeries ? 'Series — Сериалы и эпизоды' : 'Movies — Фильмы (Open Cinema HD)') + '</h1>' +
                                '<p class="screen-subtitle">Легальные фильмы и выпуски с открытой лицензией в аппаратном профиле H.264 для Samsung UE40ES7507U</p>' +
                            '</div>' +
                            '<div class="screen-header-tools">' +
                                '<button class="tv-btn" data-focusable="true" data-zone="vod-top" data-action="open:iptv">VOD из M3U (IPTV)</button>' +
                                '<button class="tv-btn" data-focusable="true" data-zone="vod-top" data-action="open:home">На главную</button>' +
                            '</div>' +
                        '</div>' +
                        '<div class="scroll-pane full-pane"><div class="cards-grid">' + cards.join('') + '</div></div>' +
                    '</div>';
            },
            unmount: function () {}
        };
    }

    var FavoritesModule = {
        mount: function (container) {
            var st = Nexus.Storage.getState();
            var favChannels = st.favorites.channels || [];
            var favRadio = st.favorites.radio || [];
            var resolvedLive = Nexus.Catalog.getResolvedLiveChannels();
            var baseRadio = Nexus.Catalog.getBaseRadioStations().concat(st.customRadioStations || []);
            var itemsHtml = [];
            var i;
            var j;

            for (i = 0; i < favChannels.length; i++) {
                var entry = favChannels[i];
                var id = typeof entry === 'object' ? entry.id : entry;
                var matched = null;
                for (j = 0; j < resolvedLive.length; j++) {
                    if (resolvedLive[j].id === id) {
                        matched = resolvedLive[j];
                        break;
                    }
                }
                if (matched) {
                    itemsHtml.push(
                        '<div class="media-card" data-focusable="true" data-zone="fav-grid" data-action="fav:play-live" data-param="' + matched.id + '">' +
                            '<span class="card-pill">★ ТЕЛЕКАНАЛ</span>' +
                            '<div class="card-title">' + Nexus.DOM.escape(matched.name) + '</div>' +
                            '<div class="card-sub">Канал № ' + matched.number + '</div>' +
                        '</div>'
                    );
                } else if (typeof entry === 'object' && entry.streamUrl) {
                    itemsHtml.push(
                        '<div class="media-card" data-focusable="true" data-zone="fav-grid" data-action="fav:play-direct" data-param="' + Nexus.DOM.escape(entry.streamUrl) + '">' +
                            '<span class="card-pill">★ IPTV</span>' +
                            '<div class="card-title">' + Nexus.DOM.escape(entry.title || 'IPTV Поток') + '</div>' +
                        '</div>'
                    );
                }
            }

            for (i = 0; i < favRadio.length; i++) {
                for (j = 0; j < baseRadio.length; j++) {
                    if (baseRadio[j].id === favRadio[i]) {
                        itemsHtml.push(
                            '<div class="media-card" data-focusable="true" data-zone="fav-grid" data-action="fav:play-radio" data-param="' + baseRadio[j].id + '">' +
                                '<span class="card-pill">★ РАДИО</span>' +
                                '<div class="card-title">' + Nexus.DOM.escape(baseRadio[j].name) + '</div>' +
                                '<div class="card-sub">' + Nexus.DOM.escape(baseRadio[j].program || '') + '</div>' +
                            '</div>'
                        );
                    }
                }
            }

            if (!itemsHtml.length) {
                itemsHtml.push('<div class="empty-box">В Избранном пока нет элементов. Отмечайте любимые каналы и радиостанции кнопкой «★ В избранное».</div>');
            }

            container.innerHTML =
                '<div class="screen-wrap">' +
                    '<div class="screen-header-row">' +
                        '<div>' +
                            '<h1 class="screen-title">Favorites — Избранное</h1>' +
                            '<p class="screen-subtitle">Быстрый запуск избранных телеканалов, потоков IPTV и радиостанций</p>' +
                        '</div>' +
                        '<div class="screen-header-tools">' +
                            '<button class="tv-btn" data-focusable="true" data-zone="fav-top" data-action="open:home">На главную</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="scroll-pane full-pane"><div class="cards-grid">' + itemsHtml.join('') + '</div></div>' +
                '</div>';
        },
        unmount: function () {}
    };

    var HistoryModule = {
        mount: function (container) {
            var hist = Nexus.Storage.getState().watchHistory || [];
            var rows = [];
            var i;

            if (!hist.length) {
                rows.push('<div class="empty-box">История просмотра пуста. Все записи хранятся строго локально на телевизоре и никуда не отправляются.</div>');
            } else {
                for (i = 0; i < hist.length; i++) {
                    var h = hist[i];
                    rows.push(
                        '<div class="channel-row" data-focusable="true" data-zone="hist-list" data-action="hist:replay" data-param="' + i + '">' +
                            '<span class="ch-row-num">' + (i + 1) + '</span>' +
                            '<span class="ch-row-name">' + Nexus.DOM.escape(h.title) + ' <small>• ' + Nexus.DOM.escape(h.subtitle || h.type) + '</small></span>' +
                            '<span class="ch-row-tag">' + Nexus.Util.formatTime(new Date(h.timestamp || 0), false) + '</span>' +
                        '</div>'
                    );
                }
            }

            container.innerHTML =
                '<div class="screen-wrap">' +
                    '<div class="screen-header-row">' +
                        '<div>' +
                            '<h1 class="screen-title">Recently Watched — История просмотра</h1>' +
                            '<p class="screen-subtitle">Хранится исключительно в локальной памяти телевизора (без отправки на внешние серверы)</p>' +
                        '</div>' +
                        '<div class="screen-header-tools">' +
                            '<button class="tv-btn tv-btn-danger" data-focusable="true" data-zone="hist-top" data-action="hist:clear">Очистить историю</button>' +
                            '<button class="tv-btn" data-focusable="true" data-zone="hist-top" data-action="open:home">На главную</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="scroll-pane full-pane">' + rows.join('') + '</div>' +
                '</div>';
        },
        unmount: function () {}
    };

    /* Honest Lightweight TV Web Portal / Reader for Maple WebKit 534.7 */
    var BrowserModule = {
        mount: function (container) {
            var bookmarks = [
                { title: 'Wikipedia (Mobile/Lite)', url: 'http://ru.m.wikipedia.org' },
                { title: 'Погода (Lite Text)', url: 'http://wttr.in/?format=3' },
                { title: 'NPR Text-Only News', url: 'http://text.npr.org' }
            ];
            var bmHtml = [];
            var i;
            for (i = 0; i < bookmarks.length; i++) {
                bmHtml.push(
                    '<button class="tv-btn" data-focusable="true" data-zone="brw-bm" data-action="browser:go" data-param="' + Nexus.DOM.escape(bookmarks[i].url) + '">' +
                        Nexus.DOM.escape(bookmarks[i].title) +
                    '</button>'
                );
            }

            container.innerHTML =
                '<div class="screen-wrap">' +
                    '<div class="screen-header-row">' +
                        '<div>' +
                            '<h1 class="screen-title">Browser — Лёгкий веб-просмотр Orsay</h1>' +
                            '<p class="screen-subtitle">Адаптировано под ограничения Maple WebKit 534.7 и оперативной памяти Echo-P</p>' +
                        '</div>' +
                        '<div class="screen-header-tools">' +
                            '<button class="tv-btn" data-focusable="true" data-zone="brw-top" data-action="open:home">На главную</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="panel-box">' +
                        '<div class="form-row">' +
                            '<label>Адрес страницы (HTTP или через NEXUS LAN Bridge):</label>' +
                            '<input id="browser-url-input" class="tv-input" type="text" value="http://text.npr.org" data-focusable="true" data-zone="brw-bar" />' +
                        '</div>' +
                        '<div class="detail-actions">' +
                            '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="brw-bar" data-action="browser:open-input">Открыть во фрейме</button>' +
                            bmHtml.join('') +
                        '</div>' +
                        '<p class="muted-text" style="margin-top:8px;">Примечание: современные сайты с заголовком X-Frame-Options или требованием TLS 1.3 могут блокировать встраивание во фрейм на прошивке 2012 года.</p>' +
                    '</div>' +
                    '<div id="browser-viewport-wrap" class="browser-frame-box">' +
                        '<div class="empty-box">Выберите лёгкую закладку или введите URL и нажмите «Открыть во фрейме».</div>' +
                    '</div>' +
                '</div>';
        },
        unmount: function () {
            var wrap = Nexus.DOM.byId('browser-viewport-wrap');
            if (wrap) {
                Nexus.DOM.clear(wrap);
            }
        }
    };

    Nexus.MoviesModule = createVodScreen('movies');
    Nexus.SeriesModule = createVodScreen('series');
    Nexus.FavoritesModule = FavoritesModule;
    Nexus.HistoryModule = HistoryModule;
    Nexus.BrowserModule = BrowserModule;

    Nexus.AuxActionHandler = function (action, param, currentContainer) {
        var i;
        if (action === 'vod:play') {
            var vids = Nexus.Catalog.getOpenVideos();
            for (i = 0; i < vids.length; i++) {
                if (vids[i].id === param) {
                    Nexus.MediaPlayer.play({
                        id: vids[i].id,
                        title: vids[i].title,
                        subtitle: vids[i].channel,
                        program: vids[i].description,
                        streamUrl: vids[i].streamUrl,
                        isLive: false,
                        mediaType: 'mp4',
                        historyType: 'vod'
                    }, { fullscreen: true });
                    break;
                }
            }
            return true;
        }
        if (action === 'fav:play-live') {
            var chs = Nexus.Catalog.getResolvedLiveChannels();
            for (i = 0; i < chs.length; i++) {
                if (chs[i].id === param && chs[i].streamUrl) {
                    Nexus.MediaPlayer.play({
                        id: chs[i].id,
                        title: chs[i].name,
                        streamUrl: chs[i].streamUrl,
                        isLive: true,
                        mediaType: 'hls',
                        historyType: 'live',
                        channelNumber: chs[i].number
                    }, { fullscreen: true });
                    return true;
                }
            }
            Nexus.Util.toast('Для этого канала подключите легальный M3U-плейлист.', 'warn');
            return true;
        }
        if (action === 'fav:play-direct') {
            Nexus.MediaPlayer.play({
                id: param,
                title: 'Избранный поток IPTV',
                streamUrl: param,
                isLive: true,
                mediaType: param.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4',
                historyType: 'iptv'
            }, { fullscreen: true });
            return true;
        }
        if (action === 'fav:play-radio') {
            var stations = Nexus.Catalog.getBaseRadioStations().concat(Nexus.Storage.getState().customRadioStations || []);
            for (i = 0; i < stations.length; i++) {
                if (stations[i].id === param) {
                    Nexus.MediaPlayer.play({
                        id: stations[i].id,
                        title: stations[i].name,
                        program: stations[i].program,
                        streamUrl: stations[i].streamUrl,
                        isLive: true,
                        mediaType: 'audio',
                        historyType: 'radio',
                        keepPlayingInBackground: true
                    }, { fullscreen: false });
                    Nexus.Util.toast('Радио: ' + stations[i].name, 'success');
                    break;
                }
            }
            return true;
        }
        if (action === 'hist:clear') {
            Nexus.Storage.clearHistory();
            HistoryModule.mount(currentContainer);
            Nexus.FocusManager.focusFirst(currentContainer);
            return true;
        }
        if (action === 'hist:replay') {
            var hItem = (Nexus.Storage.getState().watchHistory || [])[parseInt(param, 10)];
            if (hItem) {
                if (hItem.type === 'antenna') {
                    Nexus.Router.navigate('antenna-tv');
                } else if (hItem.streamUrl) {
                    Nexus.MediaPlayer.play({
                        id: hItem.id,
                        title: hItem.title,
                        subtitle: hItem.subtitle || '',
                        streamUrl: hItem.streamUrl,
                        isLive: hItem.type === 'live' || hItem.type === 'iptv' || hItem.type === 'radio',
                        mediaType: hItem.type === 'radio' ? 'audio' : (hItem.streamUrl.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4'),
                        historyType: hItem.type
                    }, { fullscreen: hItem.type !== 'radio' });
                } else {
                    Nexus.Router.navigate('youtube');
                }
            }
            return true;
        }
        if (action === 'browser:go' || action === 'browser:open-input') {
            var urlInput = Nexus.DOM.byId('browser-url-input');
            var targetUrl = action === 'browser:go' ? param : (urlInput ? urlInput.value : '');
            if (urlInput && action === 'browser:go') {
                urlInput.value = targetUrl;
            }
            var wrap = Nexus.DOM.byId('browser-viewport-wrap');
            if (wrap && targetUrl) {
                wrap.innerHTML = '<iframe class="tv-web-iframe" src="' + Nexus.DOM.escape(targetUrl) + '"></iframe>';
            }
            return true;
        }
        return false;
    };
})(window);
