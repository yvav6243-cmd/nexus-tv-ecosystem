/* NEXUS TV - Internet Radio Module (Low-CPU Audio Pipeline & Custom Stations) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var CATEGORIES = [
        { id: 'all', label: 'Все станции' },
        { id: 'ambient', label: 'Ambient & Chill' },
        { id: 'jazz', label: 'Jazz' },
        { id: 'classical', label: 'Classical' },
        { id: 'electronic', label: 'Electronic' },
        { id: 'pop', label: 'Vocals & Pop' },
        { id: 'custom', label: 'Мои станции' },
        { id: 'favorites', label: '★ Избранное' }
    ];

    var state = {
        container: null,
        category: 'all',
        searchQuery: '',
        showAddForm: false,
        activeStationId: null
    };

    function getAllStations() {
        var base = Nexus.Catalog.getBaseRadioStations();
        var custom = Nexus.Storage.getState().customRadioStations || [];
        return base.concat(custom);
    }

    function getFilteredStations() {
        var all = getAllStations();
        var q = state.searchQuery.toLowerCase();
        var out = [];
        var i;
        for (i = 0; i < all.length; i++) {
            var st = all[i];
            if (state.category === 'favorites') {
                if (!Nexus.Storage.isFavorite('radio', st.id)) {
                    continue;
                }
            } else if (state.category !== 'all' && st.category !== state.category) {
                continue;
            }
            if (q && st.name.toLowerCase().indexOf(q) === -1 && String(st.program || '').toLowerCase().indexOf(q) === -1) {
                continue;
            }
            out.push(st);
        }
        return out;
    }

    function playStation(st) {
        if (!st || !st.streamUrl) {
            return;
        }
        state.activeStationId = st.id;
        Nexus.MediaPlayer.play({
            id: st.id,
            title: st.name,
            subtitle: 'Интернет-радио',
            program: st.program || 'Аудиопоток в реальном времени',
            streamUrl: st.streamUrl,
            isLive: true,
            mediaType: 'audio',
            historyType: 'radio',
            keepPlayingInBackground: true
        }, {
            fullscreen: false
        });
        Nexus.Util.toast('Радио в эфире: ' + st.name, 'success');
        if (state.container) {
            render(state.container);
            Nexus.FocusManager.focusFirst(state.container);
        }
    }

    function render(container) {
        var stations = getFilteredStations();
        var curPlaying = Nexus.MediaPlayer.isActive() ? Nexus.MediaPlayer.getCurrentItem() : null;
        var catHtml = [];
        var i;

        for (i = 0; i < CATEGORIES.length; i++) {
            var cls = CATEGORIES[i].id === state.category ? ' active-tab' : '';
            catHtml.push(
                '<button class="tab-pill' + cls + '" data-focusable="true" data-zone="rad-cats" ' +
                    'data-action="radio:cat" data-param="' + CATEGORIES[i].id + '">' +
                    Nexus.DOM.escape(CATEGORIES[i].label) +
                '</button>'
            );
        }

        var cards = [];
        if (!stations.length) {
            cards.push('<div class="empty-box">Станции не найдены. Вы можете добавить собственную радиостанцию по кнопке выше.</div>');
        } else {
            for (i = 0; i < stations.length; i++) {
                var s = stations[i];
                var isPlaying = curPlaying && curPlaying.id === s.id;
                var isFav = Nexus.Storage.isFavorite('radio', s.id);
                cards.push(
                    '<div class="media-card radio-card' + (isPlaying ? ' card-playing' : '') + '" data-focusable="true" data-zone="rad-grid" data-action="radio:play" data-param="' + s.id + '">' +
                        '<div class="card-badge-row">' +
                            '<span class="card-pill">' + (isPlaying ? '● В ЭФИРЕ' : 'RADIO') + '</span>' +
                            '<span class="card-fav">' + (isFav ? '★' : '') + '</span>' +
                        '</div>' +
                        '<div class="card-title">' + Nexus.DOM.escape(s.name) + '</div>' +
                        '<div class="card-sub">' + Nexus.DOM.escape(s.program || 'Прямой аудиопоток') + '</div>' +
                    '</div>' +
                    '<div class="inline-row-tools">' +
                        '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="rad-grid" data-action="radio:fav" data-param="' + s.id + '">' +
                            (isFav ? 'Убрать ★' : '★ В избранное') +
                        '</button>' +
                        (s.isCustom
                            ? '<button class="tv-btn tv-btn-sm tv-btn-danger" data-focusable="true" data-zone="rad-grid" data-action="radio:delete" data-param="' + s.id + '">Удалить</button>'
                            : '') +
                    '</div>'
                );
            }
        }

        var nowBar = '';
        if (curPlaying && curPlaying.historyType === 'radio') {
            nowBar =
                '<div class="now-playing-strip">' +
                    '<div><strong>Сейчас играет:</strong> ' + Nexus.DOM.escape(curPlaying.title) + ' — ' + Nexus.DOM.escape(curPlaying.program || '') + '</div>' +
                    '<button class="tv-btn tv-btn-sm tv-btn-danger" data-focusable="true" data-zone="rad-now" data-action="radio:stop">■ Остановить</button>' +
                '</div>';
        }

        var addHtml = '';
        if (state.showAddForm) {
            addHtml =
                '<div class="panel-box">' +
                    '<h3>Добавить радиостанцию</h3>' +
                    '<div class="form-row">' +
                        '<label>Название станции:</label>' +
                        '<input id="rad-in-name" class="tv-input" type="text" placeholder="Моя радиостанция" data-focusable="true" data-zone="rad-form" />' +
                    '</div>' +
                    '<div class="form-row">' +
                        '<label>URL потока (MP3 / AAC / HLS M3U8):</label>' +
                        '<input id="rad-in-url" class="tv-input" type="text" placeholder="http://stream.example.com/live.mp3" data-focusable="true" data-zone="rad-form" />' +
                    '</div>' +
                    '<div class="form-row">' +
                        '<label>Описание / Жанр:</label>' +
                        '<input id="rad-in-prog" class="tv-input" type="text" placeholder="Новости / Музыка 128 kbps" data-focusable="true" data-zone="rad-form" />' +
                    '</div>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="rad-form" data-action="radio:save-custom">Сохранить</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="rad-form" data-action="radio:cancel-custom">Отмена</button>' +
                    '</div>' +
                '</div>';
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">Radio — Интернет-радиостанции</h1>' +
                        '<p class="screen-subtitle">Лёгкий аудиорежим без нагрузки на графический процессор Mali-400</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<input id="rad-search" class="tv-input" type="text" placeholder="Поиск станции..." value="' + Nexus.DOM.escape(state.searchQuery) + '" data-focusable="true" data-zone="rad-top" />' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="rad-top" data-action="radio:open-add">+ Своя станция</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="rad-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                nowBar +
                '<div class="tabs-strip">' + catHtml.join('') + '</div>' +
                addHtml +
                '<div class="scroll-pane full-pane"><div class="cards-grid">' + cards.join('') + '</div></div>' +
            '</div>';

        var sInput = Nexus.DOM.byId('rad-search');
        if (sInput) {
            sInput.oninput = function () {
                state.searchQuery = sInput.value || '';
                render(state.container);
                var el = Nexus.DOM.byId('rad-search');
                if (el) {
                    Nexus.FocusManager.setFocus(el);
                }
            };
        }
    }

    var RadioModule = {
        mount: function (container) {
            state.container = container;
            state.showAddForm = false;
            render(container);
        },

        handleAction: function (action, param) {
            var all = getAllStations();
            var i;

            if (action === 'radio:cat') {
                state.category = param || 'all';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:play') {
                for (i = 0; i < all.length; i++) {
                    if (all[i].id === param) {
                        playStation(all[i]);
                        break;
                    }
                }
                return true;
            }
            if (action === 'radio:stop') {
                Nexus.MediaPlayer.stop();
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:fav') {
                var added = Nexus.Storage.toggleFavorite('radio', param);
                Nexus.Util.toast(added ? 'Станция добавлена в Избранное' : 'Станция удалена из Избранного', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:open-add') {
                state.showAddForm = true;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:cancel-custom') {
                state.showAddForm = false;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:save-custom') {
                var name = ((Nexus.DOM.byId('rad-in-name') || {}).value || '').replace(/^\s+|\s+$/g, '');
                var url = ((Nexus.DOM.byId('rad-in-url') || {}).value || '').replace(/^\s+|\s+$/g, '');
                var prog = ((Nexus.DOM.byId('rad-in-prog') || {}).value || '').replace(/^\s+|\s+$/g, '') || 'Пользовательский поток';

                if (!name || !url) {
                    Nexus.Util.toast('Укажите название станции и URL аудиопотока.', 'warn');
                    return true;
                }
                Nexus.Storage.getState().customRadioStations.push({
                    id: Nexus.Util.uid('cust_rad'),
                    name: name,
                    category: 'custom',
                    program: prog,
                    streamUrl: url,
                    isCustom: true
                });
                Nexus.Storage.save();
                state.showAddForm = false;
                state.category = 'custom';
                Nexus.Util.toast('Радиостанция добавлена', 'success');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'radio:delete') {
                var custom = Nexus.Storage.getState().customRadioStations;
                for (i = custom.length - 1; i >= 0; i--) {
                    if (custom[i].id === param) {
                        custom.splice(i, 1);
                        break;
                    }
                }
                Nexus.Storage.save();
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            return false;
        },

        unmount: function () {
            state.container = null;
        }
    };

    Nexus.RadioModule = RadioModule;
})(window);
