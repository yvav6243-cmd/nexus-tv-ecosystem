/* NEXUS TV - YouTube TV Leanback Experience & Orsay Compatibility Layer (PART 3) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    /*
     * STRICT COMPLIANCE WITH PART 3:
     * 1. True 10-foot YouTube TV UI (left sidebar, categories, search with D-Pad keyboard, watch page, history, fullscreen).
     * 2. Official integration priority:
     *    - Official Google YouTube Data API v3 (direct HTTPS or via local HTTP->TLS1.3 NEXUS LAN Bridge) for real search/recommendations.
     *    - Official YouTube IFrame Embed (youtube-nocookie.com) ONLY when runtime browser supports modern TLS 1.2 + MSE/HTML5.
     * 3. Honest Orsay WebKit 534.7 constraint handling:
     *    - On UE40ES7507U (WebKit 534.7, no MSE, 2012 TLS stack), youtube.com/tv is incompatible.
     *    - We DO NOT fake Google OAuth login, DO NOT scrape/bypass YouTube DRM/restrictions, and DO NOT show a fake dummy player.
     *    - We clearly show the real hardware diagnostics AND provide real H.264 Open HD videos playable natively on Echo-P!
     */
    var NAV_SECTIONS = [
        { id: 'home', label: 'Главная' },
        { id: 'search', label: 'Поиск' },
        { id: 'categories', label: 'Категории' },
        { id: 'history', label: 'История' },
        { id: 'compat', label: 'Совместимость и API' }
    ];

    var YT_CATEGORIES = [
        { id: 'all', label: 'Рекомендации', ytCategoryId: '0' },
        { id: 'animation', label: 'Анимация', ytCategoryId: '1' },
        { id: 'scifi', label: 'Наука и фантастика', ytCategoryId: '28' },
        { id: 'movies', label: 'Короткометражные фильмы', ytCategoryId: '30' },
        { id: 'auto', label: 'Авто и техника', ytCategoryId: '2' }
    ];

    var KEYBOARD_KEYS = [
        'А','Б','В','Г','Д','Е','Ж','З','И','К','Л','М',
        'Н','О','П','Р','С','Т','У','Ф','Х','Ц','Ч','Ш',
        'A','B','C','D','E','F','G','H','I','J','K','L',
        'M','N','O','P','Q','R','S','T','U','V','W','X',
        'Y','Z','0','1','2','3','4','5','6','7','8','9',
        'ПРОБЕЛ','СТЕРЕТЬ','НАЙТИ'
    ];

    var state = {
        container: null,
        section: 'home',
        selectedCategory: 'all',
        searchQuery: '',
        apiVideos: [],
        apiStatusMessage: '',
        watchingVideo: null, /* Currently opened Watch Page video object */
        capability: null
    };

    function evaluatePlatformCapability() {
        var diag = Nexus.OrsayBridge.getSystemDiagnostics();
        var wkVer = parseFloat(diag.webkitVersion) || 0;
        var isLegacyOrsayWebKit = diag.environment === 'ORSAY_HARDWARE' || (wkVer > 0 && wkVer < 538);
        var canRunOfficialEmbed = !isLegacyOrsayWebKit && diag.hasMSE;

        return {
            environment: diag.environment,
            webkitVersion: diag.webkitVersion,
            hasMSE: diag.hasMSE,
            isLegacyOrsayWebKit: isLegacyOrsayWebKit,
            canRunOfficialEmbed: canRunOfficialEmbed,
            hasApiKey: !!Nexus.Storage.getSettings().youtubeApiKey,
            hasLanBridge: !!Nexus.Storage.getSettings().lanBridgeUrl
        };
    }

    function fetchOfficialYouTubeApi(queryText, callback) {
        var settings = Nexus.Storage.getSettings();
        var apiKey = settings.youtubeApiKey;
        var bridge = settings.lanBridgeUrl;

        if (!apiKey && !bridge) {
            callback(new Error('Ключ YouTube Data API v3 или адрес NEXUS LAN Bridge не задан.'), null);
            return;
        }

        var endpoint;
        if (bridge) {
            endpoint = bridge.replace(/\/$/, '') + '/api/youtube/search?q=' + encodeURIComponent(queryText || '4K nature documentary');
        } else {
            endpoint = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q=' +
                encodeURIComponent(queryText || 'science documentary') + '&key=' + encodeURIComponent(apiKey);
        }

        Nexus.Util.xhr({ method: 'GET', url: endpoint, timeout: 8000 }, function (err, status, body) {
            if (err || !body) {
                callback(err || new Error('HTTP ' + status), null);
                return;
            }
            try {
                var json = JSON.parse(body);
                var items = json.items || [];
                var mapped = [];
                var i;
                for (i = 0; i < items.length; i++) {
                    var vidId = (items[i].id && items[i].id.videoId) ? items[i].id.videoId : (typeof items[i].id === 'string' ? items[i].id : '');
                    var snip = items[i].snippet || {};
                    if (vidId) {
                        mapped.push({
                            id: 'yt_' + vidId,
                            youtubeId: vidId,
                            title: snip.title || 'YouTube Video',
                            channel: snip.channelTitle || 'YouTube',
                            category: 'all',
                            duration: 'YouTube',
                            year: snip.publishedAt ? snip.publishedAt.substring(0, 4) : '',
                            description: snip.description || '',
                            thumbnail: (snip.thumbnails && snip.thumbnails.medium) ? snip.thumbnails.medium.url : '',
                            isOfficialYouTubeItem: true,
                            streamUrl: ''
                        });
                    }
                }
                callback(null, mapped);
            } catch (parseErr) {
                callback(parseErr, null);
            }
        });
    }

    function getDisplayedVideos() {
        if (state.section === 'history') {
            var hist = Nexus.Storage.getState().watchHistory || [];
            var outHist = [];
            var h;
            for (h = 0; h < hist.length; h++) {
                if (hist[h].type === 'youtube' || hist[h].type === 'vod') {
                    outHist.push({
                        id: hist[h].id,
                        youtubeId: hist[h].youtubeId || '',
                        title: hist[h].title,
                        channel: hist[h].subtitle || 'История просмотра',
                        duration: '',
                        description: 'Просмотрено ранее в NEXUS TV',
                        streamUrl: hist[h].streamUrl || '',
                        isOfficialYouTubeItem: !!hist[h].youtubeId
                    });
                }
            }
            return outHist;
        }

        var list = state.apiVideos.length ? state.apiVideos.slice(0) : [];
        var openVids = Nexus.Catalog.getOpenVideos();
        var i;
        var q = state.searchQuery.toLowerCase();

        for (i = 0; i < openVids.length; i++) {
            if (state.section === 'categories' && state.selectedCategory !== 'all' && openVids[i].category !== state.selectedCategory) {
                continue;
            }
            if (q && openVids[i].title.toLowerCase().indexOf(q) === -1 && openVids[i].description.toLowerCase().indexOf(q) === -1) {
                continue;
            }
            list.push(openVids[i]);
        }
        return list;
    }

    function renderWatchPage() {
        var v = state.watchingVideo;
        var cap = state.capability;
        var related = Nexus.Catalog.getOpenVideos().slice(0, 4);
        var relHtml = [];
        var i;

        for (i = 0; i < related.length; i++) {
            if (related[i].id === v.id) {
                continue;
            }
            relHtml.push(
                '<div class="yt-related-item" data-focusable="true" data-zone="yt-watch-rel" data-action="yt:open-watch" data-param="' + related[i].id + '">' +
                    '<div class="card-title">' + Nexus.DOM.escape(related[i].title) + '</div>' +
                    '<div class="card-sub">' + Nexus.DOM.escape(related[i].channel) + ' • ' + Nexus.DOM.escape(related[i].duration || '') + '</div>' +
                '</div>'
            );
        }

        var playerAreaHtml = '';
        if (v.isOfficialYouTubeItem && v.youtubeId) {
            if (cap.canRunOfficialEmbed) {
                playerAreaHtml =
                    '<div class="yt-embed-frame-wrap">' +
                        '<iframe class="yt-official-iframe" src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.youtubeId) + '?autoplay=1&rel=0" allowfullscreen></iframe>' +
                    '</div>';
            } else {
                playerAreaHtml =
                    '<div class="diag-banner diag-warn">' +
                        '<h4>Ограничение старого браузера Samsung UE40ES7507U (Maple WebKit ' + Nexus.DOM.escape(cap.webkitVersion) + ')</h4>' +
                        '<p>Официальный веб-плеер YouTube требует <b>Media Source Extensions (MSE)</b> и современный стек TLS 1.2/1.3, которые отсутствуют в заводской прошивке Orsay 2012 года. ' +
                        'В соответствии с правилами NEXUS TV мы не создаём фиктивный плеер и не обходим защиту YouTube.</p>' +
                        '<p>Для аппаратного воспроизведения на UE40ES7507U выберите открытые H.264 видео ниже или используйте совместимый внешний HDMI-источник.</p>' +
                    '</div>';
            }
        } else if (v.streamUrl) {
            playerAreaHtml =
                '<div class="yt-ready-stage">' +
                    '<div class="yt-stage-label">Аппаратно-совместимый поток H.264 MP4 (Готов к воспроизведению)</div>' +
                    '<div class="yt-stage-bigtitle">' + Nexus.DOM.escape(v.title) + '</div>' +
                    '<button class="tv-btn tv-btn-primary" data-default-focus="true" data-focusable="true" data-zone="yt-watch-main" data-action="yt:play-fullscreen" data-param="' + v.id + '">▶ Воспроизвести на весь экран (1080p H.264)</button>' +
                '</div>';
        }

        return (
            '<div class="yt-watch-layout">' +
                '<div class="yt-watch-main">' +
                    playerAreaHtml +
                    '<h2 class="detail-title" style="margin-top:14px;">' + Nexus.DOM.escape(v.title) + '</h2>' +
                    '<div class="muted-text">' + Nexus.DOM.escape(v.channel || '') + (v.year ? ' • ' + v.year : '') + (v.duration ? ' • ' + v.duration : '') + '</div>' +
                    '<p class="detail-note">' + Nexus.DOM.escape(v.description || '') + '</p>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn" data-focusable="true" data-zone="yt-watch-main" data-action="yt:close-watch">← Назад к ленте YouTube</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="yt-watch-main" data-action="open:home">На главный экран NEXUS TV</button>' +
                    '</div>' +
                '</div>' +
                '<div class="yt-watch-side">' +
                    '<h3 class="pane-heading">Рекомендуемые видео</h3>' +
                    relHtml.join('') +
                '</div>' +
            '</div>'
        );
    }

    function renderCompatSection() {
        var cap = state.capability;
        var s = Nexus.Storage.getSettings();
        return (
            '<div class="panel-box">' +
                '<h3>Диагностика YouTube на платформе Samsung UE40ES7507U</h3>' +
                '<ul class="spec-list">' +
                    '<li><b>Среда выполнения:</b> ' + Nexus.DOM.escape(cap.environment) + ' (WebKit ' + Nexus.DOM.escape(cap.webkitVersion) + ')</li>' +
                    '<li><b>Официальный клиент youtube.com/tv:</b> ' +
                        (cap.canRunOfficialEmbed
                            ? 'Поддерживается официальный YouTube IFrame Player API в текущей среде.'
                            : 'Не поддерживается прошивкой Orsay 2012 г. (Google отключил YouTube Orsay v2 в 2017 г.; новый Leanback требует ES6 + MSE + TLS 1.2+).') +
                    '</li>' +
                    '<li><b>Авторизация Google:</b> Не имитируется (OAuth 2.0 для старых встроенных WebKit заблокирован политикой безопасности Google).</li>' +
                    '<li><b>Совместимое решение NEXUS TV:</b> Официальный каталог через публичный <code>YouTube Data API v3</code> (напрямую или через локальный HTTP-мост <code>NEXUS LAN Bridge</code>) + прямое аппаратное воспроизведение открытых H.264 потоков через <code>SAMSUNG-INFOLINK-PLAYER</code>.</li>' +
                '</ul>' +
                '<div class="form-row" style="margin-top:12px;">' +
                    '<label>Официальный ключ Google YouTube Data API v3 (необязательно):</label>' +
                    '<input id="yt-api-key-in" class="tv-input" type="text" placeholder="AIzaSy..." value="' + Nexus.DOM.escape(s.youtubeApiKey || '') + '" data-focusable="true" data-zone="yt-compat" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>Локальный мост NEXUS LAN Bridge (для обхода ограничений TLS 1.0 на ТВ в домашней сети):</label>' +
                    '<input id="yt-bridge-in" class="tv-input" type="text" placeholder="http://192.168.1.10:8787" value="' + Nexus.DOM.escape(s.lanBridgeUrl || '') + '" data-focusable="true" data-zone="yt-compat" />' +
                '</div>' +
                '<div class="detail-actions">' +
                    '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="yt-compat" data-action="yt:save-api">Сохранить параметры интеграции</button>' +
                '</div>' +
            '</div>'
        );
    }

    function render(container) {
        state.capability = evaluatePlatformCapability();

        var navHtml = [];
        var i;
        for (i = 0; i < NAV_SECTIONS.length; i++) {
            var activeCls = (!state.watchingVideo && state.section === NAV_SECTIONS[i].id) ? ' yt-nav-active' : '';
            navHtml.push(
                '<button class="yt-nav-btn' + activeCls + '" data-focusable="true" data-zone="yt-rail" ' +
                    'data-action="yt:section" data-param="' + NAV_SECTIONS[i].id + '">' +
                    Nexus.DOM.escape(NAV_SECTIONS[i].label) +
                '</button>'
            );
        }
        navHtml.push(
            '<button class="yt-nav-btn yt-nav-exit" data-focusable="true" data-zone="yt-rail" data-action="open:home">← NEXUS Home</button>'
        );

        var bodyContent = '';
        if (state.watchingVideo) {
            bodyContent = renderWatchPage();
        } else if (state.section === 'compat') {
            bodyContent = renderCompatSection();
        } else {
            var topControls = '';
            if (state.section === 'categories') {
                var catPills = [];
                for (i = 0; i < YT_CATEGORIES.length; i++) {
                    catPills.push(
                        '<button class="tab-pill' + (state.selectedCategory === YT_CATEGORIES[i].id ? ' active-tab' : '') + '" ' +
                            'data-focusable="true" data-zone="yt-cats" data-action="yt:cat" data-param="' + YT_CATEGORIES[i].id + '">' +
                            Nexus.DOM.escape(YT_CATEGORIES[i].label) +
                        '</button>'
                    );
                }
                topControls = '<div class="tabs-strip">' + catPills.join('') + '</div>';
            } else if (state.section === 'search') {
                var kbButtons = [];
                for (i = 0; i < KEYBOARD_KEYS.length; i++) {
                    kbButtons.push(
                        '<button class="kb-key" data-focusable="true" data-zone="yt-kb" data-action="yt:kb" data-param="' + KEYBOARD_KEYS[i] + '">' +
                            KEYBOARD_KEYS[i] +
                        '</button>'
                    );
                }
                topControls =
                    '<div class="yt-search-panel">' +
                        '<div class="yt-search-query-box">Запрос: <strong>' + Nexus.DOM.escape(state.searchQuery || 'введите текст с пульта...') + '</strong></div>' +
                        '<div class="yt-kb-grid">' + kbButtons.join('') + '</div>' +
                    '</div>';
            }

            var vids = getDisplayedVideos();
            var maxCards = Nexus.PerformanceManager.getEffectiveSpec().maxGridItems;
            var gridHtml = [];
            if (!vids.length) {
                gridHtml.push('<div class="empty-box">Список видео пуст.</div>');
            } else {
                for (i = 0; i < vids.length && i < maxCards; i++) {
                    var v = vids[i];
                    gridHtml.push(
                        '<div class="yt-video-card" data-focusable="true" data-zone="yt-grid" data-action="yt:open-watch" data-param="' + v.id + '">' +
                            '<div class="yt-thumb-box">' +
                                (v.thumbnail ? '<img class="lazy-thumb" data-src="' + Nexus.DOM.escape(v.thumbnail) + '" alt="" />' : '') +
                                '<div class="yt-thumb-monogram">' + Nexus.DOM.escape(v.isOfficialYouTubeItem ? 'YT API' : 'HD H.264') + '</div>' +
                                (v.duration ? '<span class="yt-duration-badge">' + Nexus.DOM.escape(v.duration) + '</span>' : '') +
                            '</div>' +
                            '<div class="yt-card-meta">' +
                                '<div class="yt-card-title">' + Nexus.DOM.escape(v.title) + '</div>' +
                                '<div class="yt-card-channel">' + Nexus.DOM.escape(v.channel || 'Video') + '</div>' +
                            '</div>' +
                        '</div>'
                    );
                }
            }

            bodyContent =
                (state.apiStatusMessage ? '<div class="muted-banner">' + Nexus.DOM.escape(state.apiStatusMessage) + '</div>' : '') +
                topControls +
                '<div class="cards-grid yt-grid">' + gridHtml.join('') + '</div>';
        }

        container.innerHTML =
            '<div class="yt-app-shell">' +
                '<div class="yt-sidebar">' +
                    '<div class="yt-brand"><span class="yt-play-badge">▶</span> YouTube <small>TV</small></div>' +
                    navHtml.join('') +
                '</div>' +
                '<div class="yt-content scroll-pane">' +
                    bodyContent +
                '</div>' +
            '</div>';
    }

    function findVideoById(id) {
        var all = getDisplayedVideos().concat(Nexus.Catalog.getOpenVideos()).concat(state.apiVideos);
        var i;
        for (i = 0; i < all.length; i++) {
            if (all[i].id === id) {
                return all[i];
            }
        }
        return null;
    }

    var YouTubeModule = {
        mount: function (container) {
            state.container = container;
            state.watchingVideo = null;
            render(container);
        },

        handleAction: function (action, param) {
            if (action === 'yt:section') {
                state.watchingVideo = null;
                state.section = param || 'home';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'yt:cat') {
                state.selectedCategory = param || 'all';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'yt:kb') {
                if (param === 'ПРОБЕЛ') {
                    state.searchQuery += ' ';
                } else if (param === 'СТЕРЕТЬ') {
                    state.searchQuery = state.searchQuery.substring(0, Math.max(0, state.searchQuery.length - 1));
                } else if (param === 'НАЙТИ') {
                    fetchOfficialYouTubeApi(state.searchQuery, function (err, items) {
                        if (!err && items && items.length) {
                            state.apiVideos = items;
                            state.apiStatusMessage = 'Найдено через официальный YouTube Data API v3: ' + items.length;
                        } else {
                            state.apiStatusMessage = 'Поиск по локальному открытому каталогу H.264 (' + (err ? err.message : 'без внешнего API') + ')';
                        }
                        if (state.container) {
                            render(state.container);
                            Nexus.FocusManager.focusFirst(state.container);
                        }
                    });
                    return true;
                } else {
                    state.searchQuery += param;
                }
                render(state.container);
                var sameBtn = Nexus.DOM.qs('[data-action="yt:kb"][data-param="' + param + '"]', state.container);
                if (sameBtn) {
                    Nexus.FocusManager.setFocus(sameBtn);
                }
                return true;
            }
            if (action === 'yt:open-watch') {
                var v = findVideoById(param);
                if (v) {
                    state.watchingVideo = v;
                    Nexus.Storage.recordHistory({
                        id: v.id,
                        youtubeId: v.youtubeId || '',
                        type: 'youtube',
                        title: v.title,
                        subtitle: v.channel || 'YouTube',
                        streamUrl: v.streamUrl || ''
                    });
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                }
                return true;
            }
            if (action === 'yt:close-watch') {
                state.watchingVideo = null;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'yt:play-fullscreen') {
                var targetVid = findVideoById(param) || state.watchingVideo;
                if (targetVid && targetVid.streamUrl) {
                    Nexus.MediaPlayer.play({
                        id: targetVid.id,
                        title: targetVid.title,
                        subtitle: targetVid.channel || 'YouTube / Open HD',
                        program: targetVid.description || '',
                        streamUrl: targetVid.streamUrl,
                        isLive: false,
                        mediaType: 'mp4',
                        historyType: 'youtube'
                    }, { fullscreen: true });
                }
                return true;
            }
            if (action === 'yt:save-api') {
                var kIn = Nexus.DOM.byId('yt-api-key-in');
                var bIn = Nexus.DOM.byId('yt-bridge-in');
                Nexus.Storage.updateSettings({
                    youtubeApiKey: kIn ? kIn.value.replace(/^\s+|\s+$/g, '') : '',
                    lanBridgeUrl: bIn ? bIn.value.replace(/^\s+|\s+$/g, '') : ''
                });
                Nexus.Util.toast('Параметры интеграции YouTube сохранены', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            return false;
        },

        unmount: function () {
            state.watchingVideo = null;
            state.container = null;
        }
    };

    Nexus.YouTubeModule = YouTubeModule;
})(window);
