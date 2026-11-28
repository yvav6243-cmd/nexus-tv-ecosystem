/* NEXUS TV - Main System Coordinator & Bootstrapper (Samsung UE40ES7507U Orsay) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;
    var clockTimer = null;

    function updateTopStatusBar() {
        var now = new Date();
        var timeEl = Nexus.DOM.byId('nexus-clock-time');
        var dateEl = Nexus.DOM.byId('nexus-clock-date');
        var netEl = Nexus.DOM.byId('nexus-net-badge');
        var envEl = Nexus.DOM.byId('nexus-env-badge');

        if (timeEl) {
            timeEl.innerHTML = Nexus.Util.formatTime(now, false);
        }
        if (dateEl) {
            dateEl.innerHTML = Nexus.Util.formatDate(now);
        }
        if (netEl) {
            var net = Nexus.OrsayBridge.getNetworkStatus();
            netEl.className = 'top-pill ' + (net.online ? 'net-online' : 'net-offline');
            netEl.innerHTML = net.online ? ('● ' + Nexus.DOM.escape(net.type)) : '○ Офлайн';
        }
        if (envEl) {
            var env = Nexus.OrsayBridge.getEnvironment();
            envEl.innerHTML = env === 'ORSAY_HARDWARE' ? 'UE40ES7507U ORSAY' : (env === 'ORSAY_EMULATOR' ? 'ORSAY SDK' : 'SIMULATOR');
        }
    }

    function wireGlobalActions() {
        Nexus.on('ui:action', function (ev) {
            var action = ev.action;
            var param = ev.param;
            var stage = Nexus.DOM.byId('nexus-stage');

            if (action.indexOf('open:') === 0) {
                Nexus.Router.navigate(action.substring(5));
                return;
            }
            if (action === 'sim:key') {
                Nexus.RemoteController.dispatchSymbolicKey(param, 0);
                return;
            }
            if (action === 'sim:toggle-bar') {
                var bar = Nexus.DOM.byId('nexus-sim-remote');
                if (bar) {
                    Nexus.DOM.toggleClass(bar, 'collapsed');
                }
                return;
            }

            if (Nexus.HomeModule.handleAction(action, param, stage)) { return; }
            if (Nexus.LiveTVModule.handleAction(action, param)) { return; }
            if (Nexus.AntennaTVModule.handleAction(action, param)) { return; }
            if (Nexus.IPTVModule.handleAction(action, param)) { return; }
            if (Nexus.RadioModule.handleAction(action, param)) { return; }
            if (Nexus.EPGModule.handleAction(action, param)) { return; }
            if (Nexus.YouTubeModule.handleAction(action, param)) { return; }
            if (Nexus.SettingsModule.handleAction(action, param)) { return; }
            if (Nexus.AuxActionHandler(action, param, stage)) { return; }
        });

        Nexus.on('command:play-last-channel', function (last) {
            if (!last) {
                return;
            }
            if (last.type === 'antenna') {
                Nexus.Router.navigate('antenna-tv');
                return;
            }
            if (last.streamUrl) {
                Nexus.MediaPlayer.play({
                    id: last.id,
                    title: last.title,
                    subtitle: last.subtitle || 'Последний канал',
                    streamUrl: last.streamUrl,
                    isLive: true,
                    mediaType: last.streamUrl.indexOf('.m3u8') !== -1 ? 'hls' : 'mp4',
                    historyType: last.type || 'live',
                    channelNumber: last.channelNumber || null
                }, { fullscreen: true });
            }
        });

        Nexus.on('network:status', function () {
            updateTopStatusBar();
        });
    }

    Nexus.App = {
        boot: function () {
            Nexus.Storage.init();
            Nexus.OrsayBridge.init();
            Nexus.PerformanceManager.init();
            Nexus.FocusManager.init();
            Nexus.RemoteController.init();
            Nexus.MediaPlayer.init();

            /* Register all independent modular screens */
            Nexus.Router.register('home', Nexus.HomeModule);
            Nexus.Router.register('applications', Nexus.AppsModule);
            Nexus.Router.register('live-tv', Nexus.LiveTVModule);
            Nexus.Router.register('antenna-tv', Nexus.AntennaTVModule);
            Nexus.Router.register('iptv', Nexus.IPTVModule);
            Nexus.Router.register('radio', Nexus.RadioModule);
            Nexus.Router.register('epg', Nexus.EPGModule);
            Nexus.Router.register('youtube', Nexus.YouTubeModule);
            Nexus.Router.register('movies', Nexus.MoviesModule);
            Nexus.Router.register('series', Nexus.SeriesModule);
            Nexus.Router.register('favorites', Nexus.FavoritesModule);
            Nexus.Router.register('history', Nexus.HistoryModule);
            Nexus.Router.register('browser', Nexus.BrowserModule);
            Nexus.Router.register('settings', Nexus.SettingsModule);

            wireGlobalActions();
            updateTopStatusBar();

            /* Hide virtual test remote strip automatically when running on real Samsung Orsay TV */
            var simBar = Nexus.DOM.byId('nexus-sim-remote');
            if (simBar && Nexus.OrsayBridge.getEnvironment() === 'ORSAY_HARDWARE') {
                simBar.style.display = 'none';
            }

            /* Low-overhead 30-second clock tick (no requestAnimationFrame or fast polling loops) */
            if (clockTimer) {
                clearInterval(clockTimer);
            }
            clockTimer = setInterval(updateTopStatusBar, 30000);

            /* Restore last opened screen or default to Home */
            var startScreen = Nexus.Storage.getState().lastScreen || 'home';
            if (!Nexus.Router.navigate(startScreen)) {
                Nexus.Router.navigate('home');
            }
            Nexus.log('INFO', 'NEXUS TV v' + Nexus.VERSION + ' booted cleanly.');
        }
    };

    window.onload = function () {
        Nexus.App.boot();
    };

    window.onunload = function () {
        if (clockTimer) {
            clearInterval(clockTimer);
        }
        Nexus.OrsayBridge.closeTunerWindow();
        Nexus.MediaPlayer.stop();
        Nexus.Storage.save();
    };
})(window);
