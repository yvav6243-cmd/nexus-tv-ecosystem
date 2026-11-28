/* NEXUS TV - Home Screen & Application Launcher (Customizable Cards, Reordering & Quick Access) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var APP_DEFINITIONS = {
        'live-tv': { id: 'live-tv', title: 'Live TV', sub: 'Телеканалы и эфир IPTV', badge: 'TV' },
        'youtube': { id: 'youtube', title: 'YouTube', sub: 'Видео, поиск и категории', badge: 'YT' },
        'antenna-tv': { id: 'antenna-tv', title: 'Antenna TV', sub: 'DVB-T2 / C / S2 тюнер', badge: 'DVB' },
        'iptv': { id: 'iptv', title: 'IPTV', sub: 'Плейлисты M3U / M3U8 / HLS', badge: 'M3U' },
        'movies': { id: 'movies', title: 'Movies', sub: 'Открытое кино Full HD', badge: 'FILM' },
        'series': { id: 'series', title: 'Series', sub: 'Сериалы и выпуски', badge: 'SER' },
        'radio': { id: 'radio', title: 'Radio', sub: 'Интернет-радиостанции', badge: 'FM' },
        'epg': { id: 'epg', title: 'EPG Guide', sub: 'Телепрограмма и XMLTV', badge: 'EPG' },
        'browser': { id: 'browser', title: 'Browser', sub: 'Лёгкий веб-клиент Orsay', badge: 'WEB' },
        'applications': { id: 'applications', title: 'Applications', sub: 'Порядок и настройка карточек', badge: 'APPS' },
        'favorites': { id: 'favorites', title: 'Favorites', sub: 'Избранные каналы и радио', badge: '★' },
        'history': { id: 'history', title: 'Recently Watched', sub: 'История просмотра', badge: 'HIST' },
        'settings': { id: 'settings', title: 'Settings', sub: 'Пульт, экран и система', badge: 'CFG' }
    };

    var homeState = {
        container: null,
        customizeMode: false
    };

    function isHiddenCard(appId) {
        var hidden = Nexus.Storage.getState().homeLayout.hiddenCards || [];
        var i;
        for (i = 0; i < hidden.length; i++) {
            if (hidden[i] === appId) {
                return true;
            }
        }
        return false;
    }

    function isFavoriteApp(appId) {
        var favs = Nexus.Storage.getState().homeLayout.favoriteApps || [];
        var i;
        for (i = 0; i < favs.length; i++) {
            if (favs[i] === appId) {
                return true;
            }
        }
        return false;
    }

    function moveAppInOrder(appId, delta) {
        var order = Nexus.Storage.getState().homeLayout.appOrder;
        var idx = -1;
        var i;
        for (i = 0; i < order.length; i++) {
            if (order[i] === appId) {
                idx = i;
                break;
            }
        }
        if (idx === -1) {
            return;
        }
        var target = idx + delta;
        if (target < 0 || target >= order.length) {
            return;
        }
        var tmp = order[idx];
        order[idx] = order[target];
        order[target] = tmp;
        Nexus.Storage.save();
    }

    function toggleFavoriteApp(appId) {
        var favs = Nexus.Storage.getState().homeLayout.favoriteApps;
        var i;
        for (i = 0; i < favs.length; i++) {
            if (favs[i] === appId) {
                favs.splice(i, 1);
                Nexus.Storage.save();
                return false;
            }
        }
        favs.push(appId);
        Nexus.Storage.save();
        return true;
    }

    function toggleCardVisibility(appId) {
        /* Never hide Settings or Applications so user can always restore cards */
        if (appId === 'settings' || appId === 'applications') {
            Nexus.Util.toast('Системные карточки Settings и Applications нельзя скрыть.', 'warn');
            return;
        }
        var hidden = Nexus.Storage.getState().homeLayout.hiddenCards;
        var i;
        for (i = 0; i < hidden.length; i++) {
            if (hidden[i] === appId) {
                hidden.splice(i, 1);
                Nexus.Storage.save();
                return;
            }
        }
        hidden.push(appId);
        Nexus.Storage.save();
    }

    function renderHome(container) {
        var st = Nexus.Storage.getState();
        var layout = st.homeLayout;
        var order = layout.appOrder || [];
        var spec = Nexus.PerformanceManager.getEffectiveSpec();
        var i;

        /* 1. Hero Quick-Access Strip (Last Channel + Customize Toggle) */
        var heroHtml = '';
        if (layout.showHeroLastChannel) {
            var lastCh = st.lastChannel;
            heroHtml =
                '<div class="hero-strip">' +
                    '<div class="hero-main-card" data-default-focus="true" data-focusable="true" data-zone="home-hero" data-action="home:resume-last">' +
                        '<div class="hero-eyebrow">БЫСТРЫЙ ПРОДОЛЖЕННЫЙ ПРОСМОТР</div>' +
                        '<div class="hero-title">' +
                            Nexus.DOM.escape(lastCh ? ('Последний канал: ' + lastCh.title) : 'Запустить открытые каналы Live TV') +
                        '</div>' +
                        '<div class="hero-sub">' +
                            Nexus.DOM.escape(lastCh ? (lastCh.subtitle || 'Нажмите OK для мгновенного запуска') : 'Новости, документальные, детские и локальные разделы') +
                        '</div>' +
                    '</div>' +
                    '<div class="hero-side-card" data-focusable="true" data-zone="home-hero" data-action="home:toggle-customize">' +
                        '<div class="hero-eyebrow">НАСТРОЙКА ЭКРАНА</div>' +
                        '<div class="hero-side-title">' + (homeState.customizeMode ? '✓ Готово (Выйти из ред.)' : '✎ Настроить карточки') + '</div>' +
                        '<div class="hero-sub">Порядок разделов, избранное и скрытие плиток</div>' +
                    '</div>' +
                '</div>';
        }

        /* 2. Main Applications Grid */
        var appCards = [];
        for (i = 0; i < order.length; i++) {
            var appId = order[i];
            var def = APP_DEFINITIONS[appId];
            if (!def) {
                continue;
            }
            if (!homeState.customizeMode && isHiddenCard(appId)) {
                continue;
            }
            var fav = isFavoriteApp(appId);
            var hid = isHiddenCard(appId);

            appCards.push(
                '<div class="app-tile-wrap">' +
                    '<div class="app-tile' + (hid ? ' tile-muted' : '') + '" ' +
                        ((!layout.showHeroLastChannel && appCards.length === 0) ? 'data-default-focus="true" ' : '') +
                        'data-focusable="true" data-zone="home-apps" data-action="open:' + def.id + '">' +
                        '<div class="tile-top-row">' +
                            '<span class="tile-monogram">' + Nexus.DOM.escape(def.badge) + '</span>' +
                            '<span class="tile-fav-star">' + (fav ? '★' : '') + (hid ? ' [СКРЫТО]' : '') + '</span>' +
                        '</div>' +
                        '<div class="tile-title">' + Nexus.DOM.escape(def.title) + '</div>' +
                        (!spec.simplifiedCards ? '<div class="tile-sub">' + Nexus.DOM.escape(def.sub) + '</div>' : '') +
                    '</div>' +
                    (homeState.customizeMode
                        ? '<div class="tile-edit-bar">' +
                              '<button class="tv-btn tv-btn-xs" data-focusable="true" data-zone="home-apps" data-action="home:move-left" data-param="' + def.id + '">◀</button>' +
                              '<button class="tv-btn tv-btn-xs" data-focusable="true" data-zone="home-apps" data-action="home:move-right" data-param="' + def.id + '">▶</button>' +
                              '<button class="tv-btn tv-btn-xs" data-focusable="true" data-zone="home-apps" data-action="home:fav-app" data-param="' + def.id + '">' + (fav ? 'Убр.★' : '★') + '</button>' +
                              '<button class="tv-btn tv-btn-xs" data-focusable="true" data-zone="home-apps" data-action="home:hide-app" data-param="' + def.id + '">' + (hid ? 'Показ.' : 'Скрыть') + '</button>' +
                          '</div>'
                        : '') +
                '</div>'
            );
        }

        /* 3. Favorite Apps Quick Row */
        var favChips = [];
        for (i = 0; i < (layout.favoriteApps || []).length; i++) {
            var fDef = APP_DEFINITIONS[layout.favoriteApps[i]];
            if (fDef) {
                favChips.push(
                    '<button class="quick-chip" data-focusable="true" data-zone="home-favs" data-action="open:' + fDef.id + '">' +
                        '★ ' + Nexus.DOM.escape(fDef.title) +
                    '</button>'
                );
            }
        }

        /* 4. Recently Watched Strip */
        var recentHtml = '';
        if (layout.showRecentRow && st.watchHistory && st.watchHistory.length > 0) {
            var recCards = [];
            var maxRec = Math.min(5, st.watchHistory.length);
            for (i = 0; i < maxRec; i++) {
                var h = st.watchHistory[i];
                recCards.push(
                    '<div class="recent-mini-card" data-focusable="true" data-zone="home-recent" data-action="hist:replay" data-param="' + i + '">' +
                        '<div class="recent-type">' + Nexus.DOM.escape(String(h.type || 'media').toUpperCase()) + '</div>' +
                        '<div class="recent-title">' + Nexus.DOM.escape(h.title) + '</div>' +
                        '<div class="recent-sub">' + Nexus.DOM.escape(h.subtitle || '') + '</div>' +
                    '</div>'
                );
            }
            recentHtml =
                '<div class="home-section-block">' +
                    '<div class="section-heading">Недавно просмотренные</div>' +
                    '<div class="recent-strip">' + recCards.join('') + '</div>' +
                '</div>';
        }

        /* 5. Remote Color Button Legend Strip */
        var bindings = st.remoteBindings || {};
        var colorHintHtml =
            '<div class="color-legend-bar">' +
                '<span class="legend-item"><i class="dot-red"></i> RED: ' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(bindings.RED || '')) + '</span>' +
                '<span class="legend-item"><i class="dot-green"></i> GREEN: ' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(bindings.GREEN || '')) + '</span>' +
                '<span class="legend-item"><i class="dot-yellow"></i> YELLOW: ' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(bindings.YELLOW || '')) + '</span>' +
                '<span class="legend-item"><i class="dot-blue"></i> BLUE: ' + Nexus.DOM.escape(Nexus.RemoteController.getActionLabel(bindings.BLUE || '')) + '</span>' +
            '</div>';

        container.innerHTML =
            '<div class="screen-wrap home-scroll scroll-pane">' +
                heroHtml +
                (favChips.length
                    ? '<div class="home-section-block"><div class="section-heading">Избранные приложения</div><div class="tabs-strip">' + favChips.join('') + '</div></div>'
                    : '') +
                '<div class="home-section-block">' +
                    '<div class="section-heading">Основные разделы NEXUS TV</div>' +
                    '<div class="apps-grid">' + appCards.join('') + '</div>' +
                '</div>' +
                recentHtml +
                colorHintHtml +
            '</div>';
    }

    var ApplicationsModule = {
        mount: function (container) {
            var st = Nexus.Storage.getState();
            var order = st.homeLayout.appOrder || [];
            var rows = [];
            var i;

            for (i = 0; i < order.length; i++) {
                var def = APP_DEFINITIONS[order[i]];
                if (!def) {
                    continue;
                }
                var fav = isFavoriteApp(def.id);
                var hid = isHiddenCard(def.id);
                rows.push(
                    '<div class="app-manager-row">' +
                        '<div class="app-mgr-info">' +
                            '<strong>' + (i + 1) + '. ' + Nexus.DOM.escape(def.title) + '</strong> — ' + Nexus.DOM.escape(def.sub) +
                            (fav ? ' <span class="status-pill pill-ok">★ В избранном</span>' : '') +
                            (hid ? ' <span class="status-pill pill-locked">Скрыт с главной</span>' : '') +
                        '</div>' +
                        '<div class="app-mgr-btns">' +
                            '<button class="tv-btn tv-btn-sm tv-btn-primary" data-focusable="true" data-zone="apps-mgr" data-action="open:' + def.id + '">Открыть</button>' +
                            '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="apps-mgr" data-action="apps:up" data-param="' + def.id + '">▲ Выше</button>' +
                            '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="apps-mgr" data-action="apps:down" data-param="' + def.id + '">▼ Ниже</button>' +
                            '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="apps-mgr" data-action="apps:fav" data-param="' + def.id + '">' + (fav ? 'Убрать ★' : '★ Избр.') + '</button>' +
                            '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="apps-mgr" data-action="apps:hide" data-param="' + def.id + '">' + (hid ? 'Показать' : 'Скрыть') + '</button>' +
                        '</div>' +
                    '</div>'
                );
            }

            container.innerHTML =
                '<div class="screen-wrap">' +
                    '<div class="screen-header-row">' +
                        '<div>' +
                            '<h1 class="screen-title">Applications — Лаунчер и настройка главного экрана</h1>' +
                            '<p class="screen-subtitle">Управление порядком разделов, избранным и карточками быстрого доступа</p>' +
                        '</div>' +
                        '<div class="screen-header-tools">' +
                            '<button class="tv-btn" data-focusable="true" data-zone="apps-top" data-action="apps:toggle-hero">' +
                                (st.homeLayout.showHeroLastChannel ? 'Скрыть баннер последнего канала' : 'Показать баннер последнего канала') +
                            '</button>' +
                            '<button class="tv-btn" data-focusable="true" data-zone="apps-top" data-action="apps:exit-smarthub">Выход в Samsung Smart Hub</button>' +
                            '<button class="tv-btn" data-focusable="true" data-zone="apps-top" data-action="open:home">На главную</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="scroll-pane full-pane">' + rows.join('') + '</div>' +
                '</div>';
        },
        unmount: function () {}
    };

    var HomeModule = {
        mount: function (container) {
            homeState.container = container;
            renderHome(container);
        },

        handleAction: function (action, param, currentContainer) {
            var st = Nexus.Storage.getState();

            if (action === 'home:resume-last') {
                if (st.lastChannel) {
                    Nexus.emit('command:play-last-channel', st.lastChannel);
                } else {
                    Nexus.Router.navigate('live-tv', { category: 'fta-only' });
                }
                return true;
            }
            if (action === 'home:toggle-customize') {
                homeState.customizeMode = !homeState.customizeMode;
                renderHome(homeState.container);
                Nexus.FocusManager.focusFirst(homeState.container);
                return true;
            }
            if (action === 'home:move-left') {
                moveAppInOrder(param, -1);
                renderHome(homeState.container);
                Nexus.FocusManager.focusFirst(homeState.container);
                return true;
            }
            if (action === 'home:move-right') {
                moveAppInOrder(param, 1);
                renderHome(homeState.container);
                Nexus.FocusManager.focusFirst(homeState.container);
                return true;
            }
            if (action === 'home:fav-app') {
                toggleFavoriteApp(param);
                renderHome(homeState.container);
                Nexus.FocusManager.focusFirst(homeState.container);
                return true;
            }
            if (action === 'home:hide-app') {
                toggleCardVisibility(param);
                renderHome(homeState.container);
                Nexus.FocusManager.focusFirst(homeState.container);
                return true;
            }
            if (action === 'apps:up') {
                moveAppInOrder(param, -1);
                ApplicationsModule.mount(currentContainer);
                Nexus.FocusManager.focusFirst(currentContainer);
                return true;
            }
            if (action === 'apps:down') {
                moveAppInOrder(param, 1);
                ApplicationsModule.mount(currentContainer);
                Nexus.FocusManager.focusFirst(currentContainer);
                return true;
            }
            if (action === 'apps:fav') {
                toggleFavoriteApp(param);
                ApplicationsModule.mount(currentContainer);
                Nexus.FocusManager.focusFirst(currentContainer);
                return true;
            }
            if (action === 'apps:hide') {
                toggleCardVisibility(param);
                ApplicationsModule.mount(currentContainer);
                Nexus.FocusManager.focusFirst(currentContainer);
                return true;
            }
            if (action === 'apps:toggle-hero') {
                st.homeLayout.showHeroLastChannel = !st.homeLayout.showHeroLastChannel;
                Nexus.Storage.save();
                ApplicationsModule.mount(currentContainer);
                Nexus.FocusManager.focusFirst(currentContainer);
                return true;
            }
            if (action === 'apps:exit-smarthub') {
                Nexus.OrsayBridge.exitToSmartHub();
                return true;
            }
            return false;
        },

        unmount: function () {
            homeState.container = null;
        }
    };

    Nexus.HomeModule = HomeModule;
    Nexus.AppsModule = ApplicationsModule;
})(window);
