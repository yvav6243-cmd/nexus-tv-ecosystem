/* NEXUS TV - IPTV Subsystem (M3U / M3U8 / HLS Parser, Playlist CRUD & USB Import) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var state = {
        container: null,
        selectedPlaylistId: 'ALL',
        selectedGroup: 'ALL',
        searchQuery: '',
        editorMode: null, /* null | 'add' | 'edit' */
        editingPlaylistId: null
    };

    /* Lightweight ES5 M3U / M3U8 Parser supporting EXTINF, group-title, tvg-id, tvg-logo, url-tvg */
    function parseM3U(rawText) {
        var lines = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        var channels = [];
        var xmltvUrl = '';
        var currentMeta = null;
        var i;
        var line;

        for (i = 0; i < lines.length; i++) {
            line = lines[i].replace(/^\s+|\s+$/g, '');
            if (!line) {
                continue;
            }
            if (line.indexOf('#EXTM3U') === 0) {
                var tvgMatch = line.match(/(?:url-tvg|x-tvg-url)="([^"]+)"/i);
                if (tvgMatch && tvgMatch[1]) {
                    xmltvUrl = tvgMatch[1];
                }
                continue;
            }
            if (line.indexOf('#EXTINF:') === 0) {
                var groupMatch = line.match(/group-title="([^"]*)"/i);
                var idMatch = line.match(/tvg-id="([^"]*)"/i);
                var logoMatch = line.match(/tvg-logo="([^"]*)"/i);
                var commaPos = line.lastIndexOf(',');
                var title = commaPos !== -1 ? line.substring(commaPos + 1).replace(/^\s+|\s+$/g, '') : 'IPTV Channel';

                currentMeta = {
                    name: title || 'IPTV Channel',
                    group: (groupMatch && groupMatch[1]) ? groupMatch[1] : 'Общие',
                    tvgId: (idMatch && idMatch[1]) ? idMatch[1] : '',
                    logo: (logoMatch && logoMatch[1]) ? logoMatch[1] : ''
                };
                continue;
            }
            if (line.indexOf('#EXTGRP:') === 0 && currentMeta) {
                currentMeta.group = line.substring(8).replace(/^\s+|\s+$/g, '') || currentMeta.group;
                continue;
            }
            if (line.charAt(0) === '#') {
                continue;
            }
            /* Stream URL line */
            if (line.indexOf('http://') === 0 || line.indexOf('https://') === 0 || line.indexOf('rtmp://') === 0 || line.indexOf('mms://') === 0) {
                channels.push({
                    id: 'iptv_' + Nexus.Util.crc32(line + '_' + channels.length),
                    name: currentMeta ? currentMeta.name : ('Поток #' + (channels.length + 1)),
                    group: currentMeta ? currentMeta.group : 'Общие',
                    tvgId: currentMeta ? currentMeta.tvgId : '',
                    logo: currentMeta ? currentMeta.logo : '',
                    url: line
                });
                currentMeta = null;
            }
        }
        return {
            channels: channels,
            xmltvUrl: xmltvUrl
        };
    }

    function getAllChannels() {
        var playlists = Nexus.Storage.getState().iptvPlaylists || [];
        var out = [];
        var p;
        var c;
        for (p = 0; p < playlists.length; p++) {
            if (state.selectedPlaylistId !== 'ALL' && playlists[p].id !== state.selectedPlaylistId) {
                continue;
            }
            var chs = playlists[p].channels || [];
            for (c = 0; c < chs.length; c++) {
                out.push({
                    id: chs[c].id,
                    name: chs[c].name,
                    group: chs[c].group || 'Общие',
                    tvgId: chs[c].tvgId || '',
                    logo: chs[c].logo || '',
                    url: chs[c].url,
                    playlistName: playlists[p].name
                });
            }
        }
        return out;
    }

    function getGroups(channels) {
        var map = {};
        var list = ['ALL', 'FAV'];
        var i;
        for (i = 0; i < channels.length; i++) {
            var g = channels[i].group || 'Общие';
            if (!map[g]) {
                map[g] = true;
                list.push(g);
            }
        }
        return list;
    }

    function playIptvChannel(ch, fullList) {
        if (!ch || !ch.url) {
            return;
        }
        Nexus.MediaPlayer.play({
            id: ch.id,
            title: ch.name,
            subtitle: 'IPTV • ' + (ch.group || ch.playlistName || 'M3U'),
            program: ch.playlistName ? ('Плейлист: ' + ch.playlistName) : '',
            streamUrl: ch.url,
            isLive: true,
            mediaType: ch.url.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4',
            historyType: 'iptv'
        }, {
            fullscreen: true,
            onChannelStep: function (dir) {
                var arr = fullList || getAllChannels();
                if (!arr.length) {
                    return;
                }
                var idx = 0;
                var i;
                var cur = Nexus.MediaPlayer.getCurrentItem();
                for (i = 0; i < arr.length; i++) {
                    if (cur && arr[i].id === cur.id) {
                        idx = i;
                        break;
                    }
                }
                var next = arr[(idx + dir + arr.length) % arr.length];
                playIptvChannel(next, arr);
            }
        });
    }

    function savePlaylistEntry(id, name, sourceUrl, rawContent) {
        var parsed = parseM3U(rawContent);
        if (!parsed.channels.length) {
            Nexus.Util.toast('В плейлисте не найдено поддерживаемых потоков M3U/M3U8.', 'error');
            return false;
        }
        var playlists = Nexus.Storage.getState().iptvPlaylists;
        var entry = {
            id: id || Nexus.Util.uid('pl'),
            name: name || ('Плейлист ' + (playlists.length + 1)),
            url: sourceUrl || '',
            updatedAt: new Date().getTime(),
            xmltvUrl: parsed.xmltvUrl || '',
            channels: parsed.channels.slice(0, 600) /* Safeguard Echo-P memory limit */
        };

        if (parsed.xmltvUrl && !Nexus.Storage.getSettings().epgXmltvUrl) {
            Nexus.Storage.updateSettings({ epgXmltvUrl: parsed.xmltvUrl });
        }

        var replaced = false;
        var i;
        for (i = 0; i < playlists.length; i++) {
            if (playlists[i].id === entry.id) {
                playlists[i] = entry;
                replaced = true;
                break;
            }
        }
        if (!replaced) {
            playlists.push(entry);
        }
        Nexus.Storage.save();
        Nexus.Util.toast('Плейлист «' + entry.name + '» сохранён (' + entry.channels.length + ' каналов)', 'success');
        return true;
    }

    function fetchAndSaveUrlPlaylist(editId, name, url) {
        Nexus.Util.toast('Загрузка M3U/M3U8 плейлиста...', 'info');
        Nexus.Util.xhr({ method: 'GET', url: url, timeout: 10000 }, function (err, status, body) {
            if (err || !body) {
                Nexus.Util.toast('Не удалось загрузить плейлист (' + (err ? err.message : status) + '). Проверьте URL или TLS.', 'error');
                return;
            }
            if (savePlaylistEntry(editId, name, url, body)) {
                state.editorMode = null;
                state.editingPlaylistId = null;
                if (state.container) {
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                }
            }
        });
    }

    function renderEditorPanel() {
        var playlists = Nexus.Storage.getState().iptvPlaylists || [];
        var existing = null;
        var i;
        if (state.editorMode === 'edit' && state.editingPlaylistId) {
            for (i = 0; i < playlists.length; i++) {
                if (playlists[i].id === state.editingPlaylistId) {
                    existing = playlists[i];
                    break;
                }
            }
        }

        return (
            '<div class="panel-box">' +
                '<h3>' + (existing ? 'Редактирование плейлиста' : 'Добавление легального IPTV-плейлиста (M3U / M3U8)') + '</h3>' +
                '<div class="form-row">' +
                    '<label>Название плейлиста:</label>' +
                    '<input id="iptv-in-name" class="tv-input" type="text" value="' + Nexus.DOM.escape(existing ? existing.name : 'Мой провайдер IPTV') + '" data-focusable="true" data-zone="iptv-form" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>URL плейлиста (.m3u / .m3u8 по HTTP/HTTPS):</label>' +
                    '<input id="iptv-in-url" class="tv-input" type="text" placeholder="http://provider.local/playlist.m3u" value="' + Nexus.DOM.escape(existing ? existing.url : '') + '" data-focusable="true" data-zone="iptv-form" />' +
                '</div>' +
                '<div class="form-row">' +
                    '<label>Или вставьте содержимое #EXTM3U напрямую:</label>' +
                    '<textarea id="iptv-in-raw" class="tv-textarea" rows="4" placeholder="#EXTM3U&#10;#EXTINF:-1 group-title=&quot;News&quot;,Channel Name&#10;http://example.com/live/stream.m3u8" data-focusable="true" data-zone="iptv-form"></textarea>' +
                '</div>' +
                '<div class="detail-actions">' +
                    '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="iptv-form" data-action="iptv:save-form">Сохранить плейлист</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="iptv-form" data-action="iptv:usb-import">Импорт playlist.m3u с USB (/dtv/usb)</button>' +
                    '<button class="tv-btn" data-focusable="true" data-zone="iptv-form" data-action="iptv:cancel-form">Отмена</button>' +
                '</div>' +
            '</div>'
        );
    }

    function render(container) {
        var playlists = Nexus.Storage.getState().iptvPlaylists || [];
        var allCh = getAllChannels();
        var groups = getGroups(allCh);
        var q = state.searchQuery.toLowerCase();
        var filtered = [];
        var i;

        for (i = 0; i < allCh.length; i++) {
            if (state.selectedGroup === 'FAV') {
                if (!Nexus.Storage.isFavorite('channels', allCh[i].id)) {
                    continue;
                }
            } else if (state.selectedGroup !== 'ALL' && allCh[i].group !== state.selectedGroup) {
                continue;
            }
            if (q && allCh[i].name.toLowerCase().indexOf(q) === -1) {
                continue;
            }
            filtered.push(allCh[i]);
        }

        var plPills = [
            '<button class="tab-pill' + (state.selectedPlaylistId === 'ALL' ? ' active-tab' : '') + '" data-focusable="true" data-zone="iptv-pls" data-action="iptv:select-pl" data-param="ALL">Все плейлисты (' + playlists.length + ')</button>'
        ];
        for (i = 0; i < playlists.length; i++) {
            var activePl = state.selectedPlaylistId === playlists[i].id ? ' active-tab' : '';
            plPills.push(
                '<button class="tab-pill' + activePl + '" data-focusable="true" data-zone="iptv-pls" data-action="iptv:select-pl" data-param="' + playlists[i].id + '">' +
                    Nexus.DOM.escape(playlists[i].name) + ' (' + playlists[i].channels.length + ')' +
                '</button>'
            );
        }

        var grpPills = [];
        for (i = 0; i < groups.length && i < 12; i++) {
            var gLabel = groups[i] === 'ALL' ? 'Все категории' : (groups[i] === 'FAV' ? '★ Избранное' : groups[i]);
            var activeG = state.selectedGroup === groups[i] ? ' active-tab' : '';
            grpPills.push(
                '<button class="tab-pill' + activeG + '" data-focusable="true" data-zone="iptv-grps" data-action="iptv:select-grp" data-param="' + Nexus.DOM.escape(groups[i]) + '">' +
                    Nexus.DOM.escape(gLabel) +
                '</button>'
            );
        }

        var maxItems = Nexus.PerformanceManager.getEffectiveSpec().maxGridItems * 2;
        var listHtml = [];
        if (!playlists.length && !state.editorMode) {
            listHtml.push(
                '<div class="empty-box">' +
                    '<strong>Пользовательские IPTV-плейлисты ещё не добавлены.</strong><br/><br/>' +
                    'Согласно правилам безопасности NEXUS TV, сторонние или неизвестные плейлисты не загружаются автоматически.<br/>' +
                    'Нажмите <b>«+ Добавить плейлист»</b>, чтобы подключить легальный M3U/M3U8 вашего интернет-провайдера или загрузить <code>playlist.m3u</code> с USB-флешки.' +
                '</div>'
            );
        } else if (!filtered.length) {
            listHtml.push('<div class="empty-box">Нет каналов по выбранному фильтру.</div>');
        } else {
            for (i = 0; i < filtered.length && i < maxItems; i++) {
                var item = filtered[i];
                var fav = Nexus.Storage.isFavorite('channels', item.id);
                listHtml.push(
                    '<div class="channel-row" data-focusable="true" data-zone="iptv-list" data-action="iptv:play" data-param="' + item.id + '">' +
                        '<span class="ch-row-num">' + (i + 1) + '</span>' +
                        '<span class="ch-row-dot dot-live"></span>' +
                        '<span class="ch-row-name">' + Nexus.DOM.escape(item.name) + ' <small>• ' + Nexus.DOM.escape(item.group) + '</small></span>' +
                        '<span class="ch-row-tag">' + (fav ? '★ ' : '') + (item.url.indexOf('.m3u8') !== -1 ? 'HLS' : 'STREAM') + '</span>' +
                    '</div>' +
                    '<div class="inline-row-tools">' +
                        '<button class="tv-btn tv-btn-sm" data-focusable="true" data-zone="iptv-list" data-action="iptv:fav" data-param="' + item.id + '">' +
                            (fav ? 'Убрать ★' : 'В избранное ★') +
                        '</button>' +
                    '</div>'
                );
            }
        }

        var managePlHtml = '';
        if (state.selectedPlaylistId !== 'ALL') {
            managePlHtml =
                '<button class="tv-btn" data-focusable="true" data-zone="iptv-top" data-action="iptv:edit-pl" data-param="' + state.selectedPlaylistId + '">Изменить</button>' +
                '<button class="tv-btn tv-btn-danger" data-focusable="true" data-zone="iptv-top" data-action="iptv:delete-pl" data-param="' + state.selectedPlaylistId + '">Удалить плейлист</button>';
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">IPTV — Интернет-телевидение (M3U / M3U8 / HLS)</h1>' +
                        '<p class="screen-subtitle">Управление вашими легальными плейлистами с автопереподключением и поддержкой аппаратного HLS</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<input id="iptv-search" class="tv-input" type="text" placeholder="Поиск в плейлистах..." value="' + Nexus.DOM.escape(state.searchQuery) + '" data-focusable="true" data-zone="iptv-top" />' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="iptv-top" data-action="iptv:open-add">+ Добавить плейлист</button>' +
                        managePlHtml +
                        '<button class="tv-btn" data-focusable="true" data-zone="iptv-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                '<div class="tabs-strip">' + plPills.join('') + '</div>' +
                (allCh.length ? '<div class="tabs-strip">' + grpPills.join('') + '</div>' : '') +
                (state.editorMode ? renderEditorPanel() : '') +
                '<div class="scroll-pane full-pane">' + listHtml.join('') + '</div>' +
            '</div>';

        var sInput = Nexus.DOM.byId('iptv-search');
        if (sInput) {
            sInput.oninput = function () {
                state.searchQuery = sInput.value || '';
                render(state.container);
                var restored = Nexus.DOM.byId('iptv-search');
                if (restored) {
                    Nexus.FocusManager.setFocus(restored);
                }
            };
        }
    }

    var IPTVModule = {
        parseM3U: parseM3U,

        mount: function (container) {
            state.container = container;
            state.editorMode = null;
            render(container);
        },

        handleAction: function (action, param) {
            var playlists = Nexus.Storage.getState().iptvPlaylists;
            var i;

            if (action === 'iptv:open-add') {
                state.editorMode = 'add';
                state.editingPlaylistId = null;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:edit-pl') {
                state.editorMode = 'edit';
                state.editingPlaylistId = param;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:cancel-form') {
                state.editorMode = null;
                state.editingPlaylistId = null;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:save-form') {
                var nameVal = ((Nexus.DOM.byId('iptv-in-name') || {}).value || '').replace(/^\s+|\s+$/g, '') || 'Плейлист M3U';
                var urlVal = ((Nexus.DOM.byId('iptv-in-url') || {}).value || '').replace(/^\s+|\s+$/g, '');
                var rawVal = ((Nexus.DOM.byId('iptv-in-raw') || {}).value || '').replace(/^\s+|\s+$/g, '');

                if (rawVal) {
                    if (savePlaylistEntry(state.editingPlaylistId, nameVal, urlVal, rawVal)) {
                        state.editorMode = null;
                        state.editingPlaylistId = null;
                        render(state.container);
                        Nexus.FocusManager.focusFirst(state.container);
                    }
                } else if (urlVal) {
                    fetchAndSaveUrlPlaylist(state.editingPlaylistId, nameVal, urlVal);
                } else {
                    Nexus.Util.toast('Укажите URL плейлиста или вставьте текст #EXTM3U.', 'warn');
                }
                return true;
            }
            if (action === 'iptv:usb-import') {
                var usbFile = Nexus.OrsayBridge.readUsbTextFile('playlist.m3u') || Nexus.OrsayBridge.readUsbTextFile('playlist.m3u8');
                if (!usbFile) {
                    Nexus.Util.toast('Файл playlist.m3u не найден на USB (/dtv/usb/sda1). Требуется ТВ Samsung Orsay и FAT32-накопитель.', 'warn');
                    return true;
                }
                if (savePlaylistEntry(null, 'USB Playlist', usbFile.path, usbFile.content)) {
                    state.editorMode = null;
                    render(state.container);
                    Nexus.FocusManager.focusFirst(state.container);
                }
                return true;
            }
            if (action === 'iptv:delete-pl') {
                for (i = playlists.length - 1; i >= 0; i--) {
                    if (playlists[i].id === param) {
                        playlists.splice(i, 1);
                        break;
                    }
                }
                state.selectedPlaylistId = 'ALL';
                Nexus.Storage.save();
                Nexus.Util.toast('Плейлист удалён', 'info');
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:select-pl') {
                state.selectedPlaylistId = param || 'ALL';
                state.selectedGroup = 'ALL';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:select-grp') {
                state.selectedGroup = param || 'ALL';
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'iptv:play') {
                var all = getAllChannels();
                for (i = 0; i < all.length; i++) {
                    if (all[i].id === param) {
                        playIptvChannel(all[i], all);
                        break;
                    }
                }
                return true;
            }
            if (action === 'iptv:fav') {
                var allForFav = getAllChannels();
                for (i = 0; i < allForFav.length; i++) {
                    if (allForFav[i].id === param) {
                        var added = Nexus.Storage.toggleFavorite('channels', {
                            id: allForFav[i].id,
                            title: allForFav[i].name,
                            streamUrl: allForFav[i].url,
                            type: 'iptv'
                        });
                        Nexus.Util.toast(added ? 'Добавлено в Избранное' : 'Убрано из Избранного', 'success');
                        break;
                    }
                }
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

    Nexus.IPTVModule = IPTVModule;
})(window);
