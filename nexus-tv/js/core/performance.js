/* NEXUS TV - Performance & Resource Manager (Echo-P Cortex-A9 / Mali-400 Optimization) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var activeStreamOwner = null;
    var activeStreamStopFn = null;
    var runtimeCaches = {};

    var MODE_SPECS = {
        standard: {
            id: 'standard',
            label: 'Standard Mode',
            maxGridItems: 48,
            loadImages: true,
            allowAnimations: true,
            simplifiedCards: false
        },
        low: {
            id: 'low',
            label: 'Low Performance Mode',
            maxGridItems: 30,
            loadImages: true,
            allowAnimations: false,
            simplifiedCards: false
        },
        ultra: {
            id: 'ultra',
            label: 'Ultra Low Performance Mode',
            maxGridItems: 20,
            loadImages: false, /* Zero bitmap decoding in Maple WebKit */
            allowAnimations: false,
            simplifiedCards: true
        }
    };

    var PerformanceManager = {
        init: function () {
            this.applyVisualClasses();
            Nexus.on('settings:changed', function () {
                PerformanceManager.applyVisualClasses();
            });
        },

        getEffectiveSpec: function () {
            var s = Nexus.Storage.getSettings();
            var base = MODE_SPECS[s.performanceMode] || MODE_SPECS.standard;
            return {
                id: base.id,
                label: base.label,
                maxGridItems: base.maxGridItems,
                loadImages: base.loadImages && !s.simplifiedInterface,
                allowAnimations: base.allowAnimations && !s.disableAnimations,
                simplifiedCards: base.simplifiedCards || !!s.simplifiedInterface
            };
        },

        applyVisualClasses: function () {
            var body = document.body;
            if (!body) {
                return;
            }
            var s = Nexus.Storage.getSettings();
            var spec = this.getEffectiveSpec();
            var classes = [
                'nexus-body',
                'theme-' + (s.theme || 'dark'),
                'accent-' + (s.accent || 'cyan'),
                'scale-' + (s.interfaceScale || 'normal'),
                'font-' + (s.fontSize || 'normal'),
                'card-' + (s.cardSize || 'normal'),
                'perf-' + spec.id
            ];
            if (!spec.allowAnimations) {
                classes.push('no-animations');
            }
            if (spec.simplifiedCards) {
                classes.push('simplified-ui');
            }
            body.className = classes.join(' ');
        },

        /* Guarantees NEVER running more than 1 media/tuner stream simultaneously */
        acquireStreamLock: function (ownerName, stopCallback) {
            if (activeStreamOwner && activeStreamOwner !== ownerName && typeof activeStreamStopFn === 'function') {
                try {
                    activeStreamStopFn();
                } catch (e) {
                    Nexus.log('WARN', 'Stream teardown error [' + activeStreamOwner + ']: ' + e.message);
                }
            }
            activeStreamOwner = ownerName;
            activeStreamStopFn = stopCallback || null;
        },

        releaseStreamLock: function (ownerName) {
            if (activeStreamOwner === ownerName) {
                activeStreamOwner = null;
                activeStreamStopFn = null;
            }
        },

        getActiveStreamOwner: function () {
            return activeStreamOwner;
        },

        /* Lazy-loads only visible thumbnails and skips remote images entirely in Ultra Low mode */
        hydrateLazyImages: function (rootEl) {
            var spec = this.getEffectiveSpec();
            if (!spec.loadImages) {
                return 0;
            }
            var container = rootEl || document;
            var imgs = container.querySelectorAll ? container.querySelectorAll('img[data-src]') : [];
            var loaded = 0;
            var i;
            var img;
            var src;
            var limit = spec.id === 'low' ? 12 : 24;

            for (i = 0; i < imgs.length && loaded < limit; i++) {
                img = imgs[i];
                src = img.getAttribute('data-src');
                if (src) {
                    img.removeAttribute('data-src');
                    img.onerror = (function (targetImg) {
                        return function () {
                            targetImg.style.display = 'none';
                        };
                    })(img);
                    img.src = src;
                    loaded++;
                }
            }
            return loaded;
        },

        setCache: function (namespace, key, value) {
            if (!runtimeCaches[namespace]) {
                runtimeCaches[namespace] = { keys: [], map: {} };
            }
            var bucket = runtimeCaches[namespace];
            if (!Object.prototype.hasOwnProperty.call(bucket.map, key)) {
                bucket.keys.push(key);
                if (bucket.keys.length > 25) {
                    var oldest = bucket.keys.shift();
                    delete bucket.map[oldest];
                }
            }
            bucket.map[key] = value;
        },

        getCache: function (namespace, key) {
            var bucket = runtimeCaches[namespace];
            if (!bucket) {
                return null;
            }
            return Object.prototype.hasOwnProperty.call(bucket.map, key) ? bucket.map[key] : null;
        },

        clearRuntimeCaches: function () {
            runtimeCaches = {};
            var orphanImgs = document.getElementsByTagName('img');
            var i;
            var spec = this.getEffectiveSpec();
            if (!spec.loadImages) {
                for (i = 0; i < orphanImgs.length; i++) {
                    orphanImgs[i].src = '';
                }
            }
            Nexus.log('INFO', 'Runtime memory caches purged.');
            return true;
        },

        getMetrics: function () {
            var domCount = document.getElementsByTagName('*').length;
            var imgCount = document.getElementsByTagName('img').length;
            var cacheKeys = 0;
            var k;
            for (k in runtimeCaches) {
                if (Object.prototype.hasOwnProperty.call(runtimeCaches, k)) {
                    cacheKeys += runtimeCaches[k].keys.length;
                }
            }
            var heapMB = null;
            if (window.performance && window.performance.memory && window.performance.memory.usedJSHeapSize) {
                heapMB = (window.performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
            }
            return {
                mode: this.getEffectiveSpec().label,
                domNodes: domCount,
                activeImages: imgCount,
                cachedEntries: cacheKeys,
                activeStream: activeStreamOwner || 'Нет активных потоков',
                heapMB: heapMB
            };
        }
    };

    Nexus.PerformanceManager = PerformanceManager;
})(window);
