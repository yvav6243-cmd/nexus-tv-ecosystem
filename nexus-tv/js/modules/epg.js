/* NEXUS TV - Electronic Program Guide (Multi-Day Timeline & XMLTV Parser) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var state = {
        container: null,
        dayOffset: 0, /* 0: Today, 1: Tomorrow, 2: +2 Days */
        selectedChannelId: null,
        selectedSlotIndex: 0,
        showXmltvModal: false,
        xmltvProgramsByChannel: {} /* channelId/tvgId -> [ { title, description, startTs, endTs, startText, endText } ] */
    };

    function parseXmltvTimestamp(tsStr) {
        /* XMLTV format: YYYYMMDDHHMMSS +0300 */
        var m = String(tsStr || '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
        if (!m) {
            return 0;
        }
        var d = new Date(
            parseInt(m[1], 10),
            parseInt(m[2], 10) - 1,
            parseInt(m[3], 10),
            parseInt(m[4], 10),
            parseInt(m[5], 10),
            parseInt(m[6], 10)
        );
        return d.getTime();
    }

    /* Memory-bounded ES5 XMLTV Parser (<programme start="..." stop="..." channel="...">) */
    function parseXmltvDocument(xmlText) {
        var result = {};
        var count = 0;
        var maxProgrammes = 800; /* Cap to protect Echo-P RAM */
        var regex = /<programme\s+[^>]*start="([^"]+)"[^>]*stop="([^"]+)"[^>]*channel="([^"]+)"[^>]*>([\s\S]*?)<\/programme>/gi;
        var match;

        while ((match = regex.exec(xmlText)) !== null && count < maxProgrammes) {
            var startTs = parseXmltvTimestamp(match[1]);
            var endTs = parseXmltvTimestamp(match[2]);
            var chKey = match[3].toLowerCase();
            var inner = match[4];
            var titleMatch = inner.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            var descMatch = inner.match(/<desc[^>]*>([\s\S]*?)<\/desc>/i);
            var title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').replace(/^\s+|\s+$/g, '') : 'Передача';
            var desc = descMatch ? descMatch[1].replace(/<[^>]+>/g, '').replace(/^\s+|\s+$/g, '') : '';

            if (startTs > 0 && endTs > startTs) {
                if (!result[chKey]) {
                    result[chKey] = [];
                }
                result[chKey].push({
                    channelId: chKey,
                    title: title,
                    description: desc || 'Описание передачи из источника XMLTV.',
                    startTs: startTs,
                    endTs: endTs,
                    startText: Nexus.Util.formatTime(new Date(startTs), false),
                    endText: Nexus.Util.formatTime(new Date(endTs), false)
                });
                count++;
            }
        }
        return { map: result, count: count };
    }

    function loadXmltvUrl(url) {
        if (!url) {
            Nexus.Util.toast('Укажите URL XMLTV-расписания', 'warn');
            return;
        }
        Nexus.Util.toast('Загрузка XMLTV расписания...', 'info');
        Nexus.Util.xhr({ method: 'GET', url: url, timeout: 10000 }, function (err, status, text) {
            if (err || !text) {
                Nexus.Util.toast('Ошибка загрузки XMLTV: ' + (err ? err.message : status), 'error');
                return;
            }
            var parsed = parseXmltvDocument(text);
            state.xmltvProgramsByChannel = parsed.map;
            Nexus.Storage.updateSettings({ epgXmltvUrl: url });
            state.showXmltvModal = false;
            Nexus.Util.toast('Загружено передач XMLTV: ' + parsed.count, 'success');
            if (state.container) {
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
            }
        });
    }

    function getChannelsForGuide() {
        var base = Nexus.Catalog.getResolvedLiveChannels();
        var playlists = Nexus.Storage.getState().iptvPlaylists || [];
        var i;
        var j;
        for (i = 0; i < playlists.length; i++) {
            var chs = playlists[i].channels || [];
            for (j = 0; j < chs.length && base.length < 45; j++) {
                base.push({
                    id: chs[j].id,
                    number: 600 + j,
                    name: chs[j].name,
                    tvgId: chs[j].tvgId || chs[j].name,
                    streamUrl: chs[j].url,
                    epgProfile: 'general'
                });
            }
        }
        return base;
    }

    function getScheduleForChannel(ch, dayOffset) {
        var key1 = String(ch.tvgId || '').toLowerCase();
        var key2 = String(ch.name || '').toLowerCase();
        var xmlSlots = (key1 && state.xmltvProgramsByChannel[key1]) || state.xmltvProgramsByChannel[key2];

        if (xmlSlots && xmlSlots.length) {
            var dStart = new Date();
            dStart.setHours(0, 0, 0, 0);
            dStart.setDate(dStart.getDate() + dayOffset);
            var dEnd = dStart.getTime() + 86400000;
            var filtered = [];
            var i;
            for (i = 0; i < xmlSlots.length; i++) {
                if (xmlSlots[i].endTs > dStart.getTime() && xmlSlots[i].startTs < dEnd) {
                    filtered.push(xmlSlots[i]);
                }
            }
            if (filtered.length) {
                return filtered;
            }
        }
        return Nexus.Catalog.generateScheduleForChannel(ch, dayOffset);
    }

    function render(container) {
        var channels = getChannelsForGuide();
        if (!state.selectedChannelId && channels.length) {
            state.selectedChannelId = channels[0].id;
        }

        var selectedChannel = channels[0] || null;
        var i;
        for (i = 0; i < channels.length; i++) {
            if (channels[i].id === state.selectedChannelId) {
                selectedChannel = channels[i];
                break;
            }
        }

        var dayLabels = ['Сегодня', 'Завтра', 'Послезавтра'];
        var dayTabs = [];
        for (i = 0; i < dayLabels.length; i++) {
            var dObj = new Date();
            dObj.setDate(dObj.getDate() + i);
            dayTabs.push(
                '<button class="tab-pill' + (state.dayOffset === i ? ' active-tab' : '') + '" data-focusable="true" data-zone="epg-days" ' +
                    'data-action="epg:day" data-param="' + i + '">' +
                    dayLabels[i] + ' (' + Nexus.Util.formatDate(dObj) + ')' +
                '</button>'
            );
        }

        var chRows = [];
        for (i = 0; i < channels.length; i++) {
            var c = channels[i];
            var curNext = Nexus.Catalog.getCurrentAndNextProgram(c);
            chRows.push(
                '<div class="channel-row' + (c.id === state.selectedChannelId ? ' is-selected' : '') + '" data-focusable="true" data-zone="epg-channels" ' +
                    'data-action="epg:select-ch" data-param="' + c.id + '">' +
                    '<span class="ch-row-num">' + c.number + '</span>' +
                    '<span class="ch-row-name">' + Nexus.DOM.escape(c.name) +
                        '<br/><small class="muted-text">Сейчас: ' + Nexus.DOM.escape(curNext.current.title) + '</small>' +
                    '</span>' +
                '</div>'
            );
        }

        var slots = selectedChannel ? getScheduleForChannel(selectedChannel, state.dayOffset) : [];
        var now = new Date().getTime();
        var slotRows = [];
        for (i = 0; i < slots.length; i++) {
            var s = slots[i];
            var isNow = (now >= s.startTs && now < s.endTs);
            slotRows.push(
                '<div class="epg-slot-card' + (isNow ? ' epg-slot-now' : '') + '" data-focusable="true" data-zone="epg-slots" ' +
                    'data-action="epg:slot-watch" data-param="' + (selectedChannel ? selectedChannel.id : '') + '">' +
                    '<div class="epg-slot-time">' + s.startText + ' – ' + s.endText + (isNow ? ' • В ЭФИРЕ' : '') + '</div>' +
                    '<div class="epg-slot-title">' + Nexus.DOM.escape(s.title) + '</div>' +
                    '<div class="epg-slot-desc">' + Nexus.DOM.escape(s.description) + '</div>' +
                '</div>'
            );
        }

        var xmlModal = '';
        if (state.showXmltvModal) {
            xmlModal =
                '<div class="panel-box">' +
                    '<h3>Подключение источника XMLTV для IPTV</h3>' +
                    '<div class="form-row">' +
                        '<label>URL файла XMLTV (.xml):</label>' +
                        '<input id="epg-xmltv-input" class="tv-input" type="text" placeholder="http://provider.local/epg.xml" value="' + Nexus.DOM.escape(Nexus.Storage.getSettings().epgXmltvUrl || '') + '" data-focusable="true" data-zone="epg-xml" />' +
                    '</div>' +
                    '<div class="detail-actions">' +
                        '<button class="tv-btn tv-btn-primary" data-focusable="true" data-zone="epg-xml" data-action="epg:xmltv-load">Загрузить расписание</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="epg-xml" data-action="epg:xmltv-usb">Чтение epg.xml с USB</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="epg-xml" data-action="epg:xmltv-close">Закрыть</button>' +
                    '</div>' +
                '</div>';
        }

        container.innerHTML =
            '<div class="screen-wrap">' +
                '<div class="screen-header-row">' +
                    '<div>' +
                        '<h1 class="screen-title">EPG — Электронная телепрограмма</h1>' +
                        '<p class="screen-subtitle">Текущие и следующие передачи, расписание на несколько дней и поддержка XMLTV</p>' +
                    '</div>' +
                    '<div class="screen-header-tools">' +
                        '<button class="tv-btn" data-focusable="true" data-zone="epg-top" data-action="epg:xmltv-open">Источник XMLTV</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="epg-top" data-action="open:live-tv">К списку Live TV</button>' +
                        '<button class="tv-btn" data-focusable="true" data-zone="epg-top" data-action="open:home">На главную</button>' +
                    '</div>' +
                '</div>' +
                '<div class="tabs-strip">' + dayTabs.join('') + '</div>' +
                xmlModal +
                '<div class="split-columns">' +
                    '<div class="col-left scroll-pane">' + chRows.join('') + '</div>' +
                    '<div class="col-right scroll-pane">' +
                        '<h3 class="pane-heading">' + Nexus.DOM.escape(selectedChannel ? ('Расписание: ' + selectedChannel.name) : 'Расписание') + '</h3>' +
                        slotRows.join('') +
                    '</div>' +
                '</div>' +
            '</div>';
    }

    var EPGModule = {
        parseXmltvDocument: parseXmltvDocument,

        mount: function (container) {
            state.container = container;
            render(container);
        },

        handleAction: function (action, param) {
            if (action === 'epg:day') {
                state.dayOffset = parseInt(param, 10) || 0;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'epg:select-ch') {
                state.selectedChannelId = param;
                render(state.container);
                var targetRow = Nexus.DOM.qs('[data-action="epg:select-ch"][data-param="' + param + '"]', state.container);
                if (targetRow) {
                    Nexus.FocusManager.setFocus(targetRow);
                }
                return true;
            }
            if (action === 'epg:slot-watch') {
                var channels = getChannelsForGuide();
                var i;
                for (i = 0; i < channels.length; i++) {
                    if (channels[i].id === param) {
                        if (channels[i].streamUrl) {
                            Nexus.MediaPlayer.play({
                                id: channels[i].id,
                                title: channels[i].name,
                                subtitle: 'Запуск из телепрограммы EPG',
                                streamUrl: channels[i].streamUrl,
                                isLive: true,
                                mediaType: channels[i].streamUrl.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4',
                                historyType: 'live',
                                channelNumber: channels[i].number
                            }, { fullscreen: true });
                        } else {
                            Nexus.Util.toast('Для просмотра этого канала подключите легальный M3U или откройте Antenna TV.', 'warn');
                        }
                        break;
                    }
                }
                return true;
            }
            if (action === 'epg:xmltv-open') {
                state.showXmltvModal = true;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'epg:xmltv-close') {
                state.showXmltvModal = false;
                render(state.container);
                Nexus.FocusManager.focusFirst(state.container);
                return true;
            }
            if (action === 'epg:xmltv-load') {
                var inp = Nexus.DOM.byId('epg-xmltv-input');
                loadXmltvUrl(inp ? inp.value.replace(/^\s+|\s+$/g, '') : '');
                return true;
            }
            if (action === 'epg:xmltv-usb') {
                var usbXml = Nexus.OrsayBridge.readUsbTextFile('epg.xml');
                if (!usbXml) {
                    Nexus.Util.toast('Файл epg.xml не найден на USB (/dtv/usb/sda1).', 'warn');
                    return true;
                }
                var parsed = parseXmltvDocument(usbXml.content);
                state.xmltvProgramsByChannel = parsed.map;
                state.showXmltvModal = false;
                Nexus.Util.toast('Импортировано программ с USB: ' + parsed.count, 'success');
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

    Nexus.EPGModule = EPGModule;
})(window);
