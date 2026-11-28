/* NEXUS TV - Spatial 2D D-Pad Focus Manager (10-Foot TV UI) */
(function (window) {
    'use strict';

    var Nexus = window.Nexus;

    var currentEl = null;
    var trapRootEl = null;
    var savedFocusByScreen = {};

    function isVisibleFocusable(el) {
        if (!el || el.disabled || el.getAttribute('data-disabled') === 'true') {
            return false;
        }
        if (el.offsetWidth <= 0 && el.offsetHeight <= 0) {
            return false;
        }
        return true;
    }

    function getScopeRoot() {
        if (trapRootEl && trapRootEl.parentNode) {
            return trapRootEl;
        }
        return document;
    }

    function collectFocusables(root) {
        var nodes = Nexus.DOM.qsa('[data-focusable="true"]', root || getScopeRoot());
        var out = [];
        var i;
        for (i = 0; i < nodes.length; i++) {
            if (isVisibleFocusable(nodes[i])) {
                out.push(nodes[i]);
            }
        }
        return out;
    }

    function ensureVisibleInScrollParent(el) {
        var parent = el ? el.parentNode : null;
        var elTop;
        var elBottom;
        var viewTop;
        var viewBottom;
        var pad = 36;

        while (parent && parent !== document.body && parent !== document.documentElement) {
            if (parent.scrollHeight > parent.clientHeight + 8) {
                elTop = el.offsetTop - parent.offsetTop;
                elBottom = elTop + el.offsetHeight;
                viewTop = parent.scrollTop;
                viewBottom = viewTop + parent.clientHeight;

                if (elTop - pad < viewTop) {
                    parent.scrollTop = Math.max(0, elTop - pad);
                } else if (elBottom + pad > viewBottom) {
                    parent.scrollTop = elBottom - parent.clientHeight + pad;
                }
                break;
            }
            parent = parent.parentNode;
        }
    }

    var FocusManager = {
        init: function () {
            /* Delegate mouse/pointer click and hover for SDK/Desktop testing alongside IR remote */
            document.addEventListener('click', function (e) {
                var target = Nexus.DOM.closestAttr(e.target || e.srcElement, 'data-focusable');
                if (target && isVisibleFocusable(target)) {
                    FocusManager.setFocus(target);
                    FocusManager.activateCurrent();
                }
            }, false);
        },

        setTrapRoot: function (el) {
            trapRootEl = el || null;
        },

        getCurrent: function () {
            return currentEl;
        },

        rememberForScreen: function (screenId) {
            if (screenId && currentEl && currentEl.id) {
                savedFocusByScreen[screenId] = currentEl.id;
            }
        },

        focusFirst: function (root, preferredScreenId) {
            if (preferredScreenId && savedFocusByScreen[preferredScreenId]) {
                var remembered = Nexus.DOM.byId(savedFocusByScreen[preferredScreenId]);
                if (remembered && isVisibleFocusable(remembered)) {
                    return this.setFocus(remembered);
                }
            }
            var def = Nexus.DOM.qs('[data-focusable="true"][data-default-focus="true"]', root || getScopeRoot());
            if (def && isVisibleFocusable(def)) {
                return this.setFocus(def);
            }
            var list = collectFocusables(root);
            if (list.length > 0) {
                return this.setFocus(list[0]);
            }
            currentEl = null;
            return null;
        },

        setFocus: function (el) {
            if (!el || !isVisibleFocusable(el)) {
                return null;
            }
            if (currentEl && currentEl !== el) {
                Nexus.DOM.removeClass(currentEl, 'is-focused');
            }
            currentEl = el;
            Nexus.DOM.addClass(currentEl, 'is-focused');

            var tag = (el.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
                try {
                    el.focus();
                } catch (e) {}
            } else if (document.activeElement && document.activeElement !== document.body) {
                try {
                    document.activeElement.blur();
                } catch (e2) {}
            }

            ensureVisibleInScrollParent(currentEl);
            if (Nexus.PerformanceManager) {
                Nexus.PerformanceManager.hydrateLazyImages(currentEl.parentNode || document);
            }
            Nexus.emit('focus:changed', currentEl);
            return currentEl;
        },

        /* Spatial 2D nearest-neighbor D-Pad movement with strong alignment weighting */
        move: function (direction) {
            var candidates = collectFocusables();
            if (!candidates.length) {
                return null;
            }
            if (!currentEl || !currentEl.parentNode || !isVisibleFocusable(currentEl)) {
                return this.setFocus(candidates[0]);
            }

            /* Explicit directional override attribute if defined (e.g. data-nav-left="#sidebar") */
            var explicitSelector = currentEl.getAttribute('data-nav-' + direction);
            if (explicitSelector) {
                var explicitTarget = Nexus.DOM.qs(explicitSelector, getScopeRoot());
                if (explicitTarget) {
                    if (explicitTarget.getAttribute('data-focusable') === 'true' && isVisibleFocusable(explicitTarget)) {
                        return this.setFocus(explicitTarget);
                    }
                    var inner = collectFocusables(explicitTarget);
                    if (inner.length) {
                        return this.setFocus(inner[0]);
                    }
                }
            }

            var curRect = currentEl.getBoundingClientRect();
            var curCx = curRect.left + curRect.width / 2;
            var curCy = curRect.top + curRect.height / 2;
            var curZone = currentEl.getAttribute('data-zone') || '';

            var bestSameZone = null;
            var bestSameScore = Infinity;
            var bestAny = null;
            var bestAnyScore = Infinity;
            var i;
            var el;
            var r;
            var cx;
            var cy;
            var dx;
            var dy;
            var primary;
            var ortho;
            var overlap;
            var score;

            for (i = 0; i < candidates.length; i++) {
                el = candidates[i];
                if (el === currentEl) {
                    continue;
                }
                r = el.getBoundingClientRect();
                cx = r.left + r.width / 2;
                cy = r.top + r.height / 2;
                dx = cx - curCx;
                dy = cy - curCy;

                if (direction === 'left' && dx >= -4) {
                    continue;
                }
                if (direction === 'right' && dx <= 4) {
                    continue;
                }
                if (direction === 'up' && dy >= -4) {
                    continue;
                }
                if (direction === 'down' && dy <= 4) {
                    continue;
                }

                if (direction === 'left' || direction === 'right') {
                    primary = Math.abs(dx);
                    ortho = Math.abs(dy);
                    overlap = Math.max(0, Math.min(curRect.bottom, r.bottom) - Math.max(curRect.top, r.top));
                } else {
                    primary = Math.abs(dy);
                    ortho = Math.abs(dx);
                    overlap = Math.max(0, Math.min(curRect.right, r.right) - Math.max(curRect.left, r.left));
                }

                score = primary + (overlap > 0 ? ortho * 1.4 : ortho * 4.2 + 120);

                if (score < bestAnyScore) {
                    bestAnyScore = score;
                    bestAny = el;
                }
                if (curZone && el.getAttribute('data-zone') === curZone && score < bestSameScore && ortho < 220) {
                    bestSameScore = score;
                    bestSameZone = el;
                }
            }

            if (bestSameZone) {
                return this.setFocus(bestSameZone);
            }
            if (bestAny) {
                return this.setFocus(bestAny);
            }
            return currentEl;
        },

        activateCurrent: function () {
            if (!currentEl || !isVisibleFocusable(currentEl)) {
                return false;
            }
            Nexus.emit('focus:activate', currentEl);
            if (typeof currentEl.onNexusActivate === 'function') {
                currentEl.onNexusActivate(currentEl);
                return true;
            }
            var action = currentEl.getAttribute('data-action');
            if (action) {
                Nexus.emit('ui:action', {
                    action: action,
                    param: currentEl.getAttribute('data-param') || '',
                    element: currentEl
                });
                return true;
            }
            return false;
        }
    };

    Nexus.FocusManager = FocusManager;
})(window);
