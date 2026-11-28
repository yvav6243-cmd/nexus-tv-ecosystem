/* NEXUS TV - Screen Lifecycle Router (DOM Teardown & Memory Hygiene) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var screens = {};
    var currentScreenId = null;
    var currentParams = null;
    var historyStack = [];

    var Router = {
        register: function (screenId, controller) {
            screens[screenId] = controller;
        },

        getCurrentScreenId: function () {
            return currentScreenId;
        },

        navigate: function (screenId, params, options) {
            var opts = options || {};
            var target = screens[screenId];
            var stage = Nexus.DOM.byId('nexus-stage');

            if (!target || !stage) {
                Nexus.log('WARN', 'Unknown screen or missing stage: ' + screenId);
                return false;
            }

            if (currentScreenId === screenId && !opts.forceReload && !params) {
                return true;
            }

            /* Save focus position of outgoing screen & push to navigation stack */
            if (currentScreenId) {
                Nexus.FocusManager.rememberForScreen(currentScreenId);
                if (!opts.replace && currentScreenId !== screenId) {
                    historyStack.push({ id: currentScreenId, params: currentParams });
                    if (historyStack.length > 12) {
                        historyStack.shift();
                    }
                }
                if (screens[currentScreenId] && typeof screens[currentScreenId].unmount === 'function') {
                    try {
                        screens[currentScreenId].unmount();
                    } catch (e) {
                        Nexus.log('WARN', 'Screen unmount error [' + currentScreenId + ']: ' + e.message);
                    }
                }
            }

            /* Release previous DOM nodes & decoded image bitmaps */
            Nexus.FocusManager.setTrapRoot(null);
            Nexus.DOM.clear(stage);

            currentScreenId = screenId;
            currentParams = params || {};

            /* Persist last opened screen locally */
            if (screenId !== 'player-fullscreen') {
                Nexus.Storage.getState().lastScreen = screenId;
                Nexus.Storage.save();
            }

            target.mount(stage, currentParams);

            if (Nexus.PerformanceManager) {
                Nexus.PerformanceManager.hydrateLazyImages(stage);
            }
            Nexus.FocusManager.focusFirst(stage, opts.restoreFocus ? screenId : null);
            Nexus.emit('router:changed', { screenId: screenId, params: currentParams });
            return true;
        },

        back: function () {
            if (Nexus.MediaPlayer && Nexus.MediaPlayer.isFullscreenOverlayOpen()) {
                Nexus.MediaPlayer.exitFullscreenOverlay();
                return true;
            }
            if (historyStack.length > 0) {
                var prev = historyStack.pop();
                return this.navigate(prev.id, prev.params, { replace: true, restoreFocus: true });
            }
            if (currentScreenId !== 'home') {
                return this.navigate('home', {}, { replace: true, restoreFocus: true });
            }
            Nexus.Util.toast('Вы на главном экране NEXUS TV. Для выхода в ТВ используйте пункт в меню.', 'info');
            return false;
        }
    };

    Nexus.Router = Router;
})(window);
