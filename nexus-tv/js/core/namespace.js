/* NEXUS TV - Core Namespace & ES5 Utilities (Maple WebKit 534.7 Compatible) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus || {};
    Nexus.VERSION = '1.0.0';
    Nexus.BUILD_DATE = '2026-11-28';
    Nexus.TARGET_MODEL = 'UE40ES7507U';
    Nexus.TARGET_FIRMWARE = 'T-ECPDEUC';

    var listeners = {};

    Nexus.on = function (eventName, fn) {
        if (!listeners[eventName]) {
            listeners[eventName] = [];
        }
        listeners[eventName].push(fn);
    };

    Nexus.off = function (eventName, fn) {
        var list = listeners[eventName];
        var i;
        if (!list) {
            return;
        }
        for (i = list.length - 1; i >= 0; i--) {
            if (list[i] === fn) {
                list.splice(i, 1);
            }
        }
    };

    Nexus.emit = function (eventName, payload) {
        var list = listeners[eventName];
        var i;
        var copy;
        if (!list || !list.length) {
            return;
        }
        copy = list.slice(0);
        for (i = 0; i < copy.length; i++) {
            try {
                copy[i](payload);
            } catch (err) {
                Nexus.log('ERROR', 'Event listener error [' + eventName + ']: ' + (err && err.message ? err.message : err));
            }
        }
    };

    Nexus.logs = [];
    Nexus.log = function (level, msg) {
        var entry = '[' + Nexus.Util.formatTime(new Date(), true) + '] [' + level + '] ' + msg;
        Nexus.logs.push(entry);
        if (Nexus.logs.length > 80) {
            Nexus.logs.shift();
        }
        if (window.console && typeof window.console.log === 'function') {
            window.console.log(entry);
        }
        if (typeof window.alert === 'function' && window.curWidget && level === 'ORSAY_DEBUG') {
            window.alert(entry);
        }
    };

    /* Safe DOM utilities avoiding WebKit 534.7 broken classList / modern APIs */
    Nexus.DOM = {
        byId: function (id) {
            return document.getElementById(id);
        },

        qs: function (selector, root) {
            return (root || document).querySelector(selector);
        },

        qsa: function (selector, root) {
            var nodeList = (root || document).querySelectorAll(selector);
            var arr = [];
            var i;
            if (!nodeList) {
                return arr;
            }
            for (i = 0; i < nodeList.length; i++) {
                arr.push(nodeList[i]);
            }
            return arr;
        },

        hasClass: function (el, cls) {
            if (!el || !cls) {
                return false;
            }
            var cur = ' ' + (el.className || '') + ' ';
            return cur.indexOf(' ' + cls + ' ') !== -1;
        },

        addClass: function (el, cls) {
            if (!el || !cls) {
                return;
            }
            if (!Nexus.DOM.hasClass(el, cls)) {
                el.className = el.className ? (el.className + ' ' + cls) : cls;
            }
        },

        removeClass: function (el, cls) {
            if (!el || !cls || !el.className) {
                return;
            }
            var parts = el.className.split(/\s+/);
            var out = [];
            var i;
            for (i = 0; i < parts.length; i++) {
                if (parts[i] && parts[i] !== cls) {
                    out.push(parts[i]);
                }
            }
            el.className = out.join(' ');
        },

        toggleClass: function (el, cls, force) {
            var shouldAdd = typeof force === 'boolean' ? force : !Nexus.DOM.hasClass(el, cls);
            if (shouldAdd) {
                Nexus.DOM.addClass(el, cls);
            } else {
                Nexus.DOM.removeClass(el, cls);
            }
        },

        clear: function (el) {
            if (!el) {
                return;
            }
            /* Explicitly release image src attributes before clearing to free WebKit 534 decoded bitmaps */
            var imgs = el.getElementsByTagName('img');
            var i;
            for (i = 0; i < imgs.length; i++) {
                imgs[i].onload = null;
                imgs[i].onerror = null;
                imgs[i].src = '';
            }
            while (el.firstChild) {
                el.removeChild(el.firstChild);
            }
        },

        escape: function (str) {
            if (str === null || str === undefined) {
                return '';
            }
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        closestAttr: function (el, attrName, stopEl) {
            var cur = el;
            while (cur && cur !== document && cur !== stopEl) {
                if (cur.getAttribute && cur.getAttribute(attrName) !== null) {
                    return cur;
                }
                cur = cur.parentNode;
            }
            return null;
        }
    };

    Nexus.Util = {
        pad2: function (n) {
            return n < 10 ? '0' + n : String(n);
        },

        formatTime: function (dateObj, withSeconds) {
            var d = dateObj || new Date();
            var s = Nexus.Util.pad2(d.getHours()) + ':' + Nexus.Util.pad2(d.getMinutes());
            if (withSeconds) {
                s += ':' + Nexus.Util.pad2(d.getSeconds());
            }
            return s;
        },

        formatDate: function (dateObj) {
            var d = dateObj || new Date();
            var days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
            var months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
            return days[d.getDay()] + ', ' + d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
        },

        formatDuration: function (sec) {
            var total = Math.max(0, Math.floor(Number(sec) || 0));
            var h = Math.floor(total / 3600);
            var m = Math.floor((total % 3600) / 60);
            var s = total % 60;
            if (h > 0) {
                return h + ':' + Nexus.Util.pad2(m) + ':' + Nexus.Util.pad2(s);
            }
            return Nexus.Util.pad2(m) + ':' + Nexus.Util.pad2(s);
        },

        clone: function (obj) {
            if (!obj || typeof obj !== 'object') {
                return obj;
            }
            try {
                return JSON.parse(JSON.stringify(obj));
            } catch (e) {
                return obj;
            }
        },

        extend: function (target, source) {
            var k;
            var out = target || {};
            if (!source) {
                return out;
            }
            for (k in source) {
                if (Object.prototype.hasOwnProperty.call(source, k)) {
                    out[k] = source[k];
                }
            }
            return out;
        },

        uid: function (prefix) {
            return (prefix || 'id') + '_' + (new Date().getTime()) + '_' + Math.floor(Math.random() * 10000);
        },

        /* Lightweight CRC32 checksum for local integrity checks on ES5 */
        crc32: function (str) {
            var crc = -1;
            var i;
            var j;
            var c;
            var s = String(str || '');
            for (i = 0; i < s.length; i++) {
                c = s.charCodeAt(i) & 0xff;
                crc ^= c;
                for (j = 0; j < 8; j++) {
                    if (crc & 1) {
                        crc = (crc >>> 1) ^ 0xedb88320;
                    } else {
                        crc = crc >>> 1;
                    }
                }
            }
            return ((crc ^ -1) >>> 0).toString(16);
        },

        xhr: function (options, callback) {
            var method = (options && options.method) || 'GET';
            var url = options && options.url;
            var timeoutMs = (options && options.timeout) || 8000;
            var headers = (options && options.headers) || {};
            var body = (options && options.body) || null;
            var done = false;
            var req;
            var timer;
            var h;

            function finish(err, status, responseText) {
                if (done) {
                    return;
                }
                done = true;
                if (timer) {
                    clearTimeout(timer);
                }
                callback(err, status, responseText);
            }

            if (!url) {
                finish(new Error('Missing URL'), 0, '');
                return null;
            }

            try {
                req = new XMLHttpRequest();
                req.open(method, url, true);
                for (h in headers) {
                    if (Object.prototype.hasOwnProperty.call(headers, h)) {
                        req.setRequestHeader(h, headers[h]);
                    }
                }
                req.onreadystatechange = function () {
                    if (req.readyState === 4) {
                        if (req.status >= 200 && req.status < 300) {
                            finish(null, req.status, req.responseText || '');
                        } else if (req.status === 0 && req.responseText && url.indexOf('file:') === 0) {
                            finish(null, 200, req.responseText);
                        } else {
                            finish(new Error('HTTP ' + req.status), req.status, req.responseText || '');
                        }
                    }
                };
                req.onerror = function () {
                    finish(new Error('Network/TLS connection error'), 0, '');
                };
                timer = setTimeout(function () {
                    try {
                        req.abort();
                    } catch (e) {}
                    finish(new Error('Timeout (' + timeoutMs + 'ms)'), 0, '');
                }, timeoutMs);
                req.send(body);
                return req;
            } catch (ex) {
                finish(ex, 0, '');
                return null;
            }
        },

        toastTimer: null,
        toast: function (message, kind) {
            var el = Nexus.DOM.byId('nexus-toast');
            if (!el) {
                return;
            }
            el.className = 'nexus-toast visible ' + (kind ? 'toast-' + kind : 'toast-info');
            el.innerHTML = Nexus.DOM.escape(message);
            if (Nexus.Util.toastTimer) {
                clearTimeout(Nexus.Util.toastTimer);
            }
            Nexus.Util.toastTimer = setTimeout(function () {
                Nexus.DOM.removeClass(el, 'visible');
            }, 3200);
        }
    };

    window.Nexus = Nexus;
})(window);
