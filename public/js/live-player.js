        // Android 4 & Legacy WebKit Universal Polyfills for Instant Execution
        if (!window.Promise) {
            window.Promise = function(fn) {
                var state = 'pending', value = null, deferreds = [];
                this.then = function(onFulfill, onReject) {
                    return new Promise(function(resolve, reject) {
                        handle({ onFulfill: onFulfill || null, onReject: onReject || null, resolve: resolve, reject: reject });
                    });
                };
                function handle(deferred) {
                    if (state === 'pending') { deferreds.push(deferred); return; }
                    var cb = state === 'fulfilled' ? deferred.onFulfill : deferred.onReject;
                    if (cb === null) { (state === 'fulfilled' ? deferred.resolve : deferred.reject)(value); return; }
                    try { deferred.resolve(cb(value)); } catch (e) { deferred.reject(e); }
                }
                function resolve(newValue) {
                    if (newValue && typeof newValue.then === 'function') { newValue.then(resolve, reject); return; }
                    state = 'fulfilled'; value = newValue;
                    setTimeout(function() { for (var i = 0; i < deferreds.length; i++) handle(deferreds[i]); }, 0);
                }
                function reject(reason) {
                    state = 'rejected'; value = reason;
                    setTimeout(function() { for (var i = 0; i < deferreds.length; i++) handle(deferreds[i]); }, 0);
                }
                try { fn(resolve, reject); } catch (e) { reject(e); }
            };
        }

        if (!window.fetch) {
            window.fetch = function(url, options) {
                options = options || {};
                return new Promise(function(resolve, reject) {
                    var xhr = new XMLHttpRequest();
                    xhr.open(options.method || 'GET', url, true);
                    if (options.headers) {
                        for (var k in options.headers) {
                            if (Object.prototype.hasOwnProperty.call(options.headers, k)) {
                                xhr.setRequestHeader(k, options.headers[k]);
                            }
                        }
                    }
                    xhr.onload = function() {
                        resolve({
                            ok: xhr.status >= 200 && xhr.status < 300,
                            status: xhr.status,
                            statusText: xhr.statusText,
                            text: function() { return Promise.resolve(xhr.responseText); },
                            json: function() {
                                try { return Promise.resolve(JSON.parse(xhr.responseText)); }
                                catch (e) { return Promise.reject(e); }
                            }
                        });
                    };
                    xhr.onerror = function() { reject(new TypeError('Network error')); };
                    xhr.ontimeout = function() { reject(new TypeError('Network timeout')); };
                    xhr.send(options.body || null);
                });
            };
        }

        // =====================================================================
        // PERMANENT STREAMING BACKEND API BASE (No VPN, MikroTik CORS Enabled)
        // =====================================================================
        const RAW_INJECTED_API_BASE = "https://samilive1.ai.studio";
        const INJECTED_API_BASE = (window.location && window.location.protocol === 'https:')
            ? RAW_INJECTED_API_BASE.replace(/^http:\/\//i, 'https://')
            : RAW_INJECTED_API_BASE;
        const _isCloudHostedPage = (
            window.location.protocol.indexOf('http') === 0 &&
            (window.location.hostname.indexOf('.ai.studio') !== -1 || window.location.hostname.indexOf('.run.app') !== -1 || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        );
        const API_BASE = _isCloudHostedPage
            ? window.location.origin
            : INJECTED_API_BASE;
        const NETWORK_CODE = "SHABAB-NET";
        const _urlCodeParam = (
            new URLSearchParams(window.location.search).get('code') ||
            new URLSearchParams(window.location.search).get('net') ||
            ''
        ).trim().toUpperCase();
        if (_urlCodeParam) {
            try { localStorage.setItem('shabab_saved_network_code', _urlCodeParam); } catch (e) {}
        }
        let _savedCodeParam = '';
        try { _savedCodeParam = (localStorage.getItem('shabab_saved_network_code') || '').trim().toUpperCase(); } catch (e) {}
        const ACTIVE_NETWORK_CODE = (_urlCodeParam || _savedCodeParam || NETWORK_CODE).trim().toUpperCase();
        let FALLBACK_API_BASE = _isCloudHostedPage ? "" : INJECTED_API_BASE;
        window._networkBlocked = false;

        // =====================================================================
        // CENTRAL NETWORK SUBSCRIPTION & REAL-TIME KILL-SWITCH CONTROLLER
        // =====================================================================
        (function _initNetworkSubscriptionGuard() {
            const _origFetch = window.fetch ? window.fetch.bind(window) : null;
            if (!_origFetch) return;

            function _cleanHostParam(h) {
                if (!h || typeof h !== 'string') return '';
                return h.trim().toLowerCase().replace(/^https?:\/\//i, '').split('/')[0].split('?')[0].split('#')[0].trim();
            }

            let _deviceClientId = 'net_viewer';
            let _netHost = (window.location && window.location.host) ? String(window.location.host).toLowerCase() : 'local_router';
            try {
                _deviceClientId = localStorage.getItem('shabab_device_uid') || '';
                if (!_deviceClientId) {
                    _deviceClientId = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
                    localStorage.setItem('shabab_device_uid', _deviceClientId);
                }
                const _sp = new URLSearchParams(window.location.search);
                const _fromParam = _cleanHostParam(_sp.get('from') || _sp.get('host') || '');
                let _refHost = '';
                if (document.referrer) {
                    const _parsedRef = _cleanHostParam(document.referrer);
                    if (
                        _parsedRef &&
                        _parsedRef.indexOf('.ai.studio') === -1 &&
                        _parsedRef.indexOf('.run.app') === -1 &&
                        _parsedRef.indexOf('localhost') === -1 &&
                        _parsedRef.indexOf('127.0.0.1') === -1
                    ) {
                        _refHost = _parsedRef;
                    }
                }
                const _verifiedHost = _fromParam || _refHost;
                if (_verifiedHost) {
                    sessionStorage.setItem('shabab_portal_host_' + ACTIVE_NETWORK_CODE, _verifiedHost);
                    if (_fromParam && window.history && typeof window.history.replaceState === 'function') {
                        _sp.delete('from');
                        _sp.delete('host');
                        const _cleanSearch = _sp.toString();
                        const _cleanUrl = window.location.pathname + (_cleanSearch ? ('?' + _cleanSearch) : '') + (window.location.hash || '');
                        window.history.replaceState(null, '', _cleanUrl);
                    }
                }
                const _savedSessionHost = sessionStorage.getItem('shabab_portal_host_' + ACTIVE_NETWORK_CODE) || '';
                if (_savedSessionHost) {
                    _netHost = _savedSessionHost;
                }
            } catch (e) {}

            // Universal helper: Attach code, deviceId, and netHost to any backend API / stream-proxy / iframe player URL
            window._attachNetworkAuthParams = function(rawUrl) {
                if (!rawUrl || typeof rawUrl !== 'string') return rawUrl || '';
                let u = rawUrl.trim();
                const isBackendApiUrl =
                    u.indexOf('/api/') === 0 ||
                    (API_BASE && u.indexOf(API_BASE + '/api/') === 0) ||
                    (FALLBACK_API_BASE && u.indexOf(FALLBACK_API_BASE + '/api/') === 0) ||
                    u.indexOf('/api/stream-proxy') !== -1 ||
                    u.indexOf('/api/player') !== -1 ||
                    u.indexOf('/api/vod/download') !== -1;
                if (!isBackendApiUrl) return u;
                const sep = u.indexOf('?') === -1 ? '?' : '&';
                if (u.indexOf('code=') === -1) {
                    u += `${sep}code=${encodeURIComponent(ACTIVE_NETWORK_CODE)}&deviceId=${encodeURIComponent(_deviceClientId)}&netHost=${encodeURIComponent(_netHost)}`;
                } else if (u.indexOf('netHost=') === -1) {
                    u += `&deviceId=${encodeURIComponent(_deviceClientId)}&netHost=${encodeURIComponent(_netHost)}`;
                }
                return u;
            };

            // Also intercept XMLHttpRequest.prototype.open so Hls.js manifest/segment requests always carry code, deviceId & netHost
            if (window.XMLHttpRequest && window.XMLHttpRequest.prototype && window.XMLHttpRequest.prototype.open) {
                const _origXhrOpen = window.XMLHttpRequest.prototype.open;
                window.XMLHttpRequest.prototype.open = function(method, url) {
                    const args = Array.prototype.slice.call(arguments);
                    if (typeof url === 'string' && typeof window._attachNetworkAuthParams === 'function') {
                        args[1] = window._attachNetworkAuthParams(url);
                    }
                    return _origXhrOpen.apply(this, args);
                };
            }

            window._stopAllActiveMediaNow = function() {
                try {
                    if (typeof _singleHdStallTimer !== 'undefined' && _singleHdStallTimer) {
                        clearTimeout(_singleHdStallTimer);
                        _singleHdStallTimer = null;
                    }
                    if (typeof clearAutoEcoUpgradeMonitor === 'function') {
                        clearAutoEcoUpgradeMonitor();
                    }
                    if (typeof clearInvisibleQualityStepUpMonitor === 'function') {
                        clearInvisibleQualityStepUpMonitor();
                    }
                    if (typeof hlsInstance !== 'undefined' && hlsInstance) {
                        hlsInstance.stopLoad();
                        hlsInstance.detachMedia();
                        hlsInstance.destroy();
                        hlsInstance = null;
                    }
                    const vEl = document.getElementById('mainVideoPlayer');
                    if (vEl) {
                        vEl.pause();
                        vEl.muted = true;
                        vEl.removeAttribute('src');
                        vEl.load();
                    }
                    if (typeof clearIframePlayer === 'function') {
                        clearIframePlayer();
                    }
                } catch (e) {}
            };

            let _lastKillSwitchPayload = null;
            let _tamperWatchdogId = null;

            window._triggerNetworkKillSwitch = function(payload) {
                window._networkBlocked = true;
                if (payload) _lastKillSwitchPayload = payload;
                FALLBACK_API_BASE = "";
                window._stopAllActiveMediaNow();

                const activePayload = payload || _lastKillSwitchPayload || {};
                const netName = (activePayload && activePayload.network && activePayload.network.clientName)
                    ? activePayload.network.clientName
                    : ((activePayload && activePayload.clientName) ? activePayload.clientName : ('شبكة ' + ACTIVE_NETWORK_CODE));
                const statusType = (activePayload && activePayload.status) || 'suspended';
                const requiredHost = String(
                    (activePayload && activePayload.boundHost) ||
                    (activePayload && activePayload.network && activePayload.network.boundHost) ||
                    ''
                ).trim();
                const statusBadge = statusType === 'portal_required'
                    ? '🌐 يجب الدخول عبر صفحة الشبكة الرسمية'
                    : (statusType === 'expired'
                        ? '⏰ انتهت صلاحية اشتراك الشبكة'
                        : (statusType === 'network_shared'
                            ? '🚫 تم حظر مشاركة الكود مع شبكة أخرى'
                            : (statusType === 'max_devices'
                                ? '⛔ تم تجاوز الحد الأقصى للأجهزة المسموحة'
                                : ((statusType === 'invalid' || statusType === 'invalid_code' || statusType === 'missing')
                                    ? '🚫 كود الشبكة غير مسجل في السيرفر'
                                    : '⛔ تم إيقاف البث لهذه الشبكة مؤقتاً'))));
                const errMsg = (activePayload && activePayload.error)
                    ? activePayload.error
                    : 'تم إيقاف خدمة البث المباشر والأفلام والمسلسلات لهذه الشبكة من السيرفر المركزي. يرجى التواصل مع الإدارة لتجديد وتفعيل الاشتراك فوراً.';
                const waNumber = String((activePayload && activePayload.whatsappNumber) || '776668370').replace(/[^0-9]/g, '');

                let overlay = document.getElementById('networkLockOverlay');
                if (!overlay) {
                    overlay = document.createElement('div');
                    overlay.id = 'networkLockOverlay';
                    document.body.appendChild(overlay);
                }

                const portalRedirectBtnHtml = (statusType === 'portal_required' && requiredHost)
                    ? `<a href="http://${requiredHost}" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:14px 18px;border-radius:14px;background:linear-gradient(135deg,#2563eb,#0284c7);color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;box-shadow:0 8px 20px rgba(37,99,235,0.35);">
                            <span>🚀 الدخول عبر صفحة كروت الشبكة (${requiredHost})</span>
                       </a>`
                    : '';

                overlay.style.cssText = 'position:fixed !important;inset:0 !important;z-index:2147483647 !important;background:radial-gradient(circle at center, rgba(15,23,42,0.98) 0%, rgba(3,7,18,0.995) 100%) !important;backdrop-filter:blur(18px) !important;display:flex !important;visibility:visible !important;opacity:1 !important;pointer-events:auto !important;align-items:center !important;justify-content:center !important;padding:20px !important;text-align:center !important;direction:rtl !important;font-family:Tajawal,Cairo,sans-serif !important;';
                overlay.innerHTML = `
                    <div style="max-width:460px;width:100%;background:rgba(15,23,42,0.95);border:1px solid rgba(239,68,68,0.45);border-radius:24px;padding:28px 22px;box-shadow:0 25px 60px rgba(0,0,0,0.85), 0 0 40px rgba(239,68,68,0.15);">
                        <div style="width:68px;height:68px;margin:0 auto 14px;border-radius:20px;background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.4);display:flex;align-items:center;justify-content:center;font-size:32px;">
                            ${statusType === 'portal_required' ? '🌐' : '🔒'}
                        </div>
                        <div style="display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(239,68,68,0.18);color:#fca5a5;font-size:12px;font-weight:800;margin-bottom:10px;border:1px solid rgba(239,68,68,0.35);">
                            ${statusBadge}
                        </div>
                        <h2 style="margin:0 0 8px;color:#ffffff;font-size:20px;font-weight:900;">
                            ${netName}
                        </h2>
                        <div style="margin-bottom:14px;font-family:monospace;font-size:12px;color:#38bdf8;background:rgba(56,189,248,0.1);display:inline-block;padding:3px 10px;border-radius:8px;border:1px solid rgba(56,189,248,0.25);">
                            CODE: ${ACTIVE_NETWORK_CODE}
                        </div>
                        <p style="margin:0 0 22px;color:#cbd5e1;font-size:14px;line-height:1.7;font-weight:600;">
                            ${errMsg}
                        </p>
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            ${portalRedirectBtnHtml}
                            <a href="https://wa.me/${waNumber}?text=${encodeURIComponent('مرحباً، أود تجديد وتفعيل اشتراك صفحة البث لشبكة: ' + ACTIVE_NETWORK_CODE)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 18px;border-radius:14px;background:linear-gradient(135deg,#10b981,#059669);color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;box-shadow:0 8px 20px rgba(16,185,129,0.3);">
                                <span>💬 تواصل مع الإدارة لتفعيل الاشتراك عبر واتساب</span>
                            </a>
                            <button type="button" id="retryNetworkStatusBtn" style="padding:11px 16px;border-radius:14px;background:rgba(30,41,59,0.9);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;">
                                🔄 إعادة فحص حالة الاشتراك الآن
                            </button>
                        </div>
                    </div>
                `;

                const retryBtn = document.getElementById('retryNetworkStatusBtn');
                if (retryBtn) {
                    retryBtn.onclick = function() {
                        retryBtn.textContent = '⏳ جاري التحقق من السيرفر...';
                        checkNetworkSubscriptionStatus(true);
                    };
                }

                if (!_tamperWatchdogId) {
                    _tamperWatchdogId = setInterval(function() {
                        if (!window._networkBlocked) return;
                        window._stopAllActiveMediaNow();
                        const el = document.getElementById('networkLockOverlay');
                        if (!el || el.style.display !== 'flex' || el.style.visibility === 'hidden' || el.style.opacity === '0') {
                            window._triggerNetworkKillSwitch(_lastKillSwitchPayload);
                        }
                    }, 1200);
                }
            };

            window._clearNetworkKillSwitch = function() {
                const wasBlocked = window._networkBlocked;
                window._networkBlocked = false;
                FALLBACK_API_BASE = _isCloudHostedPage ? "" : INJECTED_API_BASE;
                const overlay = document.getElementById('networkLockOverlay');
                if (overlay) {
                    overlay.style.display = 'none';
                }
                if (wasBlocked) {
                    try {
                        const vEl = document.getElementById('mainVideoPlayer');
                        if (vEl) vEl.muted = false;
                        if (typeof currentPlayingItem !== 'undefined' && currentPlayingItem) {
                            playLiveChannelObject(currentPlayingItem);
                        } else if (typeof switchChannelFromList === 'function') {
                            switchChannelFromList(0);
                        }
                        if (typeof loadTopicsAndChannels === 'function') {
                            loadTopicsAndChannels('tv');
                        }
                    } catch (e) {}
                }
            };

            window.fetch = async function(input, init) {
                let urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : String(input));

                // Prevent Mixed Content: automatically upgrade http:// to https:// when page is loaded over HTTPS
                if (window.location && window.location.protocol === 'https:' && typeof urlStr === 'string' && urlStr.indexOf('http://') === 0) {
                    if (urlStr.indexOf('http://' + window.location.host) === 0 || urlStr.indexOf('.run.app') !== -1 || urlStr.indexOf('.ai.studio') !== -1) {
                        urlStr = urlStr.replace(/^http:\/\//i, 'https://');
                        input = urlStr;
                    }
                }

                // Block any API or fallback calls if network subscription is suspended/expired
                if (window._networkBlocked && urlStr.indexOf('/api/network-status') === -1) {
                    throw new Error('Network subscription is suspended');
                }

                // Automatically attach network subscription code, deviceId & netHost to all API_BASE requests
                if (urlStr.indexOf(API_BASE) === 0 || (FALLBACK_API_BASE && urlStr.indexOf(FALLBACK_API_BASE) === 0) || urlStr.indexOf('/api/') === 0) {
                    urlStr = window._attachNetworkAuthParams(urlStr);
                    input = urlStr;
                    init = Object.assign({}, init || {}, { cache: 'no-store' });
                }

                const response = await _origFetch(input, init);
                if (response.status === 403 && (urlStr.indexOf(API_BASE) === 0 || (FALLBACK_API_BASE && urlStr.indexOf(FALLBACK_API_BASE) === 0) || urlStr.indexOf('/api/') === 0)) {
                    try {
                        const cloned = response.clone();
                        const errData = await cloned.json();
                        if (errData && (errData.blocked || errData.allowed === false)) {
                            window._triggerNetworkKillSwitch(errData);
                            throw new Error('Network subscription is blocked');
                        }
                    } catch (e) {
                        if (window._networkBlocked) throw e;
                    }
                }
                return response;
            };

            function formatFriendlyArabicNetName(rawCodeOrName) {
                const raw = String(rawCodeOrName || '').trim().replace(/\s+اللاسلكية$/g, '');
                if (!raw || /SHABAB-NET/i.test(raw)) {
                    return 'شبكة شباب';
                }
                return raw.indexOf('شبكة') === 0 ? raw : ('شبكة ' + raw);
            }

            const _topNetEl = document.getElementById('samiTopNetName');
            if (_topNetEl && ACTIVE_NETWORK_CODE) {
                _topNetEl.textContent = formatFriendlyArabicNetName(ACTIVE_NETWORK_CODE);
            }
            const _heroNetEl = document.getElementById('heroDynamicNetName');
            if (_heroNetEl && ACTIVE_NETWORK_CODE) {
                _heroNetEl.textContent = formatFriendlyArabicNetName(ACTIVE_NETWORK_CODE);
            }

            async function checkNetworkSubscriptionStatus(isManualRetry) {
                try {
                    const res = await _origFetch(`${API_BASE}/api/network-status?code=${encodeURIComponent(ACTIVE_NETWORK_CODE)}&deviceId=${encodeURIComponent(_deviceClientId)}&netHost=${encodeURIComponent(_netHost)}&t=${Date.now()}`, {
                        cache: 'no-store'
                    });
                    const data = await res.json();
                    if (res.status === 403 || (data && (data.blocked || data.allowed === false))) {
                        window._triggerNetworkKillSwitch(data);
                        return false;
                    }
                    if (data && data.allowed) {
                        window._clearNetworkKillSwitch();
                        const resolvedNetName = (data.network && data.network.clientName)
                            ? String(data.network.clientName).trim()
                            : (data.clientName ? String(data.clientName).trim() : '');
                        const friendlyNet = formatFriendlyArabicNetName(resolvedNetName || ACTIVE_NETWORK_CODE);
                        const topNetBadgeEl = document.getElementById('samiTopNetName');
                        if (topNetBadgeEl) {
                            topNetBadgeEl.textContent = friendlyNet;
                            if (topNetBadgeEl.parentElement) {
                                topNetBadgeEl.parentElement.title = resolvedNetName || friendlyNet;
                            }
                        }
                        const heroDynamicNetEl = document.getElementById('heroDynamicNetName');
                        if (heroDynamicNetEl) {
                            heroDynamicNetEl.textContent = friendlyNet;
                        }
                        if (data.announcement && typeof data.announcement === 'string' && data.announcement.trim()) {
                            const subTextEl = document.getElementById('samiBrandSubText');
                            if (subTextEl) {
                                subTextEl.textContent = data.announcement.trim();
                            }
                            const tickerEl = document.getElementById('tickerContent');
                            if (tickerEl && tickerEl.dataset.serverAnnouncement !== data.announcement) {
                                tickerEl.dataset.serverAnnouncement = data.announcement;
                            }
                        }
                        try {
                            const hiddenSecs = Array.isArray(data.hiddenMainSections) ? data.hiddenMainSections.slice() : [];
                            if (data.freeMatchesOnly) {
                                if (hiddenSecs.indexOf('movies') === -1) hiddenSecs.push('movies');
                                if (hiddenSecs.indexOf('vod') === -1) hiddenSecs.push('vod');
                            }
                            const isHiddenSec = function(key) { return hiddenSecs.indexOf(key) !== -1; };
                            const navModes = ['tv', 'matches', 'movies', 'vod', 'favorites'];
                            for (var mIdx = 0; mIdx < navModes.length; mIdx++) {
                                var modeName = navModes[mIdx];
                                var btns = document.querySelectorAll('[data-mode="' + modeName + '"], [data-glass-filter="' + modeName + '"]');
                                for (var bIdx = 0; bIdx < btns.length; bIdx++) {
                                    btns[bIdx].style.display = isHiddenSec(modeName) ? 'none' : '';
                                }
                            }
                            var heroEl = document.getElementById('heroShowcase');
                            if (heroEl) heroEl.style.display = isHiddenSec('hero') ? 'none' : '';
                            var matchesHomeEl = document.getElementById('homeMatchesSectionWrap');
                            if (matchesHomeEl) matchesHomeEl.style.display = isHiddenSec('matches') ? 'none' : '';
                            var channelsHomeEl = document.getElementById('homeChannelsSectionWrap');
                            if (channelsHomeEl) channelsHomeEl.style.display = isHiddenSec('tv') ? 'none' : '';
                            var vodHomeRowsEl = document.getElementById('home11VodBouquetsRowsContainer');
                            if (vodHomeRowsEl) {
                                vodHomeRowsEl.style.display = (isHiddenSec('movies') && isHiddenSec('vod')) ? 'none' : 'flex';
                            }
                        } catch (secErr) {}
                        return true;
                    }
                } catch (e) {
                    if (isManualRetry) {
                        const retryBtn = document.getElementById('retryNetworkStatusBtn');
                        if (retryBtn) retryBtn.textContent = '🔄 تعذر الاتصال بالسيرفر، أعد المحاولة';
                    }
                }
                return !window._networkBlocked;
            }

            window._checkNetworkSubscriptionStatus = checkNetworkSubscriptionStatus;
            window._force100kMode = false;
            // Immediate non-blocking check & 25-second lightweight heartbeat polling
            checkNetworkSubscriptionStatus(false);
            setInterval(function() { checkNetworkSubscriptionStatus(false); }, 25000);
        })();

        // =====================================================================
        // SHABAB-NET ULTRA SECURITY VAULT (5-Layer Anti-Theft & Stream Cipher)
        // =====================================================================
        (function _0xInitSecurityShield() {
            // 1. Neutralize Console Output to Prevent Any URL/Stream Leakage
            var _noop = function() {};
            try {
                var _methods = ['log', 'warn', 'error', 'info', 'debug', 'table', 'trace', 'dir'];
                for (var i = 0; i < _methods.length; i++) {
                    if (window.console && window.console[_methods[i]]) {
                        window.console[_methods[i]] = _noop;
                    }
                }
            } catch (e) {}

            // Right-click is enabled and allowed everywhere

            document.addEventListener('dragstart', function(e) {
                e.preventDefault();
                return false;
            }, { capture: true });

            // 3. Block Inspect Element & View-Source Keyboard Shortcuts
            document.addEventListener('keydown', function(e) {
                var k = e.key || '';
                var kc = e.keyCode || 0;
                if (
                    k === 'F12' || kc === 123 ||
                    (e.ctrlKey && e.shiftKey && (k === 'I' || k === 'i' || k === 'J' || k === 'j' || k === 'C' || k === 'c' || kc === 73 || kc === 74 || kc === 67)) ||
                    (e.ctrlKey && (k === 'U' || k === 'u' || k === 'S' || k === 's' || k === 'P' || k === 'p' || kc === 85 || kc === 83 || kc === 80))
                ) {
                    e.preventDefault();
                    e.stopPropagation();
                    return false;
                }
            }, { capture: true });
        })();

        const CHANNEL_ID_ALIASES = {
            'live_tv_alkass1': 'live_tv_alkaas1',
            'live_tv_alkass2': 'live_tv_alkaas2',
            'live_tv_alkass3': 'live_tv_alkaas4',
            'live_tv_alkass4': 'live_tv_alkaas4',
            'live_tv_ssc1': 'live_tv_panel_9df3b16322fceee120cf2f1493d86bf6',
            'live_tv_ssc2': 'live_tv_panel_3be9ec6c73ec25174edae53bca13d544',
            'live_tv_ssc3': 'live_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d',
            'live_tv_ssc4': 'live_tv_panel_72feda02cb2346203611e4173cbb916d'
        };

        function normalizeChannelId(rawId) {
            const str = String(rawId || '').trim();
            return CHANNEL_ID_ALIASES[str] || str;
        }

        // 9 Featured Fast Sports Channels Metadata (Linked to Live Server + Encrypted Vault Fallback)
        const CHANNELS_DATA = [
            {
                id: 1,
                apiChannelId: 'live_tv_beinsport1',
                name: 'بي إن سبورت 1',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport1.png&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport1.png&w=240&output=webp',
                category: 'bein',
                badge: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)',
                res: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)'
            },
            {
                id: 2,
                apiChannelId: 'live_tv_beinsport2',
                name: 'بي إن سبورت 2',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport2.png&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport2.png&w=240&output=webp',
                category: 'bein',
                badge: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)',
                res: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)'
            },
            {
                id: 3,
                apiChannelId: 'live_tv_alkaas1',
                name: 'الكاس 1',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_alkaas1.png&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_alkaas1.png&w=240&output=webp',
                category: 'alkass',
                badge: '🌟 كل الجودات (FHD • HD • SD • LOW)',
                res: '🌟 كل الجودات (FHD • HD • SD • LOW)'
            },
            {
                id: 4,
                apiChannelId: 'live_tv_panel_9df3b16322fceee120cf2f1493d86bf6',
                name: 'ثمانية 1',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png%3Fv%3D1790521656&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png%3Fv%3D1790521656&w=240&output=webp',
                category: 'thmanyah',
                badge: '🌟 كل الجودات (FHD • HD • SD)',
                res: '🌟 كل الجودات (FHD • HD • SD)'
            },
            {
                id: 5,
                apiChannelId: 'live_tv_beinsport5',
                name: 'بي إن سبورت 5',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport5.png&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport5.png&w=240&output=webp',
                category: 'bein',
                badge: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)',
                res: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)'
            },
            {
                id: 6,
                apiChannelId: 'live_tv_panel_3be9ec6c73ec25174edae53bca13d544',
                name: 'ثمانية 2',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_3be9ec6c73ec25174edae53bca13d544.png%3Fv%3D1790521648&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_3be9ec6c73ec25174edae53bca13d544.png%3Fv%3D1790521648&w=240&output=webp',
                category: 'thmanyah',
                badge: '🌟 كل الجودات (FHD • HD • SD)',
                res: '🌟 كل الجودات (FHD • HD • SD)'
            },
            {
                id: 7,
                apiChannelId: 'live_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d',
                name: 'ثمانية 3',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d.png%3Fv%3D1790521639&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d.png%3Fv%3D1790521639&w=240&output=webp',
                category: 'thmanyah',
                badge: '🌟 كل الجودات (FHD • HD • SD)',
                res: '🌟 كل الجودات (FHD • HD • SD)'
            },
            {
                id: 8,
                apiChannelId: 'live_tv_panel_72feda02cb2346203611e4173cbb916d',
                name: 'ثمانية 4',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png%3Fv%3D1790521656&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png%3Fv%3D1790521656&w=240&output=webp',
                category: 'thmanyah',
                badge: '🌟 كل الجودات (FHD • HD • SD)',
                res: '🌟 كل الجودات (FHD • HD • SD)'
            },
            {
                id: 9,
                apiChannelId: 'live_tv_beinsport3',
                name: 'بي إن سبورت 3',
                image: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport3.png&w=240&output=webp',
                logo: 'https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport3.png&w=240&output=webp',
                category: 'bein',
                badge: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)',
                res: '🌟 كل الجودات (4K • FHD • HD • SD • LOW)'
            }
        ];

        // Application & Player State
        let currentMode = 'home'; // 'home' | 'tv' | 'matches' | 'movies' | 'vod' | 'favorites' | 'search'
        let currentQuickFilter = 'all';
        let activePlaylist = [];
        let currentChannelIndex = 0;
        let currentPlayingItem = null; // { type: 'channel'|'vod', id, name, isEpisode, vaultId, sources, options, activeSourceIdx }
        let hlsInstance = null;
        let standbyHlsInstance = null;
        let iframePlayerEl = null;

        // Cached API Data
        let tvTopicsCache = [];
        let radioTopicsCache = [];
        let vodTopicsCache = [];
        let moviesTopicsCache = [];
        let currentTvTopicId = '';
        let currentRadioTopicId = '';
        let currentVodTopicId = 'all_series_combined';
        let currentMovieTopicId = 'all_movies_combined';
        let currentVodPage = 1;
        let currentMoviePage = 1;
        let currentVodShowsList = [];

        const videoElement = document.getElementById('mainVideoPlayer');
        const standbyVideoElement = document.getElementById('standbyVideoPlayer');
        const videoContainer = document.getElementById('videoContainer');
        const bufferingOverlay = document.getElementById('videoBufferingOverlay');
        const errorOverlay = document.getElementById('videoErrorOverlay');
        const channelsGrid = document.getElementById('channelsGrid');
        const topicsStrip = document.getElementById('topicsStrip');
        const topicDropdownWrap = document.getElementById('topicDropdownWrap');
        const topicDropdownSelect = document.getElementById('topicDropdownSelect');
        const serverSourcesStrip = document.getElementById('serverSourcesStrip');
        const vodPaginationWrap = document.getElementById('vodPaginationWrap');
        const vodLoadMoreBtn = document.getElementById('vodLoadMoreBtn');
        const quick9SubFilters = document.getElementById('quick9SubFilters');
        const channelsSectionTitle = document.getElementById('channelsSectionTitle');
        const channelsSectionSub = document.getElementById('channelsSectionSub');

        // Helper: Escape HTML safely
        function escapeHtml(str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        // =====================================================================
        // SMART LOCALSTORAGE CACHE (STALE-WHILE-REVALIDATE), FAVORITES & HISTORY
        // =====================================================================
        const CACHE_KEYS = {
            TV_TOPICS: 'shabab_swr_tv_topics_v10',
            RADIO_TOPICS: 'shabab_swr_radio_topics_v5',
            VOD_TOPICS: 'shabab_swr_vod_topics_v9',
            MOVIE_TOPICS: 'shabab_swr_movie_topics_v3',
            MATCHES: 'shabab_swr_sport_matches_v5',
            TOPIC_CHANNELS_PREFIX: 'shabab_swr_ch_v11_',
            VOD_SHOWS_PREFIX: 'shabab_swr_vod_shows_v9_',
            FAVORITES: 'shabab_fav_channels_v4',
            RECENT_CHANNELS: 'shabab_recent_channels_v5',
            LAST_WATCHED: 'shabab_last_watched_channel_v5',
            LAST_TV_TOPIC: 'shabab_last_tv_topic_id_v5'
        };
        try {
            Object.keys(localStorage).forEach(function(k) {
                if (
                    k.indexOf('shabab_swr_tv_topics_v') === 0 && k !== CACHE_KEYS.TV_TOPICS ||
                    k.indexOf('shabab_swr_ch_v') === 0 && k.indexOf(CACHE_KEYS.TOPIC_CHANNELS_PREFIX) !== 0 ||
                    k === 'shabab_last_watched_channel_v2' ||
                    k === 'shabab_last_watched_channel_v3' ||
                    k === 'shabab_recent_channels_v3'
                ) {
                    localStorage.removeItem(k);
                }
            });
        } catch (e) {}

        function readLocalCache(key, fallbackVal) {
            try {
                const raw = localStorage.getItem(key);
                if (!raw) return fallbackVal;
                const parsed = JSON.parse(raw);
                return (parsed !== null && parsed !== undefined) ? parsed : fallbackVal;
            } catch (e) {
                return fallbackVal;
            }
        }

        function writeLocalCache(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch (e) {
                // If quota exceeded, clear old topic channel caches only
                try {
                    Object.keys(localStorage).forEach(function(k) {
                        if (k.indexOf(CACHE_KEYS.TOPIC_CHANNELS_PREFIX) === 0 || k.indexOf(CACHE_KEYS.VOD_SHOWS_PREFIX) === 0) {
                            localStorage.removeItem(k);
                        }
                    });
                    localStorage.setItem(key, JSON.stringify(value));
                } catch (e2) {}
            }
        }

        function getFavoriteChannels() {
            const favs = readLocalCache(CACHE_KEYS.FAVORITES, []);
            return Array.isArray(favs) ? favs : [];
        }

        function isChannelFavorite(chId) {
            if (!chId) return false;
            const favs = getFavoriteChannels();
            return favs.some(function(item) {
                return String(item.apiChannelId || item.id) === String(chId);
            });
        }

        function updateFavoritesTabBadge() {
            const btn = document.getElementById('favoritesModeTabBtn');
            const badge = document.getElementById('dockFavCountBadge');
            const count = getFavoriteChannels().length;
            if (btn) {
                btn.textContent = count > 0 ? `⭐ المفضلة (${count})` : '⭐ المفضلة';
            }
            if (badge) {
                if (count > 0) {
                    badge.textContent = count > 99 ? '99+' : String(count);
                    badge.style.display = 'inline-flex';
                } else {
                    badge.style.display = 'none';
                }
            }
        }

        function toggleFavoriteChannel(chObj) {
            if (!chObj) return false;
            const targetId = String(chObj.apiChannelId || chObj.id || '');
            if (!targetId) return false;

            let favs = getFavoriteChannels();
            const existsIdx = favs.findIndex(function(item) {
                return String(item.apiChannelId || item.id) === targetId;
            });

            let nowFav = false;
            if (existsIdx !== -1) {
                favs.splice(existsIdx, 1);
                nowFav = false;
            } else {
                const chUrl = chObj.channelUrl || chObj.url || '';
                const chAgent = chObj.channelAgent || chObj.agent || '';
                const chBackup = chObj.channelBackup || chObj.backup || '';
                favs.unshift({
                    id: targetId,
                    apiChannelId: targetId,
                    name: chObj.name || 'قناة مباشرة',
                    image: chObj.image || chObj.logo || 'img/c4.jpg',
                    logo: chObj.logo || chObj.image || 'img/c4.jpg',
                    url: chUrl,
                    agent: chAgent,
                    backup: chBackup,
                    channelUrl: chUrl,
                    channelAgent: chAgent,
                    channelBackup: chBackup,
                    topicId: chObj.topicId || '',
                    type: chObj.type || (chObj.isRadio ? 'radio' : 'tv'),
                    isRadio: Boolean(chObj.isRadio),
                    badge: chObj.badge || chObj.res || '',
                    res: chObj.badge || chObj.res || 'بث مباشر'
                });
                nowFav = true;
            }

            writeLocalCache(CACHE_KEYS.FAVORITES, favs.slice(0, 100));
            updateFavoritesTabBadge();
            return nowFav;
        }

        function saveWatchedChannelHistory(chObj) {
            if (!chObj) return;
            const targetId = String(chObj.apiChannelId || chObj.id || '');
            if (!targetId) return;

            const chUrl = chObj.channelUrl || chObj.url || '';
            const chAgent = chObj.channelAgent || chObj.agent || '';
            const chBackup = chObj.channelBackup || chObj.backup || '';
            const normalized = {
                id: targetId,
                apiChannelId: targetId,
                name: chObj.name || 'بث مباشر',
                image: chObj.image || chObj.logo || 'img/c4.jpg',
                logo: chObj.logo || chObj.image || 'img/c4.jpg',
                url: chUrl,
                agent: chAgent,
                backup: chBackup,
                channelUrl: chUrl,
                channelAgent: chAgent,
                channelBackup: chBackup,
                topicId: chObj.topicId || '',
                type: chObj.type || (chObj.isRadio ? 'radio' : 'tv'),
                isRadio: Boolean(chObj.isRadio),
                badge: chObj.badge || chObj.res || '',
                res: chObj.badge || chObj.res || 'بث مباشر',
                timestamp: Date.now()
            };

            writeLocalCache(CACHE_KEYS.LAST_WATCHED, normalized);

            let recent = readLocalCache(CACHE_KEYS.RECENT_CHANNELS, []);
            if (!Array.isArray(recent)) recent = [];
            recent = recent.filter(function(item) {
                return String(item.apiChannelId || item.id) !== targetId;
            });
            recent.unshift(normalized);
            writeLocalCache(CACHE_KEYS.RECENT_CHANNELS, recent.slice(0, 25));

            if (typeof window.recordContinueWatchingItem === 'function') {
                window.recordContinueWatchingItem({
                    key: `ch_${targetId}`,
                    id: targetId,
                    name: normalized.name,
                    image: normalized.image,
                    itemType: 'tv',
                    progressPct: 100,
                    payload: normalized
                });
            }
        }

        // Helper: Normalize Stream URL (Always prefer API_BASE + source.url, with rawUrl fallback)
        function normalizeServerSource(rawSourceUrl, rawFallbackUrl, base) {
            let primaryUrl = '';
            let backupRawUrl = (rawFallbackUrl && rawFallbackUrl !== '1' && rawFallbackUrl !== '0' && rawFallbackUrl !== 'null') ? rawFallbackUrl : '';
            const apiBase = base || API_BASE;
            const cleanSource = (rawSourceUrl && rawSourceUrl !== '1' && rawSourceUrl !== '0' && rawSourceUrl !== 'null') ? String(rawSourceUrl).trim() : '';

            if (cleanSource) {
                if (cleanSource.indexOf('http://') === 0 || cleanSource.indexOf('https://') === 0) {
                    if (window.location.protocol === 'https:' && cleanSource.indexOf('http://') === 0) {
                        primaryUrl = apiBase + '/api/stream-proxy?url=' + encodeURIComponent(cleanSource);
                    } else {
                        primaryUrl = cleanSource;
                    }
                } else if (cleanSource.charAt(0) === '/') {
                    primaryUrl = apiBase + cleanSource;
                }
            }
            if (backupRawUrl && backupRawUrl.indexOf('/') === 0) {
                backupRawUrl = apiBase + backupRawUrl;
            }
            if (typeof window._attachNetworkAuthParams === 'function') {
                primaryUrl = window._attachNetworkAuthParams(primaryUrl);
                backupRawUrl = window._attachNetworkAuthParams(backupRawUrl);
            }
            return { primaryUrl: primaryUrl, rawUrl: backupRawUrl };
        }

        // Extract unified sources list from `/api/resolve-channel` or `/api/vod/resolve` response
        function parseResolvedData(data, base) {
            const apiBase = base || API_BASE;
            if (!data) return { primaryUrl: '', rawUrl: '', sources: [], options: [], iframeUrl: '', mediaType: 'hls' };

            let rawStreamField = String(data.streamUrl || '').trim();
            let proxiedField = String(data.proxiedStreamUrl || '').trim();
            let explicitRaw = String(data.rawUrl || '').trim();

            // Filter out bogus placeholder streamUrl values like "1", "0", "null"
            const isValidRawStream = Boolean(
                rawStreamField &&
                rawStreamField !== '1' &&
                rawStreamField !== '0' &&
                rawStreamField !== 'null' &&
                (rawStreamField.indexOf('http://') === 0 || rawStreamField.indexOf('https://') === 0 || rawStreamField.charAt(0) === '/')
            );
            if (!isValidRawStream) {
                rawStreamField = '';
                if (proxiedField.indexOf('url=1&') !== -1 || proxiedField.indexOf('url=0&') !== -1) {
                    proxiedField = '';
                }
            }

            // Detect web-player / embed streams ONLY if there is no direct stream URL available
            const uaHeader = (data.headers && String(data.headers['User-Agent'] || data.headers['user-agent'] || '').toLowerCase()) || '';
            const hasValidDirectStream = Boolean(
                (rawStreamField && rawStreamField !== '1' && (rawStreamField.indexOf('.m3u8') !== -1 || rawStreamField.indexOf('.mp4') !== -1)) ||
                (proxiedField && proxiedField.indexOf('url=1&') === -1 && proxiedField.indexOf('url=0&') === -1)
            );
            const isWebEmbed = Boolean(
                !hasValidDirectStream && (
                    data.mediaType === 'iframe' ||
                    (!rawStreamField && data.iframeUrl) ||
                    uaHeader === 'web-player' ||
                    rawStreamField.indexOf('/player/v3/player.html') !== -1 ||
                    rawStreamField.indexOf('/player/v3/web.html') !== -1 ||
                    rawStreamField.indexOf('youtube.com/embed/') !== -1 ||
                    rawStreamField.indexOf('player.vimeo.com/') !== -1
                )
            );

            const mediaType = isWebEmbed ? 'iframe' : (data.mediaType || 'hls');
            let iframeUrl = data.iframeUrl || (isWebEmbed ? rawStreamField : '');
            if (iframeUrl && iframeUrl.charAt(0) === '/') {
                iframeUrl = apiBase + iframeUrl;
            }
            if (iframeUrl && typeof window._attachNetworkAuthParams === 'function') {
                iframeUrl = window._attachNetworkAuthParams(iframeUrl);
            }

            let primaryUrl = '';
            let rawUrl = '';

            if (isWebEmbed) {
                primaryUrl = iframeUrl;
                rawUrl = iframeUrl;
            } else if (rawStreamField && rawStreamField.charAt(0) === '/') {
                primaryUrl = apiBase + rawStreamField;
                rawUrl = explicitRaw || '';
            } else if (proxiedField) {
                primaryUrl = proxiedField.indexOf('http') === 0 ? proxiedField : (apiBase + (proxiedField.charAt(0) === '/' ? '' : '/') + proxiedField);
                rawUrl = explicitRaw || rawStreamField || '';
            } else if (rawStreamField) {
                if (window.location.protocol === 'https:' && rawStreamField.indexOf('http://') === 0) {
                    primaryUrl = apiBase + '/api/stream-proxy?url=' + encodeURIComponent(rawStreamField);
                } else {
                    primaryUrl = rawStreamField.indexOf('http') === 0 ? rawStreamField : (apiBase + '/' + rawStreamField);
                }
                rawUrl = explicitRaw || rawStreamField;
            }
            if (primaryUrl && typeof window._attachNetworkAuthParams === 'function') {
                primaryUrl = window._attachNetworkAuthParams(primaryUrl);
            }

            // Normalize `sources` array: `[{ index, optionIndex, label, qualityTag, shortQuality, url, rawUrl, latencyMs }]`
            let sources = [];
            if (Array.isArray(data.sources) && data.sources.length > 0) {
                sources = data.sources.map(function(src, idx) {
                    const norm = normalizeServerSource(src.url || src.streamUrl || '', src.rawUrl || '', apiBase);
                    const optIdx = typeof src.optionIndex === 'number' ? src.optionIndex : (typeof src.index === 'number' ? src.index : idx);
                    return {
                        index: optIdx,
                        optionIndex: optIdx,
                        label: src.label || src.quality || ('سيرفر ' + (idx + 1)),
                        baseLabel: src.baseLabel || src.label || ('سيرفر ' + (idx + 1)),
                        qualityTag: src.qualityTag || '',
                        shortQuality: src.shortQuality || '',
                        url: norm.primaryUrl,
                        rawUrl: norm.rawUrl,
                        latencyMs: typeof src.latencyMs === 'number' ? src.latencyMs : null
                    };
                });
            } else if (primaryUrl || rawUrl) {
                sources = [{
                    index: 0,
                    optionIndex: 0,
                    label: data.latencyMs ? ('السيرفر الرئيسي HD (' + data.latencyMs + 'ms)') : 'السيرفر الرئيسي HD',
                    baseLabel: 'السيرفر الرئيسي HD',
                    qualityTag: 'HD',
                    shortQuality: 'HD',
                    url: primaryUrl || rawUrl,
                    rawUrl: rawUrl,
                    latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : null
                }];
            }

            const resolvedActiveIdx = typeof data.activeOptionIndex === 'number' ? data.activeOptionIndex : 0;
            const activeSourceObj = (sources.length > 0)
                ? (sources.find(function(s) { return s.index === resolvedActiveIdx || s.optionIndex === resolvedActiveIdx; }) || sources[resolvedActiveIdx] || sources[0])
                : null;

            // Ensure primaryUrl & rawUrl match the active option (lowest quality on initial load)
            if (activeSourceObj && activeSourceObj.url) {
                primaryUrl = activeSourceObj.url;
            } else if (!primaryUrl && sources.length > 0) {
                primaryUrl = sources[0].url;
            }
            if (activeSourceObj && activeSourceObj.rawUrl) {
                rawUrl = activeSourceObj.rawUrl;
            } else if (!rawUrl && sources.length > 0) {
                rawUrl = sources[0].rawUrl;
            }

            // Normalize `options` array if returned: `[{ index, label, quality, shortQuality, agent, latencyMs, healthy, reason }]`
            let options = [];
            if (Array.isArray(data.options) && data.options.length > 0) {
                options = data.options.map(function(opt, idx) {
                    return {
                        index: typeof opt.index === 'number' ? opt.index : idx,
                        label: opt.label || opt.quality || ('سيرفر ' + (idx + 1)),
                        baseLabel: opt.baseLabel || opt.label || opt.quality || ('سيرفر ' + (idx + 1)),
                        quality: opt.quality || opt.label || ('سيرفر ' + (idx + 1)),
                        shortQuality: opt.shortQuality || '',
                        latencyMs: typeof opt.latencyMs === 'number' ? opt.latencyMs : null,
                        healthy: opt.healthy !== false,
                        reason: opt.error || opt.reason || ''
                    };
                });
            }

            // Build clean low-bandwidth HLS URL (`stream100kUrl`) using `/api/stream-proxy?...&onlyLowest=1`
            let stream100kUrl = '';
            if (!isWebEmbed) {
                if (primaryUrl && primaryUrl.indexOf('/api/stream-proxy?') !== -1) {
                    stream100kUrl = primaryUrl + (primaryUrl.indexOf('onlyLowest=') === -1 ? '&onlyLowest=1' : '');
                } else if (rawUrl && rawUrl.indexOf('http') === 0) {
                    stream100kUrl = apiBase + '/api/stream-proxy?url=' + encodeURIComponent(rawUrl) + '&onlyLowest=1';
                }
                if (stream100kUrl && typeof window._attachNetworkAuthParams === 'function') {
                    stream100kUrl = window._attachNetworkAuthParams(stream100kUrl);
                }
            }

            return {
                primaryUrl: primaryUrl,
                rawUrl: rawUrl,
                stream100kUrl: stream100kUrl,
                sources: sources,
                options: options,
                activeOptionIndex: typeof data.activeOptionIndex === 'number' ? data.activeOptionIndex : 0,
                autoSwitchedFromBroken: Boolean(data.autoSwitchedFromBroken),
                iframeUrl: iframeUrl,
                mediaType: mediaType
            };
        }

        // =====================================================================
        // SMART YOUTUBE ZERO-CONTROLS ISOLATION & POSTMESSAGE BRIDGE
        // =====================================================================
        const _ytBridge = {
            active: false,
            ytId: '',
            playing: true,
            muted: false,
            volume: 100,
            currentTime: 0,
            duration: 0,
            handshakeTimer: null
        };
        window._ytBridge = _ytBridge;

        function extractYouTubeIdFromUrl(url) {
            if (!url || typeof url !== 'string') return '';
            const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=)|youtube-nocookie\.com\/embed\/)([\w-]{11})/i);
            return (m && m[1]) ? m[1] : '';
        }

        function buildCleanYouTubeEmbedUrl(ytId) {
            const originParam = (window.location && window.location.origin && window.location.origin.indexOf('http') === 0)
                ? '&origin=' + encodeURIComponent(window.location.origin)
                : '';
            return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(ytId) +
                '?autoplay=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&enablejsapi=1' + originParam;
        }

        function sendYtCommand(func, args) {
            if (!_ytBridge.active || !iframePlayerEl || !iframePlayerEl.contentWindow) return;
            try {
                iframePlayerEl.contentWindow.postMessage(JSON.stringify({
                    event: 'command',
                    func: func,
                    args: args || []
                }), '*');
            } catch (e) {}
        }

        function updateYtShieldVisualState() {
            const shield = document.getElementById('ytTouchShield');
            if (!shield) return;
            if (!_ytBridge.playing) {
                shield.style.background = 'rgba(5, 10, 20, 0.78)';
                shield.style.backdropFilter = 'blur(6px)';
                shield.style.webkitBackdropFilter = 'blur(6px)';
            } else {
                shield.style.background = 'transparent';
                shield.style.backdropFilter = 'none';
                shield.style.webkitBackdropFilter = 'none';
            }
        }

        function syncYtBridgeIcons() {
            const pIcon = document.getElementById('playPauseIcon');
            const cIcon = document.getElementById('centerPlayIcon');
            const cOverlay = document.getElementById('centerPlayOverlay');
            const statusTxt = document.getElementById('playerStatusText');
            if (_ytBridge.playing) {
                const pauseSvg = '<rect x="6" y="4" width="4" height="16" fill="currentColor"></rect><rect x="14" y="4" width="4" height="16" fill="currentColor"></rect>';
                if (pIcon) pIcon.innerHTML = pauseSvg;
                if (cIcon) cIcon.innerHTML = pauseSvg;
                if (cOverlay) cOverlay.classList.add('hidden');
                if (statusTxt) statusTxt.textContent = 'يعمل الآن';
            } else {
                const playSvg = '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"></polygon>';
                if (pIcon) pIcon.innerHTML = playSvg;
                if (cIcon) cIcon.innerHTML = playSvg;
                if (cOverlay) cOverlay.classList.remove('hidden');
                if (statusTxt) statusTxt.textContent = 'متوقف مؤقتاً';
            }
            updateYtShieldVisualState();
        }

        function initYtBridgeHandshake() {
            if (!_ytBridge.active || !iframePlayerEl || !iframePlayerEl.contentWindow) return;
            try {
                iframePlayerEl.contentWindow.postMessage(JSON.stringify({
                    event: 'listening',
                    id: 1,
                    channel: 'widget'
                }), '*');
                sendYtCommand('addEventListener', ['onStateChange']);
                sendYtCommand('addEventListener', ['onReady']);
                sendYtCommand('playVideo', []);
            } catch (e) {}
        }

        window.addEventListener('message', function(e) {
            if (!_ytBridge.active || !e.data || typeof e.data !== 'string') return;
            if (e.data.indexOf('{') !== 0) return;
            try {
                const msg = JSON.parse(e.data);
                if (!msg) return;
                if (msg.event === 'onReady') {
                    sendYtCommand('playVideo', []);
                }
                if (msg.event === 'infoDelivery' && msg.info) {
                    const info = msg.info;
                    if (typeof info.currentTime === 'number' && isFinite(info.currentTime)) {
                        _ytBridge.currentTime = info.currentTime;
                    }
                    if (typeof info.duration === 'number' && isFinite(info.duration) && info.duration > 0) {
                        _ytBridge.duration = info.duration;
                    }
                    if (typeof info.muted === 'boolean') {
                        _ytBridge.muted = info.muted;
                    }
                    if (typeof info.volume === 'number') {
                        _ytBridge.volume = info.volume;
                    }
                    if (typeof info.playerState === 'number') {
                        if (info.playerState === 1) {
                            _ytBridge.playing = true;
                            bufferingOverlay.classList.add('hidden');
                            syncYtBridgeIcons();
                        } else if (info.playerState === 2 || info.playerState === 0) {
                            _ytBridge.playing = false;
                            syncYtBridgeIcons();
                        }
                    }
                    if (typeof updateVodProgressUI === 'function') {
                        updateVodProgressUI();
                    }
                }
            } catch (err) {}
        });

        // Remove/hide Iframe Player when playing native HLS/video
        function clearIframePlayer() {
            _ytBridge.active = false;
            _ytBridge.ytId = '';
            _ytBridge.currentTime = 0;
            _ytBridge.duration = 0;
            if (_ytBridge.handshakeTimer) {
                clearInterval(_ytBridge.handshakeTimer);
                _ytBridge.handshakeTimer = null;
            }
            const shield = document.getElementById('ytTouchShield');
            if (shield && shield.parentNode) {
                shield.parentNode.removeChild(shield);
            }
            if (iframePlayerEl && iframePlayerEl.parentNode) {
                iframePlayerEl.src = 'about:blank';
                iframePlayerEl.parentNode.removeChild(iframePlayerEl);
                iframePlayerEl = null;
            }
            const playerDeckEl = document.querySelector('.player-deck');
            if (playerDeckEl) {
                playerDeckEl.classList.remove('is-iframe-active');
                playerDeckEl.classList.remove('is-yt-iframe');
            }
            const hint = document.getElementById('iframeVodHint');
            if (hint) hint.classList.add('hidden');
            videoElement.style.display = '';
        }

        function unwrapTwoApiStackUrl(rawUrl) {
            if (!rawUrl || typeof rawUrl !== 'string') return '';
            var str = rawUrl.trim().replace(/\\\//g, '/');
            if (str.indexOf('{') === 0 || str.indexOf('[') === 0) return str;
            var loops = 0;
            while (str.indexOf('twoapistack.work') !== -1 && loops < 5) {
                loops++;
                var m = str.match(/[?&]url=([^&]+)/i) || str.match(/[?&]url=([\s\S]+)$/i);
                var ext = m && m[1] ? m[1].trim() : '';
                if (!ext) {
                    var idx = str.indexOf('url=');
                    if (idx !== -1) ext = str.slice(idx + 4).trim();
                }
                if (ext) {
                    try {
                        var dec = decodeURIComponent(ext);
                        if (dec.indexOf('http://') === 0 || dec.indexOf('https://') === 0) ext = dec;
                    } catch(e) {}
                    if (ext.indexOf('http://') === 0 || ext.indexOf('https://') === 0) {
                        str = ext.replace(/\\\//g, '/');
                        continue;
                    }
                }
                break;
            }
            return str.replace(/\\\//g, '/').trim();
        }

        // Mount Iframe Player inside #videoContainer when stream resolves to an embed/iframe
        function loadIframeStream(iframeUrl) {
            if (!iframeUrl) return;
            iframeUrl = unwrapTwoApiStackUrl(iframeUrl);
            if (!iframeUrl || iframeUrl.indexOf('twoapistack.work') !== -1) {
                showStreamError('', 'تعذر تشغيل هذا السيرفر حالياً، يرجى اختيار سيرفر آخر من قائمة الجودات');
                return;
            }
            if (hlsInstance) {
                hlsInstance.destroy();
                hlsInstance = null;
            }
            videoElement.pause();
            videoElement.removeAttribute('src');
            videoElement.style.display = 'none';
            errorOverlay.classList.add('hidden');
            bufferingOverlay.classList.remove('hidden');
            if (centerPlayOverlay) centerPlayOverlay.classList.add('hidden');

            const ytId = extractYouTubeIdFromUrl(iframeUrl);
            const isYouTubeEmbed = Boolean(ytId);
            if (isYouTubeEmbed) {
                iframeUrl = buildCleanYouTubeEmbedUrl(ytId);
                _ytBridge.active = true;
                _ytBridge.ytId = ytId;
                _ytBridge.playing = true;
                _ytBridge.currentTime = 0;
                _ytBridge.duration = 0;
            } else {
                _ytBridge.active = false;
                _ytBridge.ytId = '';
            }

            const playerDeckEl = document.querySelector('.player-deck');
            if (playerDeckEl) {
                playerDeckEl.classList.add('is-iframe-active');
                if (isYouTubeEmbed) {
                    playerDeckEl.classList.add('is-yt-iframe');
                    if (typeof setPlayerModeToVOD === 'function') setPlayerModeToVOD(true);
                } else {
                    playerDeckEl.classList.remove('is-yt-iframe');
                }
            }

            if (!iframePlayerEl) {
                iframePlayerEl = document.createElement('iframe');
                iframePlayerEl.id = 'mainIframePlayer';
                iframePlayerEl.setAttribute('allowfullscreen', 'true');
                iframePlayerEl.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
                videoContainer.appendChild(iframePlayerEl);
            }

            // Apply pointer-events:none + smart touch isolation shield when YouTube is active so YouTube's native UI never pops up
            iframePlayerEl.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;border:0;z-index:15;background:transparent;' +
                (isYouTubeEmbed ? 'pointer-events:none;' : '');

            let shield = document.getElementById('ytTouchShield');
            if (isYouTubeEmbed) {
                if (!shield) {
                    shield = document.createElement('div');
                    shield.id = 'ytTouchShield';
                    shield.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:16;background:transparent;cursor:pointer;touch-action:manipulation;transition:background 0.2s ease;';
                    videoContainer.appendChild(shield);
                }
                const hint = document.getElementById('iframeVodHint');
                if (hint) hint.classList.add('hidden');
            } else if (shield && shield.parentNode) {
                shield.parentNode.removeChild(shield);
            }

            const hideIframeBuffering = () => {
                bufferingOverlay.classList.add('hidden');
                if (isYouTubeEmbed) {
                    initYtBridgeHandshake();
                    syncYtBridgeIcons();
                }
            };
            iframePlayerEl.onload = hideIframeBuffering;
            setTimeout(hideIframeBuffering, 2400);

            if (_ytBridge.handshakeTimer) {
                clearInterval(_ytBridge.handshakeTimer);
                _ytBridge.handshakeTimer = null;
            }
            if (isYouTubeEmbed) {
                let handshakeAttempts = 0;
                _ytBridge.handshakeTimer = setInterval(() => {
                    handshakeAttempts++;
                    if (!_ytBridge.active || handshakeAttempts > 8) {
                        clearInterval(_ytBridge.handshakeTimer);
                        _ytBridge.handshakeTimer = null;
                        return;
                    }
                    initYtBridgeHandshake();
                }, 900);
            }

            const isLocalEndpoint = iframeUrl.indexOf('/api/') !== -1 || (API_BASE && iframeUrl.indexOf(API_BASE) === 0);
            iframePlayerEl.src = (!isYouTubeEmbed && isLocalEndpoint && typeof window._attachNetworkAuthParams === 'function')
                ? window._attachNetworkAuthParams(iframeUrl)
                : iframeUrl;
            document.getElementById('playerStatusText').textContent = isYouTubeEmbed ? 'يعمل الآن' : 'بث مدمج مباشر';
        }

        // =====================================================================
        // SHIMMER SKELETON LOADERS (هيكلة التحميل المتوهجة السريعة والفاخرة)
        // =====================================================================

        // 1. Shimmer Skeleton for TV / Radio Channels (Cards matching .channel-card)
        function renderChannelsSkeleton(count, msg) {
            const num = count || 9;
            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            let cardsHtml = '';
            for (let i = 0; i < num; i++) {
                cardsHtml += `
                    <div class="skeleton-channel-card" aria-hidden="true">
                        <div class="skeleton-ch-fav skeleton-shimmer-base"></div>
                        <div class="skeleton-ch-indicator skeleton-shimmer-base"></div>
                        <div class="skeleton-ch-logo skeleton-shimmer-base"></div>
                        <div class="skeleton-ch-title skeleton-shimmer-base"></div>
                        <div class="skeleton-ch-sub skeleton-shimmer-base"></div>
                    </div>
                `;
            }
            if (msg) {
                cardsHtml += `
                    <div class="skeleton-status-hint">
                        <span class="skeleton-status-pulse"></span>
                        <span>${escapeHtml(msg)}</span>
                    </div>
                `;
            }
            channelsGrid.innerHTML = cardsHtml;
        }

        // 2. Shimmer Skeleton for Sport Matches (Matching .match-rect-card)
        function renderMatchesSkeleton(count, msg) {
            const num = count || 4;
            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            let cardsHtml = '';
            for (let i = 0; i < num; i++) {
                cardsHtml += `
                    <div class="skeleton-match-card" aria-hidden="true">
                        <div class="skeleton-match-header">
                            <div class="skeleton-match-tournament skeleton-shimmer-base"></div>
                            <div class="skeleton-match-time skeleton-shimmer-base"></div>
                        </div>
                        <div class="skeleton-match-body">
                            <div class="skeleton-match-team">
                                <div class="skeleton-match-team-logo skeleton-shimmer-base"></div>
                                <div class="skeleton-match-team-name skeleton-shimmer-base"></div>
                            </div>
                            <div class="skeleton-match-score skeleton-shimmer-base"></div>
                            <div class="skeleton-match-team" style="flex-direction: row-reverse;">
                                <div class="skeleton-match-team-logo skeleton-shimmer-base"></div>
                                <div class="skeleton-match-team-name skeleton-shimmer-base"></div>
                            </div>
                        </div>
                        <div class="skeleton-match-footer">
                            <div class="skeleton-match-channel-pill skeleton-shimmer-base"></div>
                            <div class="skeleton-match-cta-pill skeleton-shimmer-base"></div>
                        </div>
                    </div>
                `;
            }
            if (msg) {
                cardsHtml += `
                    <div class="skeleton-status-hint">
                        <span class="skeleton-status-pulse"></span>
                        <span>${escapeHtml(msg)}</span>
                    </div>
                `;
            }
            channelsGrid.innerHTML = cardsHtml;
        }

        // 3. Shimmer Skeleton for Movies & Series Cinema Posters (Matching .vod-poster-card)
        function renderVodSkeleton(count, msg) {
            const num = count || 10;
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            channelsGrid.classList.add('vod-poster-grid');
            let cardsHtml = '';
            for (let i = 0; i < num; i++) {
                cardsHtml += `
                    <div class="skeleton-vod-card" aria-hidden="true">
                        <div class="skeleton-vod-backdrop skeleton-shimmer-base"></div>
                        <div class="skeleton-vod-top">
                            <div class="skeleton-vod-tag-quality skeleton-shimmer-base"></div>
                            <div class="skeleton-vod-tag-star skeleton-shimmer-base"></div>
                        </div>
                        <div class="skeleton-vod-center-btn skeleton-shimmer-base"></div>
                        <div class="skeleton-vod-bottom">
                            <div class="skeleton-vod-title skeleton-shimmer-base"></div>
                            <div class="skeleton-vod-footer">
                                <div class="skeleton-vod-sub skeleton-shimmer-base"></div>
                                <div class="skeleton-vod-btn skeleton-shimmer-base"></div>
                            </div>
                        </div>
                    </div>
                `;
            }
            if (msg) {
                cardsHtml += `
                    <div class="skeleton-status-hint">
                        <span class="skeleton-status-pulse"></span>
                        <span>${escapeHtml(msg)}</span>
                    </div>
                `;
            }
            channelsGrid.innerHTML = cardsHtml;
        }

        // 4. Shimmer Skeleton for Series Episodes
        function renderEpisodesSkeleton(count, msg) {
            renderChannelsSkeleton(count || 6, msg);
        }

        // Unified smart skeleton loader based on explicit type or currentMode
        function renderGridLoading(msg, targetType) {
            const type = targetType || currentMode;
            if (type === 'matches') {
                renderMatchesSkeleton(4, msg || 'جاري جلب جدول مباريات اليوم...');
            } else if (type === 'vod' || type === 'movies') {
                renderVodSkeleton(10, msg || 'جاري جلب الأفلام والمسلسلات...');
            } else {
                renderChannelsSkeleton(9, msg || 'جاري جلب البث المباشر...');
            }
        }

        const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

        // IntersectionObserver for zero-network offscreen images (including horizontal scroll strips)
        const _lazyImgObserver = ('IntersectionObserver' in window)
            ? new IntersectionObserver(function(entries, obs) {
                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        const realSrc = img.getAttribute('data-lazy-src');
                        if (realSrc) {
                            img.removeAttribute('data-lazy-src');
                            img.src = realSrc;
                        }
                        obs.unobserve(img);
                    }
                }
            }, { rootMargin: '500px' })
            : null;

        function observeLazyImages(container) {
            if (!container) return;
            const imgs = container.querySelectorAll('img[data-lazy-src]');
            for (let i = 0; i < imgs.length; i++) {
                if (_lazyImgObserver) {
                    _lazyImgObserver.observe(imgs[i]);
                } else {
                    const s = imgs[i].getAttribute('data-lazy-src');
                    if (s) {
                        imgs[i].removeAttribute('data-lazy-src');
                        imgs[i].src = s;
                    }
                }
            }
        }

        // Dynamic SVG Channel Emblem Generator for channels without upstream logos
        window.generateSmartChannelSvgLogo = function(rawTitle) {
            const clean = String(rawTitle || 'TV')
                .replace(/^\|?[a-z]{2,4}\|?\s*[-:|]\s*/i, '')
                .replace(/📡|MASSTV|•|\(.*?\)|\[.*?\]/gi, '')
                .trim();
            const shortLabel = (clean || 'LIVE TV').slice(0, 14);
            const safeText = shortLabel
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 110" width="160" height="110"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><rect width="160" height="110" rx="18" fill="url(#bg)" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.45"/><circle cx="80" cy="38" r="16" fill="#38bdf8" fill-opacity="0.18" stroke="#38bdf8" stroke-width="1.6"/><polygon points="75,31 89,38 75,45" fill="#38bdf8"/><text x="80" y="82" text-anchor="middle" fill="#f8fafc" font-family="Cairo,Tajawal,sans-serif" font-weight="900" font-size="14">${safeText}</text></svg>`;
            return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
        };

        // Smart Brand Logo Finder by Channel Title (beIN, Alkass, Thmanyah, SSC)
        function detectBrandChannelLogoUrl(titleHint) {
            const t = String(titleHint || '').toLowerCase();
            if (!t) return '';
            const numMatch = t.match(/(\d+)/);
            const num = numMatch ? parseInt(numMatch[1], 10) : 1;
            if (t.indexOf('bein') !== -1 || t.indexOf('بي إن') !== -1 || t.indexOf('بي ان') !== -1) {
                const chNum = (num >= 1 && num <= 9) ? num : 1;
                return `https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2Flive_tv_beinsport${chNum}.png&w=240&output=webp`;
            }
            if (t.indexOf('alkass') !== -1 || t.indexOf('alkaas') !== -1 || t.indexOf('الكاس') !== -1 || t.indexOf('الكأس') !== -1) {
                const kassId = num === 2 ? 'live_tv_alkaas2' : (num >= 3 ? 'live_tv_alkaas4' : 'live_tv_alkaas1');
                return `https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2F${kassId}.png&w=240&output=webp`;
            }
            if (t.indexOf('thmanyah') !== -1 || t.indexOf('thamanya') !== -1 || t.indexOf('ثمانية') !== -1 || t.indexOf('ثمانيه') !== -1) {
                const thmId = num === 2
                    ? 'live_tv_panel_3be9ec6c73ec25174edae53bca13d544.png%3Fv%3D1790521648'
                    : (num === 3
                        ? 'live_tv_panel_dd37ff862b7845bd1dbe86c6e2b6cc1d.png%3Fv%3D1790521639'
                        : 'live_tv_panel_9df3b16322fceee120cf2f1493d86bf6.png%3Fv%3D1790521656');
                return `https://images.weserv.nl/?url=http%3A%2F%2Flogo.twoapistack.work%2Fimg%2Fchannels%2F${thmId}&w=240&output=webp`;
            }
            return '';
        }

        // Smart Logo URL Resolver & Multi-Stage Fallback for Mobile Browsers
        function resolveMediaLogo(rawUrl, fallbackLocal, targetWidth, titleHint) {
            const isBlankPlaceholder = !fallbackLocal || /^img\/c[1-9]\.(jpg|webp|png)$/i.test(String(fallbackLocal).trim());
            const brandLogo = detectBrandChannelLogoUrl(titleHint);
            const defImg = brandLogo || (isBlankPlaceholder
                ? window.generateSmartChannelSvgLogo(titleHint || 'SAMI TV')
                : fallbackLocal);
            if (!rawUrl || typeof rawUrl !== 'string') {
                return { primary: defImg, backup: '', local: defImg };
            }
            let clean = rawUrl.trim();
            if (!clean || /^img\/c[1-9]\.(jpg|webp|png)$/i.test(clean)) {
                return { primary: defImg, backup: '', local: defImg };
            }
            if (clean.charAt(0) === '/') {
                clean = API_BASE + clean;
            }
            let primary = clean;
            if (targetWidth && primary.indexOf('weserv.nl') !== -1) {
                primary = primary.replace(/([?&])w=\d+/i, '$1w=' + targetWidth);
            }
            let backup = '';
            const urlParamMatch = clean.match(/[?&]url=([^&]+)/i);
            if (urlParamMatch && urlParamMatch[1]) {
                try {
                    const decodedInner = decodeURIComponent(urlParamMatch[1]);
                    if (decodedInner.indexOf('http') === 0) {
                        backup = decodedInner;
                    } else if (decodedInner.indexOf('//') === -1 && decodedInner.indexOf('.') !== -1) {
                        backup = 'http://' + decodedInner;
                    }
                } catch (e) {}
            }
            return { primary: primary, backup: backup, local: defImg };
        }

        window._handleLogoErr = function(imgEl) {
            if (!imgEl) return;
            const backup = imgEl.getAttribute('data-backup-src') || '';
            const rawLocal = imgEl.getAttribute('data-local-src') || '';
            const local = (!rawLocal || /^img\/c[1-4]\.jpg$/i.test(rawLocal))
                ? window.generateSmartChannelSvgLogo(imgEl.getAttribute('alt') || 'SAMI TV')
                : rawLocal;
            const stage = parseInt(imgEl.getAttribute('data-err-stage') || '0', 10);
            const isUnsafeHost = !backup || /asd\.rest|shooflive|24tv\.tn|highperformanceconnect|tvtrips\.xyz|\.onion/i.test(backup);

            if (stage === 0 && backup && !isUnsafeHost && imgEl.src !== backup) {
                imgEl.setAttribute('data-err-stage', '1');
                imgEl.src = backup;
                return;
            }

            imgEl.onerror = null;
            imgEl.setAttribute('data-err-stage', '2');
            if (imgEl.src !== local) {
                imgEl.src = local;
            }
        };

        // Render Channel Cards inside #channelsGrid with Batched DocumentFragment & Lazy Images
        function renderChannelsList(list, isQuick9) {
            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            channelsGrid.innerHTML = '';
            if (!list || list.length === 0) {
                channelsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; padding: 30px 16px; text-align: center; color: var(--text-muted); font-weight: 700;">
                        لا توجد قنوات مطابقة في هذا القسم حالياً.
                    </div>
                `;
                return;
            }

            activePlaylist = list;
            renderQuickChannelsStrip(list);

            const BATCH_SIZE = 24;
            let renderedCount = 0;

            function appendNextBatch() {
                const oldMoreBtn = channelsGrid.querySelector('.load-more-ch-btn');
                if (oldMoreBtn) oldMoreBtn.remove();

                const frag = document.createDocumentFragment();
                const limit = Math.min(renderedCount + BATCH_SIZE, list.length);

                for (let index = renderedCount; index < limit; index++) {
                    const ch = list[index];
                    if (isQuick9 && currentQuickFilter !== 'all' && ch.category !== currentQuickFilter) continue;

                    const chId = ch.apiChannelId || ch.id;
                    const isCurrent = currentPlayingItem && String(currentPlayingItem.id) === String(chId);
                    const isFav = isChannelFavorite(chId);

                    const logoInfo = resolveMediaLogo(ch.logo || ch.image, 'img/c4.jpg', 96, ch.name);
                    const badgeText = ch.badge || ch.res || (ch.isRadio ? 'بث إذاعي نقي' : 'بث مباشر');
                    const isMultiQualityBadge = String(badgeText).indexOf('كل الجودات') !== -1;

                    const card = document.createElement('div');
                    card.className = `channel-card ${isCurrent ? 'active' : ''}`;
                    card.dataset.index = index;

                    card.innerHTML = `
                        <button type="button" class="fav-star-btn" title="${isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}" style="position: absolute; top: 6px; left: 7px; z-index: 4; width: 24px; height: 24px; border-radius: 50%; border: 1px solid ${isFav ? 'rgba(250, 204, 21, 0.55)' : 'rgba(255,255,255,0.14)'}; background: ${isFav ? 'rgba(250, 204, 21, 0.2)' : 'rgba(0,0,0,0.35)'}; color: ${isFav ? '#facc15' : '#94a3b8'}; display: flex; align-items: center; justify-content: center; font-size: 12px; cursor: pointer; padding: 0; line-height: 1;">
                            ${isFav ? '★' : '☆'}
                        </button>
                        <div class="ch-live-indicator">
                            <span class="live-dot" style="width:5px; height:5px;"></span>
                            <span>${isCurrent ? 'يعمل' : (ch.isRadio ? 'راديو' : 'مباشر')}</span>
                        </div>
                        <div class="ch-logo-container">
                            <img ${index < 12 ? `src="${escapeHtml(logoInfo.primary)}" fetchpriority="high" loading="eager"` : `src="${BLANK_IMG}" data-lazy-src="${escapeHtml(logoInfo.primary)}"`} data-backup-src="${escapeHtml(logoInfo.backup)}" data-local-src="${escapeHtml(logoInfo.local)}" referrerpolicy="no-referrer" class="ch-logo-img" alt="${escapeHtml(ch.name)}" decoding="async" onerror="window._handleLogoErr(this);">
                        </div>
                        <div class="ch-meta-title" title="${escapeHtml(ch.name)}">${escapeHtml(ch.name)}</div>
                        <div class="ch-meta-res" style="${isMultiQualityBadge ? 'color:#10b981;font-weight:800;border-color:rgba(16,185,129,0.35);background:rgba(16,185,129,0.1);' : ''}">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>
                            <span>${escapeHtml(badgeText)}</span>
                        </div>
                    `;

                    const favBtn = card.querySelector('.fav-star-btn');
                    if (favBtn) {
                        favBtn.addEventListener('click', (e) => {
                            e.stopPropagation();
                            const nowFav = toggleFavoriteChannel(ch);
                            favBtn.innerHTML = nowFav ? '★' : '☆';
                            favBtn.style.color = nowFav ? '#facc15' : '#94a3b8';
                            favBtn.style.background = nowFav ? 'rgba(250, 204, 21, 0.2)' : 'rgba(0,0,0,0.35)';
                            favBtn.style.borderColor = nowFav ? 'rgba(250, 204, 21, 0.55)' : 'rgba(255,255,255,0.14)';
                            if (currentMode === 'favorites') {
                                loadFavoriteChannelsSection();
                            }
                        });
                    }

                    card.addEventListener('click', () => {
                        switchChannelFromList(index, true);
                    });

                    frag.appendChild(card);
                }

                renderedCount = limit;

                if (renderedCount < list.length) {
                    const moreBtn = document.createElement('button');
                    moreBtn.type = 'button';
                    moreBtn.className = 'action-link-btn load-more-ch-btn';
                    moreBtn.style.cssText = 'grid-column: 1 / -1; padding: 11px 20px; border-radius: 12px; cursor: pointer; font-family: inherit; font-size: 12.5px; font-weight: 800; text-align: center; margin-top: 4px;';
                    moreBtn.textContent = `عرض المزيد من القنوات (${list.length - renderedCount} قناة متبقية) ⬇️`;
                    moreBtn.addEventListener('click', appendNextBatch);
                    frag.appendChild(moreBtn);
                }

                channelsGrid.appendChild(frag);
                observeLazyImages(channelsGrid);
            }

            appendNextBatch();
        }

        // Render Fast Horizontal Channel Chips (Lightweight & Instant)
        function renderQuickChannelsStrip(list) {
            const strip = document.getElementById('quickChannelsStrip');
            if (!strip) return;
            const recentList = readLocalCache(CACHE_KEYS.RECENT_CHANNELS, []);
            const sourceList = (list && list.length > 0)
                ? list.slice(0, 16)
                : (recentList.length > 0 ? recentList.slice(0, 16) : CHANNELS_DATA);

            strip.innerHTML = '';
            const frag = document.createDocumentFragment();
            sourceList.forEach((ch, idx) => {
                const chId = ch.apiChannelId || ch.id;
                const isCurrent = currentPlayingItem && String(currentPlayingItem.id) === String(chId);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `quick-ch-chip ${isCurrent ? 'active' : ''}`;
                btn.dataset.index = idx;
                const shortName = String(ch.name || '').replace(' SPORT', '').replace(' SPORTS', '').trim();
                btn.innerHTML = `<span class="chip-dot"></span><span>${escapeHtml(shortName)}</span>`;
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    activePlaylist = sourceList;
                    switchChannelFromList(idx, true);
                });
                frag.appendChild(btn);
            });
            strip.appendChild(frag);
        }

        // Render Server / Quality Sources Strip (`4K / FHD / HD / SD / LOW`) + Sync #streamQualitySelect (Identical to Official Page)
        function renderServerSourcesUI(parsed, activeIdx) {
            const hasDirectSources = parsed.sources && parsed.sources.length > 0;
            const hasBackendOptions = parsed.options && parsed.options.length > 0;

            let items = [];
            if (hasDirectSources && (!hasBackendOptions || parsed.sources.length >= parsed.options.length)) {
                items = parsed.sources.map((s, i) => ({
                    idx: typeof s.index === 'number' ? s.index : i,
                    label: s.baseLabel || s.label || ('سيرفر ' + (i + 1)),
                    fullLabel: s.label || ('سيرفر ' + (i + 1)),
                    type: 'source',
                    data: s
                }));
            } else if (hasBackendOptions) {
                items = parsed.options.map((o, i) => ({
                    idx: typeof o.index === 'number' ? o.index : i,
                    label: o.baseLabel || o.label || o.quality || ('سيرفر ' + (i + 1)),
                    fullLabel: o.label || o.quality || ('سيرفر ' + (i + 1)),
                    type: 'option',
                    data: o
                }));
            }

            // Filter out any "Auto / تلقائي" quality option so all qualities are strictly fixed and manual
            items = items.filter(item => {
                const lbl = String((item.label || '') + ' ' + (item.fullLabel || '') + ' ' + (item.data && item.data.quality || '')).toLowerCase();
                return lbl.indexOf('تلقائي') === -1 && lbl.indexOf('تلقائيه') === -1 && lbl.indexOf('auto') === -1;
            });

            window._force100kMode = false;
            window._autoEcoActive = false;

            if (serverSourcesStrip) {
                if (items.length > 0) {
                    serverSourcesStrip.style.display = 'flex';
                    serverSourcesStrip.innerHTML = '';

                    // Real Quality / Server Chips (`🟣 4K UHD`, `🟢 FHD 1080p`, `🔵 HD 720p`, `🟡 SD 480p`, `🟠 LOW نت ضعيف`)
                    items.forEach(item => {
                        const chip = document.createElement('button');
                        chip.type = 'button';
                        const isBroken = item.data && item.data.healthy === false;
                        const isCurrentQuality = (item.idx === activeIdx);
                        chip.className = `quick-ch-chip ${isCurrentQuality ? 'active' : ''}`;
                        if (isBroken) {
                            chip.style.opacity = '0.75';
                            chip.style.borderColor = 'rgba(239, 68, 68, 0.45)';
                            chip.style.color = '#f87171';
                        }
                        const dotColor = isBroken ? '#ef4444' : '#10b981';
                        const statusTag = isBroken ? ' <span style="font-size:10px;color:#f87171;font-weight:700;">(404)</span>' : '';
                        const displayLabel = String(item.label || item.fullLabel || '');
                        chip.innerHTML = `<span class="chip-dot" style="background:${dotColor};"></span><span>${escapeHtml(displayLabel)}${statusTag}</span>`;
                        chip.title = isBroken ? `${displayLabel} — معطل (${item.data.reason || '404'})` : (item.data && item.data.latencyMs ? `${displayLabel} — استجابة ${item.data.latencyMs}ms` : `التبديل إلى ${displayLabel}`);
                        chip.addEventListener('click', () => {
                            if (currentPlayingItem) currentPlayingItem._manualSelect = true;
                            if (item.data && item.data.shortQuality) {
                                window._preferredShortQuality = item.data.shortQuality;
                            }
                            clearInvisibleQualityStepUpMonitor();
                            selectServerOrQualityOption(item.idx, false, false);
                        });
                        serverSourcesStrip.appendChild(chip);
                    });
                } else {
                    serverSourcesStrip.style.display = 'none';
                    serverSourcesStrip.innerHTML = '';
                }
            }

            // Populate #streamQualitySelect with ONLY Real Channel Qualities
            const qSelect = document.getElementById('streamQualitySelect');
            if (qSelect) {
                qSelect.innerHTML = '';
                items.forEach(item => {
                    const opt = document.createElement('option');
                    opt.value = 'srv_' + item.idx;
                    opt.textContent = item.label || item.fullLabel;
                    if (item.idx === activeIdx) {
                        opt.selected = true;
                    }
                    qSelect.appendChild(opt);
                });
            }
        }

        function get100kStreamUrlForCurrentItem() {
            if (!currentPlayingItem) return '';
            if (currentPlayingItem.stream100kUrl) {
                return typeof window._attachNetworkAuthParams === 'function'
                    ? window._attachNetworkAuthParams(currentPlayingItem.stream100kUrl)
                    : currentPlayingItem.stream100kUrl;
            }
            const pUrl = currentPlayingItem.primaryUrl || '';
            if (pUrl.indexOf('/api/stream-proxy?') !== -1) {
                const u = pUrl + (pUrl.indexOf('onlyLowest=') === -1 ? '&onlyLowest=1' : '');
                return typeof window._attachNetworkAuthParams === 'function' ? window._attachNetworkAuthParams(u) : u;
            }
            const rUrl = currentPlayingItem.rawUrl || pUrl;
            if (rUrl && rUrl.indexOf('http') === 0) {
                const u = (currentPlayingItem.apiBase || API_BASE) + '/api/stream-proxy?url=' + encodeURIComponent(rUrl) + '&onlyLowest=1';
                return typeof window._attachNetworkAuthParams === 'function' ? window._attachNetworkAuthParams(u) : u;
            }
            return '';
        }

        function activateOrToggle100kStream(enable100k) {
            if (!currentPlayingItem) return;
            window._force100kMode = Boolean(enable100k);
            const qSelect = document.getElementById('streamQualitySelect');
            if (enable100k) {
                const target100k = get100kStreamUrlForCurrentItem();
                if (target100k) {
                    if (qSelect) qSelect.value = '100k';
                    loadStreamUrl(target100k, currentPlayingItem.primaryUrl || currentPlayingItem.rawUrl || '', false);
                }
            } else {
                const normalUrl = currentPlayingItem.primaryUrl || currentPlayingItem.rawUrl || '';
                if (normalUrl) {
                    loadStreamUrl(normalUrl, currentPlayingItem.rawUrl || '', false);
                }
            }
        }

        // Switch server/quality from either #streamQualitySelect, #serverSourcesStrip, Auto-Failover, or Invisible Auto Step-Up
        async function selectServerOrQualityOption(optionIdx, isAutoFailover, isSilentSeamlessSwap) {
            if (!currentPlayingItem) return false;
            currentPlayingItem.activeSourceIdx = optionIdx;

            // 1. If `sources` array already has multiple direct URLs (`{ index, label, url, rawUrl }`) for this optionIdx
            const matchedSource = (currentPlayingItem.sources && currentPlayingItem.sources.length > 1)
                ? (currentPlayingItem.sources.find(s => s.index === optionIdx || s.optionIndex === optionIdx) || currentPlayingItem.sources[optionIdx])
                : null;
            if (matchedSource && matchedSource.url) {
                const srcObj = matchedSource;
                currentPlayingItem.primaryUrl = typeof window._attachNetworkAuthParams === 'function' ? window._attachNetworkAuthParams(srcObj.url) : srcObj.url;
                currentPlayingItem.rawUrl = srcObj.rawUrl || srcObj.url;
                let s100k = '';
                if (srcObj.url.indexOf('/api/stream-proxy?') !== -1) {
                    s100k = srcObj.url + (srcObj.url.indexOf('onlyLowest=') === -1 ? '&onlyLowest=1' : '');
                } else {
                    s100k = (currentPlayingItem.apiBase || API_BASE) + '/api/stream-proxy?url=' + encodeURIComponent(srcObj.rawUrl || srcObj.url) + '&onlyLowest=1';
                }
                currentPlayingItem.stream100kUrl = typeof window._attachNetworkAuthParams === 'function' ? window._attachNetworkAuthParams(s100k) : s100k;
                renderServerSourcesUI({ sources: currentPlayingItem.sources, options: currentPlayingItem.options }, optionIdx);
                const cleanLbl = String(srcObj.label || '').replace(/^[🟣🟢🔵🟡🟠⚡📡]+\s*/, '');
                document.getElementById('activeStreamLabel').innerHTML = cleanLbl
                    ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -1px; margin-left: 4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>${cleanLbl}`
                    : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -1px; margin-left: 4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>سيرفر عالي الجودة';
                const urlToPlay = (window._force100kMode && currentPlayingItem.stream100kUrl) ? currentPlayingItem.stream100kUrl : currentPlayingItem.primaryUrl;
                if (isSilentSeamlessSwap) {
                    performInvisibleQualityStepUp(urlToPlay, srcObj.rawUrl, cleanLbl);
                } else {
                    loadStreamUrl(urlToPlay, srcObj.rawUrl, false);
                }
                return true;
            }

            // 2. Otherwise resolve selected `optionIndex` from backend (`/api/resolve-channel` or `/api/vod/resolve`)
            if (!isSilentSeamlessSwap) {
                errorOverlay.classList.add('hidden');
                bufferingOverlay.classList.remove('hidden');
                document.getElementById('playerStatusText').textContent = isAutoFailover
                    ? `جاري التحويل التلقائي الذكي للسيرفر الأسرع استجابة #${optionIdx + 1}...`
                    : 'جاري تبديل السيرفر والجودة...';
            }

            try {
                const isVod = currentPlayingItem.type === 'vod';
                let currentBase = currentPlayingItem.apiBase || API_BASE;
                const endpoint = isVod ? (currentBase + '/api/vod/resolve') : (currentBase + '/api/resolve-channel');
                const chUrl = currentPlayingItem.channelUrl || currentPlayingItem.url || '';
                const chAgent = currentPlayingItem.channelAgent || currentPlayingItem.agent || '';
                const chBackup = currentPlayingItem.channelBackup || currentPlayingItem.backup || '';
                const payload = isVod
                    ? { id: currentPlayingItem.id, episodeId: currentPlayingItem.id, isEpisode: Boolean(currentPlayingItem.isEpisode), optionIndex: optionIdx }
                    : {
                        channelId: currentPlayingItem.id,
                        channelName: currentPlayingItem.name,
                        channelUrl: chUrl,
                        channelAgent: chAgent,
                        channelBackup: chBackup,
                        url: chUrl,
                        agent: chAgent,
                        backup: chBackup,
                        optionIndex: optionIdx,
                        autoProbe: false,
                        manualSelect: true
                    };

                let data = null;
                try {
                    const res = await fetch(endpoint, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    if (res.ok) {
                        const d = await res.json();
                        if (d && (d.streamUrl || d.proxiedStreamUrl || d.iframeUrl)) {
                            data = d;
                        }
                    }
                } catch (e) {}

                // Fallback to FALLBACK_API_BASE if primary failed
                if (!data && FALLBACK_API_BASE && FALLBACK_API_BASE !== currentBase) {
                    try {
                        const altEndpoint = isVod ? (FALLBACK_API_BASE + '/api/vod/resolve') : (FALLBACK_API_BASE + '/api/resolve-channel');
                        const altRes = await fetch(altEndpoint, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        if (altRes.ok) {
                            const d = await altRes.json();
                            if (d && (d.streamUrl || d.proxiedStreamUrl || d.iframeUrl)) {
                                data = d;
                                currentBase = FALLBACK_API_BASE;
                                currentPlayingItem.apiBase = FALLBACK_API_BASE;
                            }
                        }
                    } catch (e) {}
                }

                if (data) {
                    const parsed = parseResolvedData(data, currentBase);
                    if (parsed.sources && parsed.sources.length > 1) {
                        currentPlayingItem.sources = parsed.sources;
                    }
                    if (parsed.options && parsed.options.length > 0) {
                        currentPlayingItem.options = parsed.options;
                    }

                    // If this option resolved to an invalid stream ("1") or unsupported DASH (.mpd), advance automatically
                    const isUnsupportedDash = parsed.mediaType === 'dash' || (parsed.rawUrl && parsed.rawUrl.indexOf('.mpd') !== -1);
                    if ((!parsed.primaryUrl && !parsed.iframeUrl) || (isUnsupportedDash && parsed.options && parsed.options.length > optionIdx + 1)) {
                        if (triggerNextSourceFailover()) {
                            return true;
                        }
                    }

                    currentPlayingItem.mediaType = parsed.mediaType || '';
                    currentPlayingItem.primaryUrl = parsed.primaryUrl || '';
                    currentPlayingItem.rawUrl = parsed.rawUrl || '';
                    currentPlayingItem.stream100kUrl = parsed.stream100kUrl || '';
                    renderServerSourcesUI({ sources: currentPlayingItem.sources, options: currentPlayingItem.options }, optionIdx);

                    if (parsed.mediaType === 'iframe' && parsed.iframeUrl) {
                        loadIframeStream(parsed.iframeUrl);
                        return true;
                    } else if (window._force100kMode && parsed.stream100kUrl) {
                        loadStreamUrl(parsed.stream100kUrl, parsed.primaryUrl || parsed.rawUrl, false);
                        return true;
                    } else if (parsed.primaryUrl) {
                        loadStreamUrl(parsed.primaryUrl, parsed.rawUrl, false);
                        return true;
                    } else if (parsed.rawUrl) {
                        loadStreamUrl(parsed.rawUrl, '', true);
                        return true;
                    }
                }
            } catch (err) {}

            // If this option failed during auto-failover, try advancing to the next option
            if (!triggerNextSourceFailover()) {
                showStreamError('', 'تعذر الاتصال بالسيرفر البديل حالياً.');
            }
            return false;
        }

        // Disabled automatic quality/server failover: never switch between 4K / FHD / HD / SD / LOW without explicit user click
        function triggerNextSourceFailover() {
            return false;
        }

        // ---------------------------------------------------------------------
        // Multi-Layer Cryptographic Stream Vault (RC4-Drop1024 + Split-Key DOM Lock)
        // ---------------------------------------------------------------------
        const _0xVaultMatrix = {
            1: [225, 2, 125, 221, 57, 217, 115, 73, 74, 120, 29, 1, 149, 191, 0, 34, 47, 134, 140, 110, 217, 125, 135, 77, 181, 72, 157, 143, 147, 86, 21, 90, 165, 162, 195, 21, 56, 190, 104, 44, 249, 102, 145, 26, 150, 109, 75, 144, 240, 122, 37, 130, 92, 95, 14, 238, 170, 178, 70, 146, 226, 99, 107, 223, 62, 248, 185, 103, 137, 2, 135, 165, 53],
            2: [45, 28, 160, 184, 41, 243, 169, 102, 216, 69, 107, 133, 119, 206, 33, 38, 197, 130, 88, 4, 79, 136, 190, 108, 245, 119, 30, 161, 241, 52, 236, 235, 203, 193, 211, 152, 220, 158, 55, 125, 42, 37, 46, 64, 168, 161, 201, 14, 143, 141, 233, 178, 68, 221, 63, 202, 246, 245, 176, 13, 89, 216, 206, 162, 187, 49, 43, 91, 240, 11, 214, 105, 17],
            3: [26, 60, 48, 209, 14, 150, 26, 122, 197, 254, 236, 160, 103, 61, 131, 47, 158, 79, 53, 16, 93, 8, 47, 35, 230, 115, 74, 50, 45, 76, 95, 10, 113, 146, 227, 156, 141, 239, 227, 100, 222, 79, 23, 213, 238, 140, 119, 225, 26, 184, 136, 52, 180, 82, 80, 231, 194, 142, 179, 153, 169, 228, 118, 210, 170, 75, 154, 112, 255, 126, 23, 187, 93],
            4: [5, 202, 178, 94, 190, 125, 14, 245, 14, 54, 108, 84, 230, 96, 144, 27, 80, 186, 160, 13, 146, 152, 72, 234, 41, 214, 232, 23, 28, 148, 119, 0, 211, 228, 109, 203, 52, 74, 196, 1, 109, 34, 90, 70, 144, 235, 129, 101, 100, 0, 138, 62, 79, 248, 104, 63, 99, 255, 90, 130, 120, 37, 122, 236, 115, 88, 35, 158, 187, 103, 180, 19, 143],
            5: [94, 41, 203, 12, 137, 3, 88, 139, 13, 24, 142, 46, 218, 186, 237, 59, 77, 241, 98, 202, 108, 139, 55, 213, 203, 29, 165, 125, 93, 252, 140, 26, 64, 185, 51, 229, 252, 116, 25, 0, 216, 16, 154, 219, 180, 207, 7, 233, 236, 5, 214, 38, 61, 239, 148, 156, 17, 86, 130, 132, 174, 225, 180, 233, 46, 251, 241, 35, 242, 195, 6],
            6: [109, 126, 19, 172, 212, 42, 116, 130, 177, 57, 25, 210, 248, 184, 193, 76, 70, 209, 74, 77, 187, 4, 20, 135, 189, 244, 209, 87, 194, 254, 61, 139, 241, 138, 171, 220, 31, 199, 70, 89, 227, 35, 26, 132, 68, 245, 9, 115, 23, 93, 106, 18, 31, 81, 159, 5, 171, 242, 83, 111, 15, 82, 154, 131, 187, 35, 209, 109, 194, 232, 223, 51, 96],
            7: [55, 94, 88, 133, 95, 81, 56, 15, 53, 255, 154, 133, 167, 76, 132, 59, 77, 39, 42, 99, 138, 21, 234, 21, 221, 236, 208, 237, 13, 235, 67, 254, 78, 61, 189, 190, 93, 48, 195, 205, 66, 1, 162, 104, 0, 5, 217, 86, 221, 182, 35, 43, 132, 240, 227, 236, 229, 58, 140, 12, 52, 22, 146, 116, 26, 127, 34, 239, 206, 153, 106, 225, 59],
            8: [218, 177, 134, 75, 93, 8, 49, 42, 210, 140, 47, 6, 134, 152, 29, 8, 144, 109, 124, 210, 245, 213, 30, 82, 197, 55, 24, 199, 161, 117, 177, 115, 66, 232, 155, 71, 18, 247, 26, 3, 195, 102, 58, 85, 76, 47, 25, 244, 144, 187, 198, 67, 181, 109, 102, 204, 242, 228, 183, 158, 55, 56, 107, 66, 203, 90, 160, 93, 213, 181, 8, 55, 24],
            9: [234, 83, 212, 109, 209, 114, 97, 20, 74, 176, 49, 147, 92, 171, 242, 80, 174, 25, 166, 124, 212, 47, 43, 37, 209, 115, 112, 127, 97, 1, 231, 223, 41, 223, 212, 99, 10, 189, 24, 39, 85, 45, 89, 63, 81, 152, 24, 164, 28, 0, 34, 140, 206, 233, 99, 62, 182, 79, 204, 102, 201, 54, 165, 219, 194, 8, 149, 180, 129, 193, 151, 67, 8]
        };

        let _0xEnvVerified = true;

        (function _0xVerifyHotspotPackage() {
            try {
                var p = window.location.protocol || '';
                if (p !== 'http:' && p !== 'https:') {
                    _0xEnvVerified = false;
                    return;
                }
                fetch('api.json', { method: 'GET', cache: 'no-store' })
                    .then(function(r) {
                        if (!r.ok && r.status === 404) {
                            return fetch('login.html', { method: 'HEAD', cache: 'no-store' });
                        }
                        return r;
                    })
                    .then(function(r2) {
                        if (r2 && !r2.ok && r2.status === 404) {
                            _0xEnvVerified = false;
                        }
                    })
                    .catch(function() {});
            } catch (e) {}
        })();

        function _0xDeriveDomIdentity() {
            try {
                var proto = window.location.protocol || '';
                if (!_0xEnvVerified || (proto !== 'http:' && proto !== 'https:') || !window.location.hostname) {
                    return 'INVALID_ENV';
                }
                var ftr = document.querySelector('.footer-credits');
                if (!ftr) return 'MISSING_FTR';
                var st = window.getComputedStyle ? window.getComputedStyle(ftr) : null;
                if (st && (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.1)) {
                    return 'HIDDEN_FTR';
                }
                var txt = (ftr.textContent || '') + ' ' + (document.title || '');
                if (txt.indexOf('سامي العريقي') === -1 || txt.indexOf('سامي بلس') === -1) {
                    return 'TAMPERED_BRAND';
                }
                var mP2 = txt.match(/776668370/);
                var mYr = txt.match(/2026/);
                if (!mP2 || !mYr) {
                    return 'TAMPERED_KEYS';
                }
                return 'SHABAB-NET|734440107|' + mP2[0] + '|' + mYr[0];
            } catch (e) {
                return 'ERR_DOM';
            }
        }

        function _0xDecryptStreamPayload(cipherArr, channelId) {
            try {
                if (!cipherArr || typeof window._$shb_vk !== 'function') return '';
                var k1 = window._$shb_vk();
                var k2 = _0xDeriveDomIdentity();
                var salt = 'ch_' + channelId + '_' + String.fromCharCode(35, 57, 52, 56, 54, 49, 52, 51, 33);
                var keyStr = k1 + '::' + k2 + '::' + salt;

                var key = [];
                for (var m = 0; m < keyStr.length; m++) {
                    key.push(keyStr.charCodeAt(m) & 0xff);
                }

                var S = [], j = 0, i, tmp;
                for (i = 0; i < 256; i++) S[i] = i;
                for (i = 0; i < 256; i++) {
                    j = (j + S[i] + key[i % key.length]) & 0xff;
                    tmp = S[i]; S[i] = S[j]; S[j] = tmp;
                }

                i = 0; j = 0;
                for (var d = 0; d < 1024; d++) {
                    i = (i + 1) & 0xff;
                    j = (j + S[i]) & 0xff;
                    tmp = S[i]; S[i] = S[j]; S[j] = tmp;
                }

                var out = '';
                for (var idx = 0; idx < cipherArr.length; idx++) {
                    i = (i + 1) & 0xff;
                    j = (j + S[i]) & 0xff;
                    tmp = S[i]; S[i] = S[j]; S[j] = tmp;
                    var k = S[(S[i] + S[j]) & 0xff];
                    out += String.fromCharCode(cipherArr[idx] ^ k ^ ((idx * 37) & 0xff));
                }

                var sig = [104, 116, 116, 112, 115, 58, 47, 47];
                for (var s = 0; s < sig.length; s++) {
                    if (out.charCodeAt(s) !== sig[s]) return '';
                }
                return out;
            } catch (e) {
                return '';
            }
        }

        async function resolveSecureChannelStream(vaultId) {
            if (window._networkBlocked) return '';
            if (!vaultId || !_0xVaultMatrix[vaultId]) return '';
            return _0xDecryptStreamPayload(_0xVaultMatrix[vaultId], vaultId);
        }

        // =====================================================================
        // UNIFIED CHANNEL & STREAM RESOLUTION ENGINE (POST /api/resolve-channel)
        // =====================================================================
        // Helper to unlock mobile video autoplay & ensure player is in viewport before async fetch
        window._userHasInteracted = false;
        (function bindGlobalAutoplayUnlocker() {
            const onFirstGesture = function() {
                window._userHasInteracted = true;
                if (videoElement) {
                    videoElement._gestureUnlocked = true;
                    if (videoElement.muted) {
                        videoElement.muted = false;
                        videoElement.removeAttribute('muted');
                        videoElement.volume = 1.0;
                        if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                    }
                    if (videoElement.paused && (videoElement.src || hlsInstance)) {
                        videoElement.play().catch(function() {});
                    }
                    forceVideoSurfaceRepaint();
                }
            };
            window.addEventListener('touchstart', onFirstGesture, { once: true, capture: true, passive: true });
            window.addEventListener('pointerdown', onFirstGesture, { once: true, capture: true, passive: true });
            window.addEventListener('click', onFirstGesture, { once: true, capture: true });
            window.addEventListener('keydown', onFirstGesture, { once: true, capture: true });
        })();

        function primeVideoPlayerOnUserTap(shouldScrollTop) {
            try {
                window._userHasInteracted = true;
                if (shouldScrollTop && window.scrollY > 90) {
                    window.scrollTo(0, 0);
                }
                if (videoElement) {
                    videoElement.style.display = 'block';
                    videoElement.muted = false;
                    videoElement.removeAttribute('muted');
                    videoElement.volume = 1.0;
                    if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                    if (!videoElement._gestureUnlocked) {
                        videoElement._gestureUnlocked = true;
                        const p = videoElement.play();
                        if (p && typeof p.catch === 'function') {
                            p.catch(function() {});
                        }
                    }
                }
            } catch (e) {}
        }

        function forceVideoSurfaceRepaint() {
            if (!videoElement) return;
            try {
                videoElement.style.opacity = '0.999';
                requestAnimationFrame(function() {
                    if (videoElement) videoElement.style.opacity = '1';
                });
            } catch (e) {}
        }

        async function playLiveChannelObject(channelObj, isUserTap) {
            if (!channelObj || window._networkBlocked) return;
            if (isUserTap) {
                primeVideoPlayerOnUserTap(true);
            }
            if (typeof clearInvisibleQualityStepUpMonitor === 'function') {
                clearInvisibleQualityStepUpMonitor();
            }
            clearIframePlayer();

            const targetId = normalizeChannelId(channelObj.apiChannelId || channelObj.id);
            const targetName = channelObj.name || 'بث مباشر';
            const vaultId = (_0xVaultMatrix[channelObj.id]) ? channelObj.id : null;
            const chUrl = channelObj.channelUrl || channelObj.url || '';
            const chAgent = channelObj.channelAgent || channelObj.agent || '';
            const chBackup = channelObj.channelBackup || channelObj.backup || '';

            // Save to Recent & Last Watched in localStorage with normalized ID and server URLs
            saveWatchedChannelHistory(Object.assign({}, channelObj, {
                id: targetId,
                apiChannelId: targetId,
                url: chUrl,
                agent: chAgent,
                backup: chBackup,
                channelUrl: chUrl,
                channelAgent: chAgent,
                channelBackup: chBackup
            }));

            currentPlayingItem = {
                type: 'channel',
                id: targetId,
                name: targetName,
                vaultId: vaultId,
                url: chUrl,
                agent: chAgent,
                backup: chBackup,
                channelUrl: chUrl,
                channelAgent: chAgent,
                channelBackup: chBackup,
                sources: [],
                options: [],
                activeSourceIdx: 0
            };

            if (typeof setPlayerModeToVOD === 'function') setPlayerModeToVOD(false);

            // Update Top HUD Bar
            document.getElementById('activeChannelTitle').textContent = targetName;
            document.getElementById('activeStreamLabel').innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -1px; margin-left: 4px;"><path d="M2 12h20"/><path d="M7 12a5 5 0 0 1 10 0"/><path d="M4 12a8 8 0 0 1 16 0"/></svg>بث مباشر مستقر';
            const badge = document.getElementById('activeChannelBadge');
            badge.className = `active-ch-pill ${channelObj.category === 'ssc' ? 'ssc' : ''}`;

            const viewers = Math.floor(1250 + Math.random() * 650);
            document.getElementById('viewersCount').textContent = viewers.toLocaleString('ar-EG');

            // Highlight active card & quick chip
            document.querySelectorAll('.channel-card').forEach(card => {
                const cardIdx = parseInt(card.dataset.index, 10);
                const item = activePlaylist[cardIdx];
                const pill = card.querySelector('.ch-live-indicator span:last-child');
                const itemNormId = item ? normalizeChannelId(item.apiChannelId || item.id) : '';
                const isMatch = item && (itemNormId === String(targetId) || String(item.id) === String(channelObj.id));
                if (isMatch) {
                    card.classList.add('active');
                    if (pill) pill.textContent = 'يعمل';
                } else {
                    card.classList.remove('active');
                    if (pill) pill.textContent = item && item.isRadio ? 'راديو' : 'مباشر';
                }
            });

            document.querySelectorAll('#quickChannelsStrip .quick-ch-chip').forEach(chip => {
                const cIdx = parseInt(chip.dataset.index, 10);
                const item = activePlaylist[cIdx];
                const itemNormId = item ? normalizeChannelId(item.apiChannelId || item.id) : '';
                const isMatch = item && (itemNormId === String(targetId) || String(item.id) === String(channelObj.id));
                if (isMatch) {
                    chip.classList.add('active');
                } else {
                    chip.classList.remove('active');
                }
            });

            errorOverlay.classList.add('hidden');
            bufferingOverlay.classList.remove('hidden');
            document.getElementById('playerStatusText').textContent = 'جاري فتح البث المباشر الفوري...';

            // Instant channel stream resolution passing ready server data (channelUrl, channelAgent, channelBackup)
            async function resolveChannelStream(chId, chName) {
                let resolvedData = null;
                let resolvedBase = API_BASE;
                const reqBody = {
                    channelId: String(chId),
                    channelName: chName,
                    channelUrl: chUrl,
                    channelAgent: chAgent,
                    channelBackup: chBackup,
                    url: chUrl,
                    agent: chAgent,
                    backup: chBackup,
                    optionIndex: 0
                };

                // Attempt 1: Primary API_BASE
                try {
                    const res = await fetch(`${API_BASE}/api/resolve-channel`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(reqBody)
                    });
                    if (window._networkBlocked || res.status === 403) return { blocked: true };
                    if (res.ok) {
                        const d = await res.json();
                        if (d && (d.streamUrl || d.proxiedStreamUrl || d.iframeUrl || (d.options && d.options.length > 0))) {
                            resolvedData = d;
                            resolvedBase = API_BASE;
                        }
                    }
                } catch (err) {
                    if (window._networkBlocked) return { blocked: true };
                }

                // Attempt 2: Fallback API_BASE if primary failed
                if (!resolvedData && !window._networkBlocked && FALLBACK_API_BASE && FALLBACK_API_BASE !== API_BASE) {
                    try {
                        const fallbackRes = await fetch(`${FALLBACK_API_BASE}/api/resolve-channel`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(reqBody)
                        });
                        if (fallbackRes.ok) {
                            const d = await fallbackRes.json();
                            if (d && (d.streamUrl || d.proxiedStreamUrl || d.iframeUrl || (d.options && d.options.length > 0))) {
                                resolvedData = d;
                                resolvedBase = FALLBACK_API_BASE;
                            }
                        }
                    } catch (e) {}
                }

                return { data: resolvedData, activeBase: resolvedBase };
            }

            const resolutionResult = await resolveChannelStream(targetId, targetName);
            if (resolutionResult.blocked || window._networkBlocked) {
                bufferingOverlay.classList.add('hidden');
                return;
            }

            let data = resolutionResult.data;
            let activeBase = resolutionResult.activeBase;

            if (data) {
                currentPlayingItem.apiBase = activeBase;
                currentPlayingItem._manualSelect = true;
                const parsed = parseResolvedData(data, activeBase);
                currentPlayingItem.mediaType = parsed.mediaType || '';
                currentPlayingItem.sources = parsed.sources;
                currentPlayingItem.options = parsed.options;
                let startIdx = typeof parsed.activeOptionIndex === 'number'
                    ? parsed.activeOptionIndex
                    : (parsed.sources && parsed.sources.length > 1 ? parsed.sources.length - 1 : 0);
                if (window._preferredShortQuality && parsed.sources && parsed.sources.length > 1) {
                    const prefMatch = parsed.sources.find(s => s.shortQuality === window._preferredShortQuality);
                    if (prefMatch && typeof prefMatch.index === 'number') {
                        startIdx = prefMatch.index;
                    }
                }
                currentPlayingItem.activeSourceIdx = startIdx;
                const startSource = (parsed.sources && parsed.sources.length > 0)
                    ? (parsed.sources.find(s => s.index === startIdx || s.optionIndex === startIdx) || parsed.sources[startIdx] || parsed.sources[0])
                    : null;
                currentPlayingItem.primaryUrl = (startSource && startSource.url) ? startSource.url : (parsed.primaryUrl || '');
                currentPlayingItem.rawUrl = (startSource && startSource.rawUrl) ? startSource.rawUrl : (parsed.rawUrl || '');
                currentPlayingItem.stream100kUrl = parsed.stream100kUrl || '';
                renderServerSourcesUI(parsed, startIdx);

                const startLabel = startSource && startSource.label
                    ? String(startSource.label).replace(/^[🟣🟢🔵🟡🟠⚡📡]+\s*/, '')
                    : '';
                if (startLabel) {
                    document.getElementById('activeStreamLabel').innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -1px; margin-left: 4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>${startLabel}`;
                } else if (data.latencyMs) {
                    document.getElementById('activeStreamLabel').innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -1px; margin-left: 4px;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>السيرفر الأسرع (${data.latencyMs}ms)`;
                }

                if (parsed.mediaType === 'iframe' && parsed.iframeUrl) {
                    loadIframeStream(parsed.iframeUrl);
                    return;
                }

                // Keep encrypted vault stream as ultimate backup if applicable
                let vaultBackup = '';
                if (vaultId && !window._networkBlocked) {
                    vaultBackup = await resolveSecureChannelStream(vaultId);
                    if (vaultBackup) {
                        currentPlayingItem.sources.push({
                            index: currentPlayingItem.sources.length,
                            label: 'سيرفر الطوارئ المشفر',
                            url: vaultBackup,
                            rawUrl: vaultBackup
                        });
                    }
                }

                if (currentPlayingItem.primaryUrl) {
                    loadStreamUrl(currentPlayingItem.primaryUrl, currentPlayingItem.rawUrl || vaultBackup, false);
                    return;
                } else if (currentPlayingItem.rawUrl) {
                    loadStreamUrl(currentPlayingItem.rawUrl, vaultBackup, true);
                    return;
                }
            }

            // Fallback to local encrypted vault if available (only if subscription is active)
            if (vaultId && !window._networkBlocked) {
                const vaultStream = await resolveSecureChannelStream(vaultId);
                if (vaultStream) {
                    loadStreamUrl(vaultStream, '', true);
                    return;
                }
            }

            showStreamError('', 'تعذر تشغيل هذا المصدر حالياً، يرجى اختيار سيرفر آخر أو إعادة المحاولة.');
        }

        function switchChannelFromList(index, isUserTap) {
            if (!activePlaylist || !activePlaylist[index] || window._networkBlocked) return;
            currentChannelIndex = index;
            playLiveChannelObject(activePlaylist[index], Boolean(isUserTap));
        }

        // Legacy wrapper so existing buttons (`switchChannel(idx)`) work identically
        function switchChannel(index) {
            switchChannelFromList(index, true);
        }

        // =====================================================================
        // BULLETPROOF HLS.JS + HTML5 VIDEO ENGINE WITH INVISIBLE AUTO STEP-UP (LOW -> SD -> HD -> FHD)
        // =====================================================================
        let _singleHdStallTimer = null;
        let _autoEcoUpgradeInterval = null;
        let _qualityStepUpMonitorInterval = null;
        let _qualityStepUpInFlight = false;
        let _lastPlayerWaitingTimestamp = 0;
        let _recentWaitingStallTimestamps = [];

        function destroyStandbyPreloader() {
            _qualityStepUpInFlight = false;
            try {
                if (standbyHlsInstance) {
                    standbyHlsInstance.stopLoad();
                    standbyHlsInstance.detachMedia();
                    standbyHlsInstance.destroy();
                    standbyHlsInstance = null;
                }
                if (standbyVideoElement) {
                    standbyVideoElement.style.opacity = '0';
                    standbyVideoElement.pause();
                    standbyVideoElement.removeAttribute('src');
                    standbyVideoElement.load();
                }
            } catch (e) {}
        }

        function clearInvisibleQualityStepUpMonitor() {
            if (_qualityStepUpMonitorInterval) {
                clearInterval(_qualityStepUpMonitorInterval);
                _qualityStepUpMonitorInterval = null;
            }
            destroyStandbyPreloader();
        }

        function isUltraHighManualOnlyQuality(srcObj) {
            if (!srcObj) return false;
            const txt = String((srcObj.shortQuality || '') + ' ' + (srcObj.qualityTag || '') + ' ' + (srcObj.label || '')).toLowerCase();
            return /\b(4k|uhd|2160p?|hevc|h\.?265)\b/i.test(txt);
        }

        function performInvisibleQualityStepUp(targetStreamUrl, fallbackRawUrl, cleanQualityLabel) {
            if (window._networkBlocked || !videoElement || !standbyVideoElement) return;
            if (_qualityStepUpInFlight) return;
            if (typeof window._attachNetworkAuthParams === 'function') {
                if (targetStreamUrl) targetStreamUrl = window._attachNetworkAuthParams(targetStreamUrl);
                if (fallbackRawUrl) fallbackRawUrl = window._attachNetworkAuthParams(fallbackRawUrl);
            }

            // If Hls.js is supported, pre-buffer the new stream inside #standbyVideoPlayer while #mainVideoPlayer continues playing smoothly
            if (typeof Hls !== 'undefined' && Hls.isSupported()) {
                destroyStandbyPreloader();
                _qualityStepUpInFlight = true;

                const tempHls = new Hls({
                    enableWorker: true,
                    lowLatencyMode: false,
                    startFragPrefetch: true,
                    manifestLoadingMaxRetry: 3,
                    levelLoadingMaxRetry: 3,
                    fragLoadingMaxRetry: 4,
                    startLevel: 0,
                    backBufferLength: 10,
                    maxBufferLength: 20,
                    maxMaxBufferLength: 35,
                    liveSyncDurationCount: 2
                });
                standbyHlsInstance = tempHls;
                standbyVideoElement.muted = true;
                standbyVideoElement.style.opacity = '0';

                let swapped = false;
                const timeoutGuard = setTimeout(function() {
                    if (!swapped) {
                        destroyStandbyPreloader();
                    }
                }, 11000);

                const completeInvisibleSwap = function() {
                    if (swapped || window._networkBlocked) return;
                    swapped = true;
                    clearTimeout(timeoutGuard);

                    // Crossfade standby video over main video for 180ms while main video attaches to the new stream
                    standbyVideoElement.style.opacity = '1';
                    loadStreamUrl(targetStreamUrl, fallbackRawUrl || '', false, 0, true);

                    setTimeout(function() {
                        destroyStandbyPreloader();
                    }, 650);
                };

                tempHls.loadSource(targetStreamUrl);
                tempHls.attachMedia(standbyVideoElement);

                tempHls.on(Hls.Events.MANIFEST_PARSED, function() {
                    standbyVideoElement.play().catch(function() {});
                });

                tempHls.on(Hls.Events.FRAG_BUFFERED, function() {
                    if (standbyVideoElement.readyState >= 2) {
                        completeInvisibleSwap();
                    } else {
                        standbyVideoElement.addEventListener('canplay', completeInvisibleSwap, { once: true });
                    }
                });

                tempHls.on(Hls.Events.ERROR, function(ev, errData) {
                    if (errData && errData.fatal && !swapped) {
                        clearTimeout(timeoutGuard);
                        destroyStandbyPreloader();
                    }
                });
                return;
            }

            // Fallback silent swap
            loadStreamUrl(targetStreamUrl, fallbackRawUrl || '', false, 0, true);
        }

        function startInvisibleQualityStepUpMonitor() {
            // Disabled: Quality is strictly fixed to the user's selection and never switches automatically
            clearInvisibleQualityStepUpMonitor();
        }

        function clearAutoEcoUpgradeMonitor() {
            if (_autoEcoUpgradeInterval) {
                clearInterval(_autoEcoUpgradeInterval);
                _autoEcoUpgradeInterval = null;
            }
        }

        function startAutoEcoUpgradeMonitor() {
            // Disabled: Quality is strictly fixed and never switches automatically
            clearAutoEcoUpgradeMonitor();
        }

        function loadStreamUrl(streamUrl, fallbackRawUrl, isRawFallbackAttempt, _hlsWaitCount, isSilentSeamlessSwap) {
            if (window._networkBlocked) {
                if (typeof window._stopAllActiveMediaNow === 'function') window._stopAllActiveMediaNow();
                return;
            }
            if (typeof window._attachNetworkAuthParams === 'function') {
                if (streamUrl) streamUrl = window._attachNetworkAuthParams(streamUrl);
                if (fallbackRawUrl) fallbackRawUrl = window._attachNetworkAuthParams(fallbackRawUrl);
            }
            if (_singleHdStallTimer) {
                clearTimeout(_singleHdStallTimer);
                _singleHdStallTimer = null;
            }

            const is100kCompressedStream = Boolean(streamUrl && (streamUrl.indexOf('/api/stream-100k') !== -1 || streamUrl.indexOf('onlyLowest=1') !== -1));
            if (!is100kCompressedStream) {
                window._autoEcoActive = false;
                clearAutoEcoUpgradeMonitor();
            }

            if (typeof Hls === 'undefined' && !videoElement.canPlayType('application/vnd.apple.mpegurl')) {
                const tries = (_hlsWaitCount || 0) + 1;
                if (tries < 60) {
                    setTimeout(function() {
                        loadStreamUrl(streamUrl, fallbackRawUrl, isRawFallbackAttempt, tries, isSilentSeamlessSwap);
                    }, 50);
                    return;
                }
            }
            clearIframePlayer();
            errorOverlay.classList.add('hidden');
            window._silentQualitySwapActive = Boolean(isSilentSeamlessSwap);
            if (!isSilentSeamlessSwap) {
                bufferingOverlay.classList.remove('hidden');
                document.getElementById('playerStatusText').textContent = isRawFallbackAttempt
                    ? 'جاري التحويل التلقائي للرابط المباشر الاحتياطي...'
                    : 'جاري تشغيل البث المباشر...';
            }

            if (hlsInstance) {
                hlsInstance.destroy();
                hlsInstance = null;
            }

            // Stage B & C Auto-Failover:
            let failoverTriggered = false;
            const triggerAutomaticFallback = function() {
                if (failoverTriggered) return true;
                failoverTriggered = true;

                // Stage B: Try safe proxied fallback or next source without user intervention
                if (!isRawFallbackAttempt && fallbackRawUrl && fallbackRawUrl !== streamUrl) {
                    let safeFallback = fallbackRawUrl;
                    if (window.location.protocol === 'https:' && safeFallback.indexOf('http://') === 0) {
                        safeFallback = API_BASE + '/api/stream-proxy?url=' + encodeURIComponent(safeFallback);
                    }
                    if (safeFallback !== streamUrl) {
                        loadStreamUrl(safeFallback, '', true);
                        return true;
                    }
                }

                // Stage C: Advance to next server/quality in `sources` or `options`
                if (triggerNextSourceFailover()) {
                    return true;
                }

                // Stage D: Native Safari / WebKit HLS fallback if not already tried
                if (videoElement.canPlayType('application/vnd.apple.mpegurl') && videoElement.src !== streamUrl) {
                    try {
                        if (hlsInstance) {
                            hlsInstance.destroy();
                            hlsInstance = null;
                        }
                        videoElement.src = fallbackRawUrl || streamUrl;
                        videoElement.play().catch(function() {});
                        return true;
                    } catch (e) {}
                }

                return false;
            };

            const checkUrlStr = (streamUrl || '') + ' ' + (fallbackRawUrl || '') + ' ' + ((currentPlayingItem && currentPlayingItem.rawUrl) || '');
            const isDirectMp4Stream = (currentPlayingItem && currentPlayingItem.mediaType === 'mp4') ||
                checkUrlStr.indexOf('/api/masstv/remux/') !== -1 ||
                (checkUrlStr.indexOf('.m3u8') === -1 && (
                    /\.(mp4|mkv)(\?|&|$|\s)/i.test(checkUrlStr) ||
                    checkUrlStr.indexOf('googleusercontent.com/pw/') !== -1 ||
                    /[=](m18|m22|m37)(\?|&|$|\s)/i.test(checkUrlStr)
                ));

            // Pre-configure mute state before attaching media so mobile browsers allow 100% automatic startup on page load
            if (!window._userHasInteracted) {
                videoElement.muted = true;
                videoElement.setAttribute('muted', '');
                if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
            } else if (videoElement._gestureUnlocked) {
                videoElement.removeAttribute('muted');
            }

            if (isDirectMp4Stream) {
                videoElement.preload = 'auto';
                videoElement.src = streamUrl;
                videoElement.addEventListener('loadedmetadata', function () {
                    errorOverlay.classList.add('hidden');
                    document.getElementById('playerStatusText').textContent = 'تشغيل مباشر فوري (HD)';
                    const playPromise = videoElement.play();
                    if (playPromise !== undefined) {
                        playPromise.then(function() {
                            forceVideoSurfaceRepaint();
                        }).catch(function() {
                            videoElement.muted = true;
                            videoElement.setAttribute('muted', '');
                            if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                            videoElement.play().then(function() {
                                forceVideoSurfaceRepaint();
                            }).catch(function() {
                                bufferingOverlay.classList.add('hidden');
                                if (centerPlayOverlay) centerPlayOverlay.classList.remove('hidden');
                                document.getElementById('playerStatusText').textContent = 'انقر فوق المشغل لبدء العرض';
                            });
                        });
                    }
                }, { once: true });

                videoElement.addEventListener('error', function () {
                    if (!triggerAutomaticFallback()) {
                        showStreamError('');
                    }
                }, { once: true });
            } else if (typeof Hls !== 'undefined' && Hls.isSupported()) {
                const isVodItemPlaying = Boolean(
                    (currentPlayingItem && currentPlayingItem.type === 'vod') ||
                    streamUrl.indexOf('/movie/') !== -1 ||
                    streamUrl.indexOf('/series/') !== -1 ||
                    streamUrl.indexOf('type=vod') !== -1
                );

                // Fast-Start Adaptive Bitrate (ABR): Prefetches first fragment and starts playback on 2 segments
                hlsInstance = new Hls({
                    enableWorker: true,
                    lowLatencyMode: false,
                    liveDurationInfinity: !isVodItemPlaying,
                    startFragPrefetch: true,
                    manifestLoadingMaxRetry: 6,
                    levelLoadingMaxRetry: 6,
                    fragLoadingMaxRetry: 10,
                    manifestLoadingRetryDelay: 400,
                    levelLoadingRetryDelay: 400,
                    fragLoadingRetryDelay: 400,
                    manifestLoadingTimeOut: 20000,
                    levelLoadingTimeOut: 20000,
                    fragLoadingTimeOut: 25000,
                    capLevelToPlayerSize: true,
                    startLevel: 0,
                    autoLevelCapping: is100kCompressedStream ? 0 : -1,
                    abrBandWidthFactor: 0.65,
                    abrBandWidthUpFactor: 0.5,
                    backBufferLength: isVodItemPlaying ? 60 : 12,
                    maxBufferLength: is100kCompressedStream ? 20 : (isVodItemPlaying ? 60 : 25),
                    maxMaxBufferLength: is100kCompressedStream ? 35 : (isVodItemPlaying ? 120 : 45),
                    maxBufferSize: isVodItemPlaying ? (30 * 1024 * 1024) : (12 * 1024 * 1024),
                    maxBufferHole: 1.5,
                    highBufferWatchdogPeriod: 2,
                    nudgeOffset: 0.2,
                    nudgeMaxRetry: 10,
                    liveSyncDurationCount: 2,
                    liveMaxLatencyDurationCount: 8,
                    initialLiveManifestSize: 1
                });

                hlsInstance.loadSource(streamUrl);
                hlsInstance.attachMedia(videoElement);

                hlsInstance.on(Hls.Events.MANIFEST_PARSED, function (event, data) {
                    // Keep 1.webp cover & loading spinner visible until video actually starts rendering frames (`playing` / `loadeddata`)
                    errorOverlay.classList.add('hidden');
                    const descEl = document.getElementById('bufferingOverlayDesc');
                    if (descEl) descEl.textContent = 'تم الاتصال بالسيرفر الأسرع — جاري عرض الصورة الآن...';
                    document.getElementById('playerStatusText').textContent = 'البث مباشر';

                    // Lock HLS level so it never switches quality automatically (no ABR auto-switching)
                    if (hlsInstance && hlsInstance.levels && hlsInstance.levels.length > 0) {
                        const fixedLevel = is100kCompressedStream ? 0 : (hlsInstance.levels.length - 1);
                        hlsInstance.currentLevel = fixedLevel;
                        hlsInstance.loadLevel = fixedLevel;
                    }

                    if (typeof syncRealQualityLevels === 'function') {
                        syncRealQualityLevels(data);
                    }

                    const playPromise = videoElement.play();
                    if (playPromise !== undefined) {
                        playPromise.then(function() {
                            forceVideoSurfaceRepaint();
                        }).catch(function() {
                            videoElement.muted = true;
                            videoElement.setAttribute('muted', '');
                            updateVolumeIcon();
                            videoElement.play().then(function() {
                                forceVideoSurfaceRepaint();
                            }).catch(function() {
                                bufferingOverlay.classList.add('hidden');
                                if (centerPlayOverlay) centerPlayOverlay.classList.remove('hidden');
                                document.getElementById('playerStatusText').textContent = 'انقر فوق المشغل لبدء البث';
                            });
                        });
                    }

                    const enableSoundOnInteraction = () => {
                        if (!videoElement) return;
                        window._userHasInteracted = true;
                        if (videoElement.muted) {
                            videoElement.muted = false;
                            videoElement.removeAttribute('muted');
                            videoElement.volume = 1.0;
                            if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                        }
                        if (videoElement.paused) {
                            videoElement.play().catch(function() {});
                        }
                        forceVideoSurfaceRepaint();
                    };
                    window.addEventListener('click', enableSoundOnInteraction, { once: true, capture: true });
                    window.addEventListener('touchstart', enableSoundOnInteraction, { once: true, capture: true, passive: true });
                });

                hlsInstance.on(Hls.Events.FRAG_BUFFERED, function () {
                    if (videoElement) {
                        if (videoElement.paused && (!centerPlayOverlay || centerPlayOverlay.classList.contains('hidden'))) {
                            videoElement.play().catch(function() {
                                videoElement.muted = true;
                                videoElement.setAttribute('muted', '');
                                if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                                videoElement.play().catch(function() {});
                            });
                        }
                        if (!videoElement.paused && videoElement.readyState >= 2) {
                            window._silentQualitySwapActive = false;
                            bufferingOverlay.classList.add('hidden');
                            forceVideoSurfaceRepaint();
                        }
                    }
                });

                hlsInstance.on(Hls.Events.LEVEL_SWITCHED, function (event, data) {
                    if (hlsInstance && hlsInstance.levels && hlsInstance.levels[data.level]) {
                        const lvl = hlsInstance.levels[data.level];
                        const h = lvl.height ? `${lvl.height}p` : 'SD';
                        document.getElementById('playerStatusText').textContent = `البث مباشر (⚡ ${h})`;
                    }
                });

                let mediaRecoveryAttempts = 0;
                let networkRecoveryAttempts = 0;

                hlsInstance.on(Hls.Events.ERROR, function (event, data) {
                    if (data && data.fatal) {
                        switch (data.type) {
                            case Hls.ErrorTypes.MEDIA_ERROR:
                                mediaRecoveryAttempts++;
                                if (mediaRecoveryAttempts <= 3) {
                                    hlsInstance.recoverMediaError();
                                } else if (!triggerAutomaticFallback()) {
                                    showStreamError('');
                                }
                                break;
                            case Hls.ErrorTypes.NETWORK_ERROR:
                                networkRecoveryAttempts++;
                                if (networkRecoveryAttempts <= 3 && data.details !== Hls.ErrorDetails.MANIFEST_LOAD_ERROR && data.details !== Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT && data.details !== Hls.ErrorDetails.MANIFEST_PARSING_ERROR) {
                                    hlsInstance.startLoad();
                                } else if (!triggerAutomaticFallback()) {
                                    showStreamError('');
                                }
                                break;
                            default:
                                if (!triggerAutomaticFallback()) {
                                    showStreamError('');
                                }
                                break;
                        }
                    }
                });

            } else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
                // Stage D: Native HLS support on iPhone / iPad (Safari)
                videoElement.src = streamUrl;
                videoElement.addEventListener('loadedmetadata', function () {
                    errorOverlay.classList.add('hidden');
                    document.getElementById('playerStatusText').textContent = 'البث مباشر (Safari توفير)';
                    videoElement.play().then(function() {
                        forceVideoSurfaceRepaint();
                    }).catch(() => {
                        videoElement.muted = true;
                        videoElement.setAttribute('muted', '');
                        if (typeof updateVolumeIcon === 'function') updateVolumeIcon();
                        videoElement.play().then(function() {
                            forceVideoSurfaceRepaint();
                        }).catch(() => {
                            bufferingOverlay.classList.add('hidden');
                            if (centerPlayOverlay) centerPlayOverlay.classList.remove('hidden');
                        });
                    });
                }, { once: true });

                videoElement.addEventListener('error', function () {
                    if (!triggerAutomaticFallback()) {
                        showStreamError('');
                    }
                }, { once: true });
            } else {
                videoElement.src = streamUrl;
                videoElement.play().catch(function() {
                    if (!triggerAutomaticFallback()) {
                        showStreamError('', 'متصفحك لا يدعم مشغل البث المباشر');
                    }
                });
            }
        }

        function showStreamError(streamUrl, customMsg) {
            bufferingOverlay.classList.add('hidden');
            errorOverlay.classList.remove('hidden');
            document.getElementById('playerStatusText').textContent = 'تنبيه: تعذر البث';
            if (customMsg) {
                document.getElementById('errorOverlayDesc').textContent = customMsg;
            }
        }

        // =====================================================================
        // LIVE API SECTIONS WITH STALE-WHILE-REVALIDATE CACHE
        // =====================================================================

        // Render Matches List inside #channelsGrid (Supports both API schemas + Multi-Channel Switching)
        function renderSportMatchesList(matches) {
            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = '';
            channelsGrid.style.flexDirection = '';
            channelsGrid.style.gridTemplateColumns = '';
            channelsGrid.style.gap = '';
            if (!matches || matches.length === 0) {
                channelsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; padding: 30px 16px; text-align: center; color: var(--text-muted); font-weight: 700;">
                        لا توجد مباريات مسجلة في جدول اليوم حالياً.
                    </div>
                `;
                return;
            }

            channelsGrid.innerHTML = '';
            matches.forEach((match) => {
                // Support both schema formats:
                // Format A: `{ homeTeam, homeLogo, awayTeam, awayLogo, time, statusText, homeScore, awayScore, competition, channels: [{ channelId, channelName, commentator }] }`
                // Format B: `{ firstTeam, firstTeamImage, secondTeam, secondTeamImage, time, firstTeamScore, secondTeamScore, tournament, channelId, channelName, commentator, channels: [...] }`
                const rawChannels = Array.isArray(match.channels) && match.channels.length > 0
                    ? match.channels
                    : (match.channelId ? [{ channelId: match.channelId, channelName: match.channelName || match.channelId.replace('live_tv_', '').toUpperCase(), commentator: match.commentator || '' }] : []);

                const primaryChObj = rawChannels[0] || null;
                const resolvedChannelId = (primaryChObj && (primaryChObj.channelId || primaryChObj.id)) || match.channelId || 'live_tv_beinsport1';
                const resolvedChannelName = (primaryChObj && (primaryChObj.channelName || primaryChObj.name)) || match.channelName || (match.channelId ? match.channelId.replace('live_tv_', '').toUpperCase() : 'beIN SPORTS HD');
                const commentator = (primaryChObj && primaryChObj.commentator) || match.commentator || '';

                const team1 = String(match.homeTeam || match.firstTeam || (match.title ? match.title.split('x')[0] : 'الفريق الأول')).trim();
                const team2 = String(match.awayTeam || match.secondTeam || (match.title && match.title.indexOf('x') !== -1 ? match.title.split('x')[1] : 'الفريق الثاني')).trim();

                const isTrulyLive = Boolean(match.isLive365);
                const rawStatusText = String(match.status365Text || match.statusText || '').trim();
                const isTrulyFinished = Boolean(match.isFinished365) || rawStatusText.includes('انتهت') || rawStatusText.includes('بعد الوقت') || rawStatusText.includes('ركلات');

                const rawScore1 = match.homeScore !== undefined ? match.homeScore : match.firstTeamScore;
                const rawScore2 = match.awayScore !== undefined ? match.awayScore : match.secondTeamScore;
                const hasScore = (isTrulyLive || isTrulyFinished) &&
                                 rawScore1 !== undefined && rawScore1 !== null && rawScore1 !== '' && rawScore1 !== '-' &&
                                 rawScore2 !== undefined && rawScore2 !== null && rawScore2 !== '' && rawScore2 !== '-';
                let score1 = hasScore ? String(rawScore1).trim() : '-';
                let score2 = hasScore ? String(rawScore2).trim() : '-';
                // Cleanly normalize combined hyphenated scores (whether identical like "0-0" or reversed like "0-1" / "1-0")
                if (hasScore && score1.length > 1 && score1.indexOf('-') !== -1) {
                    const p1 = score1.split('-');
                    score1 = p1[0].trim() || '-';
                    if (score2.length > 1 && score2.indexOf('-') !== -1) {
                        score2 = (p1[1] !== undefined ? p1[1].trim() : score2.split('-')[0].trim()) || '-';
                    } else if (!score2 || score2 === '-') {
                        score2 = p1[1] !== undefined ? p1[1].trim() : '-';
                    }
                } else if (hasScore && score2.length > 1 && score2.indexOf('-') !== -1) {
                    score2 = score2.split('-')[0].trim() || '-';
                }

                const logo1 = match.homeLogo || match.firstTeamImage || 'img/c1.jpg';
                const logo2 = match.awayLogo || match.secondTeamImage || 'img/c2.jpg';
                const logoInfo1 = resolveMediaLogo(logo1, 'img/c1.jpg');
                const logoInfo2 = resolveMediaLogo(logo2, 'img/c2.jpg');
                const tournamentName = match.competition || match.tournament || 'مباريات اليوم';
                const resolveLeagueLogoUrl = (explicitLogo, tourText) => {
                    if (explicitLogo && String(explicitLogo).trim()) return String(explicitLogo).trim();
                    const t = String(tourText || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
                    const compLogo = (id) => `https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit,q_auto:eco,dpr_2,d_Countries:Round:default.png/v1/Competitions/${id}`;
                    if (t.includes('ابطال اوروبا')) return compLogo(572);
                    if (t.includes('المؤتمر الاوروبي')) return compLogo(7685);
                    if (t.includes('الدوري الاوروبي')) return compLogo(573);
                    if (t.includes('الرابطه الانجليزيه')) return compLogo(6986);
                    if (t.includes('الاتحاد الانجليزي')) return compLogo(8);
                    if (t.includes('الدوري الانجليزي')) return compLogo(7);
                    if (t.includes('ملك اسبانيا')) return compLogo(13);
                    if (t.includes('الدوري الاسباني')) return compLogo(11);
                    if (t.includes('كاس ايطاليا')) return compLogo(20);
                    if (t.includes('الدوري الايطالي')) return compLogo(17);
                    if (t.includes('كاس المانيا')) return compLogo(28);
                    if (t.includes('الدوري الالماني')) return compLogo(25);
                    if (t.includes('الدوري الفرنسي')) return compLogo(35);
                    if (t.includes('خادم الحرمين') || t.includes('كاس الملك')) return compLogo(652);
                    if (t.includes('السعودي') || t.includes('روشن')) return compLogo(649);
                    if (t.includes('كاس مصر')) return compLogo(553);
                    if (t.includes('الرابطه المصريه')) return compLogo(7808);
                    if (t.includes('الدوري المصري')) return compLogo(552);
                    if (t.includes('الدوري العراقي') || t.includes('نجوم العراق')) return compLogo(6822);
                    if (t.includes('ابطال اسيا')) return compLogo(623);
                    if (t.includes('اسيا 2') || t.includes('الاتحاد الاسيوي')) return compLogo(568);
                    if (t.includes('ابطال الخليج')) return compLogo(8400);
                    if (t.includes('ابطال افريقيا')) return compLogo(570);
                    if (t.includes('الكونفدراليه')) return compLogo(571);
                    if (t.includes('الدوري المغربي')) return compLogo(557);
                    if (t.includes('الدوري الجزائري')) return compLogo(560);
                    if (t.includes('التونسي') || t.includes('التونسيه')) return compLogo(554);
                    if (t.includes('الدوري القطري')) return compLogo(634);
                    if (t.includes('الدوري الاماراتي')) return compLogo(639);
                    if (t.includes('الدوري التركي')) return compLogo(77);
                    if (t.includes('كاس تركيا')) return compLogo(80);
                    if (t.includes('كاس العالم')) return compLogo(352);
                    return '';
                };
                window.resolveLeagueLogoUrl = resolveLeagueLogoUrl;
                const leagueLogoUrl = resolveLeagueLogoUrl(match.competitionLogo, tournamentName);
                const tournamentIconHtml = leagueLogoUrl
                    ? `<img src="${escapeHtml(leagueLogoUrl)}" alt="" referrerpolicy="no-referrer" loading="lazy" style="width:16px;height:16px;object-fit:contain;vertical-align:-3px;margin-left:5px;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.5));" onerror="this.style.display='none';">`
                    : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -2px; margin-left: 4px;"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;

                const cleanMatchTime = String(match.time || '')
                    .replace(/مباشر\s*الآن|مباشر/g, '')
                    .replace(/^[•\-\s]+|[•\-\s]+$/g, '')
                    .trim() || 'اليوم';

                let statusBadgeLabel = 'لم تبدأ';
                let timePillHtml = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${escapeHtml(cleanMatchTime)} • لم تبدأ`;
                let timePillStyle = '';
                let vsLabelStyle = 'color:#94a3b8;';

                if (isTrulyLive) {
                    const liveMin = String(match.gameTimeDisplay365 || rawStatusText || 'مباشر').trim();
                    statusBadgeLabel = liveMin;
                    timePillHtml = `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#ef4444;margin-left:4px;box-shadow:0 0 6px #ef4444;"></span>مباشر (${escapeHtml(liveMin)})${cleanMatchTime !== 'اليوم' ? ` • ${escapeHtml(cleanMatchTime)}` : ''}`;
                    timePillStyle = 'background:rgba(239,68,68,0.22);border-color:rgba(239,68,68,0.55);color:#fca5a5;font-weight:900;';
                    vsLabelStyle = 'color:#f87171;font-weight:900;';
                } else if (isTrulyFinished) {
                    statusBadgeLabel = rawStatusText || 'انتهت';
                    timePillHtml = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:-1px;margin-left:3px;"><polyline points="20 6 9 17 4 12"/></svg>انتهت${cleanMatchTime !== 'اليوم' ? ` • ${escapeHtml(cleanMatchTime)}` : ''}`;
                    timePillStyle = 'background:rgba(148,163,184,0.16);border-color:rgba(148,163,184,0.35);color:#cbd5e1;';
                    vsLabelStyle = 'color:#94a3b8;font-weight:800;';
                } else {
                    statusBadgeLabel = rawStatusText && !rawStatusText.includes('مباشر') ? rawStatusText : 'لم تبدأ';
                    timePillHtml = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-1px;margin-left:3px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>${escapeHtml(cleanMatchTime)} • ${escapeHtml(statusBadgeLabel)}`;
                }

                const card = document.createElement('div');
                card.className = 'match-rect-card';

                // Build multi-channel buttons if the match has 1 or more broadcasting channels
                let channelsButtonsHtml = '';
                if (rawChannels.length > 1) {
                    channelsButtonsHtml = rawChannels.map((chItem, cIdx) => {
                        const cId = chItem.channelId || chItem.id || resolvedChannelId;
                        const cName = chItem.channelName || chItem.name || `القناة ${cIdx + 1}`;
                        const cComm = chItem.commentator ? ` (${chItem.commentator})` : '';
                        return `<button type="button" class="match-meta-item match-ch-switch-btn" data-chid="${escapeHtml(cId)}" data-chname="${escapeHtml(cName)}" style="cursor: pointer; font-family: inherit;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -2px; margin-left: 4px;"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>${escapeHtml(cName + cComm)}</button>`;
                    }).join('');
                } else {
                    channelsButtonsHtml = `
                        <span class="match-meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -2px; margin-left: 4px;"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>${escapeHtml(resolvedChannelName)}</span>
                        ${commentator ? `<span class="match-meta-item"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align: -2px; margin-left: 4px;"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>${escapeHtml(commentator)}</span>` : ''}
                    `;
                }

                card.innerHTML = `
                    <div class="match-rect-header">
                        <span class="match-tournament-badge" title="${escapeHtml(tournamentName)}" style="display:inline-flex;align-items:center;">
                            ${tournamentIconHtml}${escapeHtml(tournamentName)}
                        </span>
                        <span class="match-time-pill" style="${timePillStyle}">
                            ${timePillHtml}
                        </span>
                    </div>

                    <div class="match-rect-body">
                        <div class="match-team-side team-first">
                            <div class="match-team-logo">
                                <img src="${escapeHtml(logoInfo1.primary)}" data-backup-src="${escapeHtml(logoInfo1.backup)}" data-local-src="${escapeHtml(logoInfo1.local)}" referrerpolicy="no-referrer" alt="${escapeHtml(team1)}" loading="lazy" decoding="async" onerror="window._handleLogoErr(this);">
                            </div>
                            <span class="match-team-name">${escapeHtml(team1)}</span>
                        </div>

                        <div class="match-center-score">
                            <div class="match-score-box">
                                <span>${escapeHtml(score1)}</span>
                                <span style="opacity: 0.55;">:</span>
                                <span>${escapeHtml(score2)}</span>
                            </div>
                            <span class="match-vs-label" style="${vsLabelStyle}">${escapeHtml(hasScore ? statusBadgeLabel : 'VS')}</span>
                        </div>

                        <div class="match-team-side team-second">
                            <div class="match-team-logo">
                                <img src="${escapeHtml(logoInfo2.primary)}" data-backup-src="${escapeHtml(logoInfo2.backup)}" data-local-src="${escapeHtml(logoInfo2.local)}" referrerpolicy="no-referrer" alt="${escapeHtml(team2)}" loading="lazy" decoding="async" onerror="window._handleLogoErr(this);">
                            </div>
                            <span class="match-team-name">${escapeHtml(team2)}</span>
                        </div>
                    </div>

                    <div class="match-rect-footer" style="flex-wrap:wrap;gap:6px;">
                        <div class="match-meta-pills">
                            ${channelsButtonsHtml}
                            ${match.hasLineups365 ? `<span class="match-meta-item" style="color:#34d399;border-color:rgba(16,185,129,0.4);background:rgba(16,185,129,0.14);font-weight:900;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:3px;"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>التشكيلة متوفرة</span>` : ''}
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;margin-right:auto;">
                            <button type="button" class="match-365-center-btn" style="padding:6px 12px;border-radius:9px;background:linear-gradient(135deg,rgba(16,185,129,0.22),rgba(6,182,212,0.18));border:1px solid rgba(16,185,129,0.45);color:#34d399;font-family:inherit;font-size:11.5px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all 0.2s;">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:3px;"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>التشكيلة والإحصائيات
                            </button>
                            <span class="match-watch-cta">مشاهدة البث ▶</span>
                        </div>
                    </div>
                `;

                // Helper to play a specific channel of this match and populate quick strip with all match channels
                const playMatchChannel = (chIdToPlay, chNameToPlay) => {
                    document.querySelectorAll('#channelsGrid .match-rect-card, #channelsGrid .channel-card').forEach(c => c.classList.remove('active'));
                    card.classList.add('active');

                    if (rawChannels.length > 1) {
                        const matchPlaylist = rawChannels.map(rc => ({
                            id: rc.channelId || rc.id || resolvedChannelId,
                            apiChannelId: rc.channelId || rc.id || resolvedChannelId,
                            name: `${team1} × ${team2} - ${rc.channelName || rc.name || 'قناة ناقلة'}`,
                            image: logo1
                        }));
                        activePlaylist = matchPlaylist;
                        renderQuickChannelsStrip(matchPlaylist);
                    }

                    playLiveChannelObject({
                        id: chIdToPlay,
                        apiChannelId: chIdToPlay,
                        name: `${team1} × ${team2} (${chNameToPlay})`,
                        image: logo1
                    });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                card.querySelectorAll('.match-ch-switch-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        playMatchChannel(btn.dataset.chid || resolvedChannelId, btn.dataset.chname || resolvedChannelName);
                    });
                });

                const btn365 = card.querySelector('.match-365-center-btn');
                if (btn365) {
                    btn365.addEventListener('click', (e) => {
                        e.stopPropagation();
                        window.openMatchCenter365Modal({
                            gameId: match.game365Id || 0,
                            team1: team1,
                            team2: team2,
                            matchTitle: `${team1} × ${team2}`,
                            onWatchLive: () => playMatchChannel(resolvedChannelId, resolvedChannelName)
                        });
                    });
                }

                card.addEventListener('click', () => {
                    playMatchChannel(resolvedChannelId, resolvedChannelName);
                });

                channelsGrid.appendChild(card);
            });
        }

        let currentMatchesSubTab = 'schedule'; // 'schedule' | 'highlights'

        function renderMatchesTopTabsBar() {
            let bar = document.getElementById('matchesTopTabsBar');
            if (currentMode !== 'matches') {
                if (bar) bar.style.display = 'none';
                const hlSub = document.getElementById('highlightLeagueSubBar');
                if (hlSub && currentVodTopicId !== 'sports_highlights') hlSub.style.display = 'none';
                return;
            }
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'matchesTopTabsBar';
                bar.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0 10px;padding:6px;background:rgba(11,18,34,0.92);border:1px solid rgba(56,189,248,0.28);border-radius:14px;';
                channelsGrid.parentNode.insertBefore(bar, channelsGrid);
            }
            bar.style.display = 'flex';
            bar.style.flexWrap = 'wrap';
            const isSchedule = currentMatchesSubTab === 'schedule';
            const isHighlights = currentMatchesSubTab === 'highlights';
            bar.innerHTML = `
                <button type="button" id="matchesTabScheduleBtn" style="flex:1;min-width:140px;padding:10px 14px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isSchedule ? '#38bdf8' : 'transparent'};background:${isSchedule ? 'linear-gradient(135deg,#0284c7,#1d4ed8)' : 'transparent'};color:${isSchedule ? '#ffffff' : '#94a3b8'};display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.2s;">
                    <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:4px;"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>جدول مباريات اليوم</span>
                </button>
                <button type="button" id="matchesTabHighlightsBtn" style="flex:1;min-width:140px;padding:10px 14px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isHighlights ? '#38bdf8' : 'transparent'};background:${isHighlights ? 'linear-gradient(135deg,#0284c7,#1d4ed8)' : 'transparent'};color:${isHighlights ? '#ffffff' : '#94a3b8'};display:flex;align-items:center;justify-content:center;gap:6px;transition:all 0.2s;">
                    <span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="vertical-align:-2px;margin-left:4px;"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M17 3v18"/><path d="M3 8h4"/><path d="M3 16h4"/><path d="M17 8h4"/><path d="M17 16h4"/></svg>ملخصات المباريات</span>
                </button>
            `;

            document.getElementById('matchesTabScheduleBtn').onclick = function() {
                currentMatchesSubTab = 'schedule';
                const hlSub = document.getElementById('highlightLeagueSubBar');
                if (hlSub) hlSub.style.display = 'none';
                renderMatchesTopTabsBar();
                loadDailySportMatches();
            };
            document.getElementById('matchesTabHighlightsBtn').onclick = function() {
                currentMatchesSubTab = 'highlights';
                renderMatchesTopTabsBar();
                channelsSectionTitle.textContent = 'ملخصات وأهداف المباريات';
                fetchVodShowsByTopic('sports_highlights', 1, false, currentHighlightLeague, false);
            };
        }

        // =====================================================================
        // 365SCORES MATCH CENTER (LINEUPS, 2D PITCH, 84 STATS, TIMELINE & VOTES)
        // =====================================================================
        let activeMatchCenterData = null;
        let activeMatchCenterTab = 'lineups'; // 'lineups' | 'stats' | 'events'
        let activeLineupTeamSide = 'home'; // 'home' | 'away'
        let activeSelectedPlayer365 = null;
        window._activeMatchCenterWatchCallback = null;

        const DEFAULT_PLAYER_365_AVATAR = 'https://imagecache.365scores.com/image/upload/f_png,w_96,h_96,c_limit,q_auto:eco,dpr_2,d_Athletes:default.png/v1/Athletes/default';

        window.selectMatchCenterPlayer365 = function(playerId) {
            if (!activeMatchCenterData) return;
            const isHomeActive = activeLineupTeamSide === 'home';
            const currentLineup = isHomeActive ? activeMatchCenterData.homeTeam.lineup : activeMatchCenterData.awayTeam.lineup;
            if (!currentLineup) return;
            const allPlayers = []
                .concat(currentLineup.starters || [])
                .concat(currentLineup.substitutes || [])
                .concat(currentLineup.missing || []);
            const found = allPlayers.find(p => Number(p.id) === Number(playerId) || Number(p.athleteId) === Number(playerId));
            activeSelectedPlayer365 = found || null;
            renderMatchCenter365Body();
        };

        window.closeMatchCenterPlayer365 = function() {
            activeSelectedPlayer365 = null;
            renderMatchCenter365Body();
        };

        function renderSelectedPlayer365CardHtml(p) {
            if (!p) return '';
            const statsGrid = Array.isArray(p.detailedStats) && p.detailedStats.length > 0
                ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:6px;margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);">
                    ${p.detailedStats.map(st => `
                        <div style="padding:6px 8px;border-radius:9px;text-align:center;background:${st.isTop ? 'rgba(16,185,129,0.16)' : 'rgba(9,13,22,0.85)'};border:1px solid ${st.isTop ? 'rgba(16,185,129,0.4)' : 'rgba(148,163,184,0.14)'};">
                            <div style="font-size:12px;font-weight:900;color:#38bdf8;font-family:monospace;">${escapeHtml(st.value)}</div>
                            <div style="font-size:10px;font-weight:700;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(st.name)}</div>
                        </div>
                    `).join('')}
                   </div>`
                : '';

            const heatMapHtml = p.heatMap
                ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.16);">
                    <div style="font-size:11px;font-weight:900;color:#fbbf24;margin-bottom:6px;">🔥 الخريطة الحرارية لتحركات اللاعب (Heatmap)</div>
                    <div style="max-width:260px;margin:0 auto;border-radius:10px;overflow:hidden;border:1px solid rgba(16,185,129,0.35);background:rgba(6,95,70,0.35);padding:4px;">
                        <img src="${escapeHtml(p.heatMap)}" referrerpolicy="no-referrer" style="width:100%;height:auto;display:block;border-radius:8px;" onerror="this.parentElement.style.display='none'">
                    </div>
                   </div>`
                : '';

            return `
                <div style="padding:12px 14px;border-radius:14px;background:rgba(15,23,42,0.96);border:1.5px solid rgba(56,189,248,0.45);box-shadow:0 12px 30px rgba(0,0,0,0.6);margin-bottom:12px;">
                    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
                        <div style="display:flex;align-items:center;gap:12px;">
                            <div style="position:relative;width:58px;height:58px;border-radius:50%;background:#090d16;border:2px solid #38bdf8;overflow:hidden;flex-shrink:0;">
                                <img src="${escapeHtml(p.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                ${p.jerseyNum > 0 ? `<span style="position:absolute;bottom:0;right:0;background:#0284c7;color:#fff;font-size:10px;font-weight:900;padding:1px 5px;border-top-left-radius:6px;">#${p.jerseyNum}</span>` : ''}
                            </div>
                            <div>
                                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                    <span style="font-size:14px;font-weight:900;color:#fff;">${escapeHtml(p.name || p.shortName)}</span>
                                    ${p.ranking > 0 ? `<span style="padding:2px 7px;border-radius:6px;background:#10b981;color:#fff;font-size:11px;font-weight:900;">★ ${p.ranking.toFixed(1)}</span>` : ''}
                                </div>
                                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;font-size:11px;color:#cbd5e1;font-weight:800;">
                                    <span style="padding:2px 7px;border-radius:6px;background:rgba(56,189,248,0.16);color:#38bdf8;">${escapeHtml(p.formationPositionName || p.positionName || 'لاعب')}</span>
                                    ${p.nationality ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(30,41,59,0.9);display:inline-flex;align-items:center;gap:4px;">${p.countryFlag ? `<img src="${escapeHtml(p.countryFlag)}" referrerpolicy="no-referrer" style="width:14px;height:14px;object-fit:contain;">` : ''}${escapeHtml(p.nationality)}</span>` : ''}
                                    ${p.age && p.age > 0 ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(30,41,59,0.9);">${p.age} سنة</span>` : ''}
                                    ${p.height && p.height > 0 ? `<span style="padding:2px 7px;border-radius:6px;background:rgba(30,41,59,0.9);">${p.height} سم</span>` : ''}
                                </div>
                                ${p.injuryType ? `<div style="margin-top:4px;font-size:11px;color:#f87171;font-weight:800;">🚑 ${escapeHtml(p.injuryType)} ${p.expectedReturn ? `• العودة المتوقعة: ${escapeHtml(p.expectedReturn)}` : ''}</div>` : ''}
                            </div>
                        </div>
                        <button type="button" onclick="window.closeMatchCenterPlayer365()" style="padding:4px 10px;border-radius:8px;background:rgba(30,41,59,0.9);border:1px solid rgba(148,163,184,0.25);color:#cbd5e1;font-family:inherit;font-size:11px;font-weight:900;cursor:pointer;">إغلاق ✕</button>
                    </div>
                    ${statsGrid}
                    ${heatMapHtml}
                </div>
            `;
        }

        function renderPitchFormationHtml(lineup, teamColor, teamName) {
            if (!lineup || !Array.isArray(lineup.starters) || lineup.starters.length === 0) {
                return `
                    <div style="padding:36px 16px;text-align:center;background:rgba(15,23,42,0.75);border-radius:14px;border:1px solid rgba(148,163,184,0.16);color:#94a3b8;font-weight:800;display:flex;flex-direction:column;align-items:center;gap:10px;">
                        <div style="font-size:26px;">🏟️</div>
                        <div style="color:#f1f5f9;font-size:13px;font-weight:900;">التشكيلة الرسمية المؤكدة لفريق ${escapeHtml(teamName)} لم تصدر بعد</div>
                        <div style="font-size:11.5px;color:#94a3b8;max-width:440px;line-height:1.6;">يتم عرض التشكيلة الرسمية المؤكدة فقط فور إعلانها رسمياً قبل انطلاق المباراة بحوالي 60 دقيقة (لا نعرض تشكيلات افتراضية غير مؤكدة).</div>
                        <button type="button" onclick="window.switchMatchCenter365Tab('events')" style="margin-top:4px;padding:7px 14px;border-radius:9px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.35);color:#38bdf8;font-family:inherit;font-size:11.5px;font-weight:900;cursor:pointer;">⏱️ عرض أحداث المباراة والتوقعات</button>
                    </div>
                `;
            }

            // Group starters by tactical line (1 = GK, 2 = DEF, 3 = DM/MID, 4 = AM/WING, 5 = FWD)
            const linesMap = new Map();
            lineup.starters.forEach(p => {
                const lNum = (p.yardFormation && p.yardFormation.line) ? Number(p.yardFormation.line) : 1;
                if (!linesMap.has(lNum)) linesMap.set(lNum, []);
                linesMap.get(lNum).push(p);
            });
            const sortedLineKeys = Array.from(linesMap.keys()).sort((a, b) => a - b);

            const rowsHtml = sortedLineKeys.map(lineKey => {
                const rowPlayers = linesMap.get(lineKey) || [];
                rowPlayers.sort((a, b) => ((a.yardFormation && a.yardFormation.fieldPosition) || 0) - ((b.yardFormation && b.yardFormation.fieldPosition) || 0));

                const playersNodes = rowPlayers.map(p => {
                    const rating = p.ranking > 0 ? p.ranking.toFixed(1) : '';
                    const ratingBg = p.ranking >= 7.5 ? '#10b981' : (p.ranking >= 6.8 ? '#0284c7' : '#d97706');
                    const goalsBadge = p.stats && p.stats.goals > 0 ? `<span style="position:absolute;top:-4px;right:-6px;background:#10b981;color:#fff;border-radius:999px;padding:1px 5px;font-size:9.5px;font-weight:900;box-shadow:0 2px 6px rgba(0,0,0,0.5);">⚽${p.stats.goals > 1 ? p.stats.goals : ''}</span>` : '';
                    const assistBadge = p.stats && p.stats.assists > 0 ? `<span style="position:absolute;top:14px;right:-8px;background:#0284c7;color:#fff;border-radius:999px;padding:0.5px 4px;font-size:8.5px;font-weight:900;box-shadow:0 2px 6px rgba(0,0,0,0.5);">👟${p.stats.assists > 1 ? p.stats.assists : ''}</span>` : '';
                    const cardBadge = (p.stats && p.stats.redCards > 0)
                        ? `<span style="position:absolute;bottom:0;right:-6px;font-size:11px;">🟥</span>`
                        : ((p.stats && p.stats.yellowCards > 0) ? `<span style="position:absolute;bottom:0;right:-6px;font-size:11px;">🟨</span>` : '');
                    const subBadge = (p.stats && p.stats.substitutedOutMinute)
                        ? `<span style="position:absolute;bottom:-2px;left:-6px;background:#0f172a;color:#f87171;border:1px solid rgba(248,113,113,0.4);border-radius:999px;padding:0 4px;font-size:8.5px;font-weight:900;">🔄${escapeHtml(p.stats.substitutedOutMinute)}</span>`
                        : '';
                    const displayName = p.shortName || p.name || (p.jerseyNum ? `#${p.jerseyNum}` : 'لاعب');
                    const posSubtitle = p.formationPositionName || p.positionName || '';

                    return `
                        <div onclick="window.selectMatchCenterPlayer365(${Number(p.id || p.athleteId || 0)})" style="display:flex;flex-direction:column;align-items:center;gap:2px;min-width:64px;max-width:92px;text-align:center;position:relative;z-index:3;cursor:pointer;" title="اضغط لعرض إحصائيات ${escapeHtml(p.name || displayName)}">
                            <div style="position:relative;width:50px;height:50px;border-radius:50%;background:#090d16;border:2px solid ${escapeHtml(teamColor || '#38bdf8')};box-shadow:0 4px 14px rgba(0,0,0,0.55);transition:transform 0.15s;">
                                <img src="${escapeHtml(p.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" alt="${escapeHtml(displayName)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                ${p.jerseyNum > 0 ? `<span style="position:absolute;top:-4px;left:-6px;background:#0f172a;color:#fff;border:1px solid rgba(255,255,255,0.4);border-radius:999px;min-width:19px;height:19px;font-size:9.5px;font-weight:900;display:flex;align-items:center;justify-content:center;padding:0 3px;">${p.jerseyNum}</span>` : ''}
                                ${rating ? `<span style="position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);background:${ratingBg};color:#fff;border-radius:6px;padding:0.5px 5px;font-size:9.5px;font-weight:900;box-shadow:0 2px 6px rgba(0,0,0,0.45);">${rating}</span>` : ''}
                                ${goalsBadge}
                                ${assistBadge}
                                ${cardBadge}
                                ${subBadge}
                            </div>
                            <span style="margin-top:3px;font-size:10.5px;font-weight:900;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.95);background:rgba(9,13,22,0.85);padding:1px 6px;border-radius:6px;max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                                ${escapeHtml(displayName)}
                            </span>
                            ${posSubtitle ? `<span style="font-size:9px;font-weight:800;color:#a7f3d0;background:rgba(0,0,0,0.45);padding:0 5px;border-radius:4px;max-width:86px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(posSubtitle)}</span>` : ''}
                        </div>
                    `;
                }).join('');

                return `
                    <div style="display:flex;align-items:center;justify-content:space-around;width:100%;gap:4px;padding:6px 4px;">
                        ${playersNodes}
                    </div>
                `;
            }).join('');

            // Substitutes & Missing players
            const subsHtml = (lineup.substitutes || []).map(sub => {
                const rating = sub.ranking > 0 ? `<span style="padding:1px 6px;border-radius:6px;background:#0284c7;color:#fff;font-size:10px;font-weight:900;">${sub.ranking.toFixed(1)}</span>` : '';
                const subIn = (sub.stats && sub.stats.substitutedInMinute) ? `<span style="color:#34d399;font-size:10.5px;font-weight:900;">⬆️ ${escapeHtml(sub.stats.substitutedInMinute)}</span>` : '';
                const goals = (sub.stats && sub.stats.goals > 0) ? `<span style="font-size:10.5px;color:#34d399;font-weight:900;">⚽${sub.stats.goals > 1 ? sub.stats.goals : ''}</span>` : '';
                const metaParts = [sub.formationPositionName || sub.positionName || 'بديل'];
                if (sub.nationality) metaParts.push(sub.nationality);
                if (sub.age && sub.age > 0) metaParts.push(`${sub.age} سنة`);

                return `
                    <div onclick="window.selectMatchCenterPlayer365(${Number(sub.id || sub.athleteId || 0)})" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:10px;background:rgba(15,23,42,0.78);border:1px solid rgba(148,163,184,0.16);cursor:pointer;">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                            <div style="width:36px;height:36px;border-radius:50%;background:#090d16;border:1px solid rgba(255,255,255,0.22);overflow:hidden;flex-shrink:0;">
                                <img src="${escapeHtml(sub.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                            </div>
                            <div style="min-width:0;">
                                <div style="font-size:11.5px;font-weight:900;color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                    ${sub.jerseyNum > 0 ? `<span style="color:#38bdf8;margin-left:4px;font-family:monospace;">#${sub.jerseyNum}</span>` : ''}${escapeHtml(sub.name || sub.shortName)}
                                </div>
                                <div style="font-size:10px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(metaParts.join(' • '))}</div>
                            </div>
                        </div>
                        <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                            ${goals}
                            ${subIn}
                            ${rating}
                        </div>
                    </div>
                `;
            }).join('');

            const missingHtml = (lineup.missing || []).map(ms => `
                <div onclick="window.selectMatchCenterPlayer365(${Number(ms.id || ms.athleteId || 0)})" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:10px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.22);cursor:pointer;">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                        <div style="width:34px;height:34px;border-radius:50%;background:#090d16;overflow:hidden;flex-shrink:0;border:1px solid rgba(239,68,68,0.3);">
                            <img src="${escapeHtml(ms.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                        </div>
                        <div style="min-width:0;">
                            <div style="font-size:11.5px;font-weight:800;color:#fca5a5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${ms.jerseyNum > 0 ? `#${ms.jerseyNum} ` : ''}${escapeHtml(ms.name || ms.shortName)}
                            </div>
                            <div style="font-size:9.5px;color:#f87171;">${escapeHtml(ms.positionName || '')}${ms.expectedReturn ? ` • عودة: ${escapeHtml(ms.expectedReturn)}` : ''}</div>
                        </div>
                    </div>
                    <span style="font-size:10px;font-weight:800;color:#f87171;background:rgba(239,68,68,0.16);padding:2px 7px;border-radius:6px;flex-shrink:0;">🚑 ${escapeHtml(ms.injuryType || 'غائب')}</span>
                </div>
            `).join('');

            return `
                <!-- Tactical Header -->
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 14px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.18);border-radius:12px;margin-bottom:10px;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <span style="font-size:12.5px;font-weight:900;color:#fff;">${escapeHtml(teamName)}</span>
                        <span style="padding:2px 8px;border-radius:6px;background:rgba(16,185,129,0.18);color:#34d399;font-size:11px;font-weight:900;">${escapeHtml(lineup.status || 'التشكيلة الرسمية')}</span>
                        <span style="font-size:10px;color:#94a3b8;font-weight:700;">(اضغط على أي لاعب لعرض إحصائياته الكاملة والخريطة الحرارية)</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:10px;">
                        ${lineup.coach ? `
                            <div style="display:flex;align-items:center;gap:6px;">
                                <div style="width:28px;height:28px;border-radius:50%;overflow:hidden;background:#090d16;border:1px solid rgba(255,255,255,0.25);">
                                    <img src="${escapeHtml(lineup.coach.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                </div>
                                <span style="font-size:11.5px;color:#cbd5e1;font-weight:800;">👔 المدرب: <strong style="color:#fff;">${escapeHtml(lineup.coach.name)}</strong>${lineup.coach.nationality ? ` <span style="font-size:10px;color:#94a3b8;">(${escapeHtml(lineup.coach.nationality)})</span>` : ''}</span>
                            </div>
                        ` : ''}
                        <span style="padding:3px 10px;border-radius:8px;background:#0284c7;color:#fff;font-size:12px;font-weight:900;" dir="ltr">${escapeHtml(lineup.formation)}</span>
                    </div>
                </div>

                ${renderSelectedPlayer365CardHtml(activeSelectedPlayer365)}

                <!-- 2D Football Pitch -->
                <div style="position:relative;width:100%;min-height:450px;border-radius:16px;overflow:hidden;background:repeating-linear-gradient(0deg,#065f46 0px,#065f46 38px,#047857 38px,#047857 76px);border:2px solid rgba(255,255,255,0.35);box-shadow:inset 0 0 40px rgba(0,0,0,0.45);display:flex;flex-direction:column;justify-content:space-between;padding:16px 8px;">
                    <!-- Pitch Markings -->
                    <div style="position:absolute;top:0;left:50%;transform:translateX(-50%);width:44%;height:68px;border:1.5px solid rgba(255,255,255,0.28);border-top:none;pointer-events:none;"></div>
                    <div style="position:absolute;top:50%;left:0;right:0;height:1.5px;background:rgba(255,255,255,0.28);pointer-events:none;"></div>
                    <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:86px;height:86px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.28);pointer-events:none;"></div>
                    <div style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:44%;height:68px;border:1.5px solid rgba(255,255,255,0.28);border-bottom:none;pointer-events:none;"></div>

                    ${rowsHtml}
                </div>

                <!-- Substitutes & Missing Grids -->
                ${subsHtml ? `
                    <div style="margin-top:14px;">
                        <h4 style="font-size:12.5px;font-weight:900;color:#38bdf8;margin:0 0 8px;">🔄 دكة البدلاء (${lineup.substitutes.length})</h4>
                        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
                            ${subsHtml}
                        </div>
                    </div>
                ` : ''}

                ${missingHtml ? `
                    <div style="margin-top:14px;">
                        <h4 style="font-size:12.5px;font-weight:900;color:#f87171;margin:0 0 8px;">🚑 الغيابات والإصابات (${lineup.missing.length})</h4>
                        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;">
                            ${missingHtml}
                        </div>
                    </div>
                ` : ''}
            `;
        }

        function renderMatchCenter365Body() {
            const modal = document.getElementById('matchCenter365Modal');
            if (!modal || !activeMatchCenterData) return;
            const d = activeMatchCenterData;

            const isLineups = activeMatchCenterTab === 'lineups';
            const isStats = activeMatchCenterTab === 'stats';
            const isEvents = activeMatchCenterTab === 'events';

            let tabContentHtml = '';

            if (isLineups) {
                const isHomeActive = activeLineupTeamSide === 'home';
                const currentLineup = isHomeActive ? d.homeTeam.lineup : d.awayTeam.lineup;
                const currentColor = isHomeActive ? d.homeTeam.color : d.awayTeam.color;
                const currentName = isHomeActive ? d.homeTeam.name : d.awayTeam.name;

                tabContentHtml = `
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
                        <button type="button" onclick="window.switchMatchCenterLineupSide('home')" style="flex:1;padding:9px 12px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${isHomeActive ? '#38bdf8' : 'rgba(148,163,184,0.2)'};background:${isHomeActive ? 'linear-gradient(135deg,#0284c7,#1d4ed8)' : 'rgba(15,23,42,0.85)'};color:#fff;display:flex;align-items:center;justify-content:center;gap:8px;">
                            <img src="${escapeHtml(d.homeTeam.logo)}" style="width:20px;height:20px;object-fit:contain;" referrerpolicy="no-referrer" onerror="this.style.display='none'">
                            <span>${escapeHtml(d.homeTeam.name)} ${d.homeTeam.lineup ? `(${escapeHtml(d.homeTeam.lineup.formation)})` : ''}</span>
                        </button>
                        <button type="button" onclick="window.switchMatchCenterLineupSide('away')" style="flex:1;padding:9px 12px;border-radius:10px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:1px solid ${!isHomeActive ? '#34d399' : 'rgba(148,163,184,0.2)'};background:${!isHomeActive ? 'linear-gradient(135deg,#059669,#0d9488)' : 'rgba(15,23,42,0.85)'};color:#fff;display:flex;align-items:center;justify-content:center;gap:8px;">
                            <img src="${escapeHtml(d.awayTeam.logo)}" style="width:20px;height:20px;object-fit:contain;" referrerpolicy="no-referrer" onerror="this.style.display='none'">
                            <span>${escapeHtml(d.awayTeam.name)} ${d.awayTeam.lineup ? `(${escapeHtml(d.awayTeam.lineup.formation)})` : ''}</span>
                        </button>
                    </div>
                    ${renderPitchFormationHtml(currentLineup, currentColor, currentName)}
                `;
            } else if (isStats) {
                const topPerfHtml = Array.isArray(d.topPerformers) && d.topPerformers.length > 0
                    ? `<div style="margin-bottom:14px;">
                        <h4 style="font-size:12.5px;font-weight:900;color:#fbbf24;margin:0 0 8px;">⭐ أبرز لاعبي المباراة</h4>
                        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px;">
                            ${d.topPerformers.map(tp => `
                                <div style="padding:10px 12px;border-radius:11px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.16);">
                                    <div style="font-size:11px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:6px;">${escapeHtml(tp.categoryName)}</div>
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                                        ${tp.homePlayer ? `
                                            <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                                                <img src="${escapeHtml(tp.homePlayer.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:32px;height:32px;border-radius:50%;object-fit:cover;background:#090d16;border:1px solid #38bdf8;flex-shrink:0;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                                <div style="min-width:0;">
                                                    <div style="font-size:11px;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(tp.homePlayer.shortName || tp.homePlayer.name)}</div>
                                                    <div style="font-size:10px;color:#38bdf8;font-weight:800;">${escapeHtml(tp.homePlayer.statName)}: ${escapeHtml(tp.homePlayer.statValue)}</div>
                                                </div>
                                            </div>
                                        ` : '<div></div>'}
                                        ${tp.awayPlayer ? `
                                            <div style="display:flex;align-items:center;gap:7px;min-width:0;" dir="ltr">
                                                <img src="${escapeHtml(tp.awayPlayer.photo || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:32px;height:32px;border-radius:50%;object-fit:cover;background:#090d16;border:1px solid #10b981;flex-shrink:0;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                                <div style="min-width:0;">
                                                    <div style="font-size:11px;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(tp.awayPlayer.shortName || tp.awayPlayer.name)}</div>
                                                    <div style="font-size:10px;color:#34d399;font-weight:800;">${escapeHtml(tp.awayPlayer.statName)}: ${escapeHtml(tp.awayPlayer.statValue)}</div>
                                                </div>
                                            </div>
                                        ` : '<div></div>'}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                       </div>`
                    : '';

                if (!d.stats || d.stats.length === 0) {
                    tabContentHtml = `${topPerfHtml}<div style="padding:36px;text-align:center;color:#94a3b8;font-weight:800;">لا توجد إحصائيات مسجلة لهذه المباراة حالياً.</div>`;
                } else {
                    const statsRows = d.stats.map(st => `
                        <div style="padding:10px 14px;background:rgba(15,23,42,0.78);border:1px solid rgba(148,163,184,0.14);border-radius:11px;">
                            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:900;margin-bottom:6px;">
                                <span style="color:#38bdf8;font-family:monospace;font-size:13px;">${escapeHtml(st.homeValue)}</span>
                                <span style="color:#e2e8f0;">${escapeHtml(st.name)}</span>
                                <span style="color:#34d399;font-family:monospace;font-size:13px;">${escapeHtml(st.awayValue)}</span>
                            </div>
                            <div style="display:flex;align-items:center;gap:4px;height:7px;border-radius:999px;overflow:hidden;background:rgba(30,41,59,0.9);">
                                <div style="width:${st.homePct}%;height:100%;background:linear-gradient(90deg,#0284c7,#38bdf8);border-radius:999px;"></div>
                                <div style="width:${st.awayPct}%;height:100%;background:linear-gradient(90deg,#10b981,#059669);border-radius:999px;"></div>
                            </div>
                        </div>
                    `).join('');
                    tabContentHtml = `${topPerfHtml}<div style="display:flex;flex-direction:column;gap:8px;">${statsRows}</div>`;
                }
            } else if (isEvents) {
                // Predictions + Events Timeline + Match Details
                let predHtml = '';
                if (d.predictions && d.predictions.totalVotes > 0) {
                    predHtml = `
                        <div style="padding:14px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.22);border-radius:12px;margin-bottom:12px;">
                            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                                <span style="font-size:12.5px;font-weight:900;color:#fff;">🗳️ تصويت الجماهير (من سيفوز؟)</span>
                                <span style="font-size:11px;color:#94a3b8;font-weight:800;">إجمالي الأصوات: ${d.predictions.totalVotes.toLocaleString()}</span>
                            </div>
                            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:8px;">
                                <div style="padding:8px;border-radius:9px;background:rgba(2,132,199,0.16);border:1px solid rgba(56,189,248,0.3);">
                                    <div style="font-size:14px;font-weight:900;color:#38bdf8;">${d.predictions.homePct}%</div>
                                    <div style="font-size:10.5px;color:#cbd5e1;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(d.homeTeam.name)}</div>
                                </div>
                                <div style="padding:8px;border-radius:9px;background:rgba(148,163,184,0.12);border:1px solid rgba(148,163,184,0.25);">
                                    <div style="font-size:14px;font-weight:900;color:#cbd5e1;">${d.predictions.drawPct}%</div>
                                    <div style="font-size:10.5px;color:#94a3b8;font-weight:800;">تعادل</div>
                                </div>
                                <div style="padding:8px;border-radius:9px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.3);">
                                    <div style="font-size:14px;font-weight:900;color:#34d399;">${d.predictions.awayPct}%</div>
                                    <div style="font-size:10.5px;color:#cbd5e1;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(d.awayTeam.name)}</div>
                                </div>
                            </div>
                        </div>
                    `;
                }

                const eventsRows = (d.events || []).map(ev => {
                    const isHome = ev.teamSide === 'home';
                    const badgeIcon = ev.icon === 'goal' ? '⚽ هدف'
                        : ev.icon === 'penalty' ? '⚽ ركلة جزاء'
                        : ev.icon === 'own_goal' ? '⚽ هدف عكسي'
                        : ev.icon === 'yellow_card' ? '🟨 بطاقة صفراء'
                        : ev.icon === 'red_card' ? '🟥 بطاقة حمراء'
                        : ev.icon === 'substitution' ? '🔄 تبديل'
                        : '⏱️ حدث';

                    return `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;background:rgba(15,23,42,0.78);border-right:3px solid ${isHome ? '#38bdf8' : '#10b981'};border-top:1px solid rgba(148,163,184,0.12);border-bottom:1px solid rgba(148,163,184,0.12);border-left:1px solid rgba(148,163,184,0.12);">
                            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                                <span style="padding:4px 8px;border-radius:8px;background:#090d16;color:#38bdf8;font-family:monospace;font-size:12px;font-weight:900;flex-shrink:0;" dir="ltr">
                                    ${escapeHtml(ev.minute)}${ev.addedTime ? escapeHtml(ev.addedTime) : ''}
                                </span>
                                <div style="width:34px;height:34px;border-radius:50%;background:#090d16;overflow:hidden;flex-shrink:0;border:1px solid rgba(255,255,255,0.15);">
                                    <img src="${escapeHtml(ev.playerPhoto || DEFAULT_PLAYER_365_AVATAR)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;" onerror="this.onerror=null;this.src='${DEFAULT_PLAYER_365_AVATAR}';">
                                </div>
                                <div style="min-width:0;">
                                    <div style="font-size:12px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                        ${escapeHtml(ev.playerName)}
                                    </div>
                                    ${ev.secondaryPlayerName ? `<div style="font-size:10.5px;color:#94a3b8;">${ev.icon === 'substitution' ? 'خروج: ' : 'صناعة: '}${escapeHtml(ev.secondaryPlayerName)}</div>` : ''}
                                </div>
                            </div>
                            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex-shrink:0;">
                                <span style="font-size:11px;font-weight:900;color:${ev.icon.includes('goal') || ev.icon === 'penalty' ? '#34d399' : '#e2e8f0'};">${badgeIcon}</span>
                                <span style="font-size:10px;color:#94a3b8;">${escapeHtml(isHome ? d.homeTeam.name : d.awayTeam.name)}</span>
                            </div>
                        </div>
                    `;
                }).join('');

                tabContentHtml = `
                    ${predHtml}
                    <h4 style="font-size:12.5px;font-weight:900;color:#38bdf8;margin:0 0 8px;">⏱️ الخط الزمني لأحداث المباراة (${(d.events || []).length})</h4>
                    ${eventsRows ? `<div style="display:flex;flex-direction:column;gap:8px;">${eventsRows}</div>` : `<div style="padding:24px;text-align:center;color:#94a3b8;">لا توجد أحداث مسجلة حتى الآن.</div>`}
                `;
            }

            const venueStr = d.venue && d.venue.name ? `🏟️ الملعب: ${d.venue.name}${d.venue.city ? ` (${d.venue.city})` : ''}` : '';
            const refStr = d.referee && d.referee.name ? `⚖️ الحكم: ${d.referee.name}${d.referee.country ? ` (${d.referee.country})` : ''}` : '';
            const playTimeStr = d.actualPlayTime && d.actualPlayTime.actualTimeName
                ? `⏱️ ${d.actualPlayTime.title || 'اللعب الفعلي'}: ${d.actualPlayTime.actualTimeName}`
                : (typeof d.actualPlayTime === 'string' && d.actualPlayTime ? `⏱️ ${d.actualPlayTime}` : '');
            const tvStr = d.tvChannels && d.tvChannels.length > 0 ? `📺 القنوات: ${d.tvChannels.join(' ، ')}` : '';
            const modalHomeScore = (d.isLive || d.isFinished) ? d.homeTeam.score : '-';
            const modalAwayScore = (d.isLive || d.isFinished) ? d.awayTeam.score : '-';

            const goalEvents = (d.events || []).filter(ev => ev && (ev.icon === 'goal' || ev.icon === 'penalty' || ev.icon === 'own_goal'));
            const formatGoalRow = (ev) => {
                const minTxt = `${ev.minute || ''}${ev.addedTime || ''}`;
                const suffix = ev.icon === 'penalty' ? ' (ركلة جزاء)' : (ev.icon === 'own_goal' ? ' (هدف عكسي)' : '');
                return `<div style="font-size:10.5px;color:#a7f3d0;font-weight:800;line-height:1.35;">⚽ ${escapeHtml(ev.playerName)}${suffix} <span dir="ltr" style="color:#38bdf8;font-family:monospace;">${escapeHtml(minTxt)}</span></div>`;
            };
            const homeGoalsHtml = goalEvents.filter(ev => ev.teamSide === 'home').map(formatGoalRow).join('');
            const awayGoalsHtml = goalEvents.filter(ev => ev.teamSide === 'away').map(formatGoalRow).join('');

            modal.innerHTML = `
                <div style="width:100%;max-width:780px;max-height:92dvh;background:#0b111e;border:1px solid rgba(56,189,248,0.35);border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,0.85);display:flex;flex-direction:column;overflow:hidden;" onclick="event.stopPropagation()">
                    <!-- Top Bar -->
                    <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:rgba(15,23,42,0.95);border-bottom:1px solid rgba(148,163,184,0.16);">
                        <div style="display:flex;align-items:center;gap:8px;">
                            ${d.competitionLogo ? `<img src="${escapeHtml(d.competitionLogo)}" style="width:22px;height:22px;object-fit:contain;" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : '🏆'}
                            <span style="font-size:13px;font-weight:900;color:#fff;">${escapeHtml(d.competitionName)} ${d.roundName ? `• ${escapeHtml(d.roundName)}` : ''}</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            ${window._activeMatchCenterWatchCallback ? `
                                <button type="button" id="modalWatchLiveStreamBtn" style="padding:7px 14px;border-radius:10px;background:linear-gradient(135deg,#0284c7,#1d4ed8);border:1px solid rgba(125,211,252,0.45);color:#fff;font-family:inherit;font-size:11.5px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 3px 12px rgba(2,132,199,0.45);transition:all 0.2s;">
                                    <span>▶ مشاهدة البث المباشر</span>
                                </button>
                            ` : ''}
                            <button type="button" onclick="window.closeMatchCenter365Modal()" style="width:32px;height:32px;border-radius:50%;background:rgba(239,68,68,0.2);border:1px solid rgba(239,68,68,0.45);color:#f87171;font-size:15px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
                        </div>
                    </div>

                    <!-- Scoreboard Banner -->
                    <div style="padding:16px;background:linear-gradient(135deg,rgba(15,23,42,0.95),rgba(2,132,199,0.18));border-bottom:1px solid rgba(148,163,184,0.16);">
                        <div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;text-align:center;">
                            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
                                <div style="width:56px;height:56px;border-radius:14px;background:rgba(9,13,22,0.8);border:1px solid rgba(255,255,255,0.15);padding:6px;display:flex;align-items:center;justify-content:center;">
                                    <img src="${escapeHtml(d.homeTeam.logo)}" style="width:100%;height:100%;object-fit:contain;" referrerpolicy="no-referrer" onerror="this.style.display='none'">
                                </div>
                                <span style="font-size:13.5px;font-weight:900;color:#fff;">${escapeHtml(d.homeTeam.name)}</span>
                                ${homeGoalsHtml ? `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:2px;">${homeGoalsHtml}</div>` : ''}
                            </div>

                            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
                                <div style="display:flex;align-items:center;gap:10px;padding:6px 16px;border-radius:12px;background:rgba(9,13,22,0.85);border:1px solid rgba(56,189,248,0.3);font-size:24px;font-weight:900;color:#fff;font-family:monospace;">
                                    <span>${modalHomeScore}</span>
                                    <span style="color:#64748b;">:</span>
                                    <span>${modalAwayScore}</span>
                                </div>
                                <span style="padding:2px 10px;border-radius:999px;background:${d.isLive ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.16)'};color:${d.isLive ? '#f87171' : '#38bdf8'};font-size:11px;font-weight:900;">
                                    ${escapeHtml(d.isLive && d.gameTimeDisplay ? `🔴 ${d.statusText} (${d.gameTimeDisplay})` : (d.statusText || 'لم تبدأ'))}
                                </span>
                                ${d.halfTimeScore ? `<span style="font-size:10px;color:#94a3b8;font-weight:800;">الشوط الأول: (${escapeHtml(d.halfTimeScore)})</span>` : ''}
                                ${d.winDescription ? `<span style="font-size:10.5px;color:#34d399;font-weight:800;">${escapeHtml(d.winDescription)}</span>` : ''}
                            </div>

                            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
                                <div style="width:56px;height:56px;border-radius:14px;background:rgba(9,13,22,0.8);border:1px solid rgba(255,255,255,0.15);padding:6px;display:flex;align-items:center;justify-content:center;">
                                    <img src="${escapeHtml(d.awayTeam.logo)}" style="width:100%;height:100%;object-fit:contain;" referrerpolicy="no-referrer" onerror="this.style.display='none'">
                                </div>
                                <span style="font-size:13.5px;font-weight:900;color:#fff;">${escapeHtml(d.awayTeam.name)}</span>
                                ${awayGoalsHtml ? `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:2px;">${awayGoalsHtml}</div>` : ''}
                            </div>
                        </div>

                        <!-- Info Pills (Stadium, Referee, TV) -->
                        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin-top:12px;font-size:11px;color:#cbd5e1;font-weight:800;">
                            ${venueStr ? `<span style="padding:3px 9px;border-radius:8px;background:rgba(9,13,22,0.65);">${escapeHtml(venueStr)}</span>` : ''}
                            ${refStr ? `<span style="padding:3px 9px;border-radius:8px;background:rgba(9,13,22,0.65);">${escapeHtml(refStr)}</span>` : ''}
                            ${playTimeStr ? `<span style="padding:3px 9px;border-radius:8px;background:rgba(9,13,22,0.65);color:#34d399;">${escapeHtml(playTimeStr)}</span>` : ''}
                            ${tvStr ? `<span style="padding:3px 9px;border-radius:8px;background:rgba(9,13,22,0.65);color:#38bdf8;">${escapeHtml(tvStr)}</span>` : ''}
                        </div>
                    </div>

                    <!-- Navigation Tabs -->
                    <div style="display:flex;align-items:center;gap:6px;padding:8px 12px;background:#090d16;border-bottom:1px solid rgba(148,163,184,0.16);">
                        <button type="button" onclick="window.switchMatchCenter365Tab('lineups')" style="flex:1;padding:8px;border-radius:9px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:none;background:${isLineups ? 'linear-gradient(135deg,#059669,#10b981)' : 'rgba(15,23,42,0.8)'};color:${isLineups ? '#fff' : '#94a3b8'};">
                            🏟️ التشكيلة والخطة
                        </button>
                        <button type="button" onclick="window.switchMatchCenter365Tab('stats')" style="flex:1;padding:8px;border-radius:9px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:none;background:${isStats ? 'linear-gradient(135deg,#0284c7,#2563eb)' : 'rgba(15,23,42,0.8)'};color:${isStats ? '#fff' : '#94a3b8'};">
                            📊 الإحصائيات (${(d.stats || []).length})
                        </button>
                        <button type="button" onclick="window.switchMatchCenter365Tab('events')" style="flex:1;padding:8px;border-radius:9px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;border:none;background:${isEvents ? 'linear-gradient(135deg,#7c3aed,#2563eb)' : 'rgba(15,23,42,0.8)'};color:${isEvents ? '#fff' : '#94a3b8'};">
                            ⏱️ الأحداث والتوقعات (${(d.events || []).length})
                        </button>
                    </div>

                    <!-- Scrollable Content Body -->
                    <div style="padding:14px;overflow-y:auto;flex:1;">
                        ${tabContentHtml}
                    </div>
                </div>
            `;

            const watchBtn = document.getElementById('modalWatchLiveStreamBtn');
            if (watchBtn && window._activeMatchCenterWatchCallback) {
                watchBtn.onclick = function() {
                    const cb = window._activeMatchCenterWatchCallback;
                    window.closeMatchCenter365Modal();
                    if (typeof cb === 'function') cb();
                };
            }
        }

        window.switchMatchCenter365Tab = function(tabName) {
            activeMatchCenterTab = tabName || 'lineups';
            renderMatchCenter365Body();
        };

        window.switchMatchCenterLineupSide = function(side) {
            activeLineupTeamSide = side === 'away' ? 'away' : 'home';
            activeSelectedPlayer365 = null;
            renderMatchCenter365Body();
        };

        window.closeMatchCenter365Modal = function() {
            const modal = document.getElementById('matchCenter365Modal');
            if (modal) {
                modal.style.display = 'none';
                modal.innerHTML = '';
            }
            document.body.style.overflow = '';
            activeSelectedPlayer365 = null;
            window._activeMatchCenterWatchCallback = null;
        };

        window.openMatchCenter365Modal = async function(opts) {
            opts = opts || {};
            window._activeMatchCenterWatchCallback = opts.onWatchLive || null;

            let modal = document.getElementById('matchCenter365Modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'matchCenter365Modal';
                modal.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(4,7,15,0.86);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl;';
                modal.onclick = function() { window.closeMatchCenter365Modal(); };
                document.body.appendChild(modal);
            }
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';

            modal.innerHTML = `
                <div style="background:#0b111e;border:1px solid rgba(56,189,248,0.35);border-radius:16px;padding:28px 24px;text-align:center;color:#fff;max-width:360px;width:100%;" onclick="event.stopPropagation()">
                    <div class="spinner" style="margin:0 auto 12px;"></div>
                    <div style="font-size:13.5px;font-weight:900;">🏟️ جاري جلب التشكيلة والخطة والإحصائيات من 365Scores...</div>
                </div>
            `;

            try {
                const params = new URLSearchParams();
                if (opts.gameId) params.set('gameId', String(opts.gameId));
                if (opts.url) params.set('url', String(opts.url));
                if (opts.team1) params.set('team1', String(opts.team1));
                if (opts.team2) params.set('team2', String(opts.team2));

                const res = await fetch(`${API_BASE}/api/match-center?${params.toString()}`);
                const json = await res.json();
                if (!res.ok || !json || !json.data) {
                    throw new Error((json && json.error) || 'تعذر العثور على تفاصيل هذه المباراة');
                }
                activeMatchCenterData = json.data;
                const hasConfirmedLineup = Boolean(
                    (json.data.homeTeam?.lineup?.starters && json.data.homeTeam.lineup.starters.length > 0) ||
                    (json.data.awayTeam?.lineup?.starters && json.data.awayTeam.lineup.starters.length > 0)
                );
                activeMatchCenterTab = hasConfirmedLineup
                    ? 'lineups'
                    : ((json.data.stats && json.data.stats.length > 0) ? 'stats' : 'events');
                activeLineupTeamSide = 'home';
                renderMatchCenter365Body();
            } catch (err) {
                modal.innerHTML = `
                    <div style="background:#0b111e;border:1px solid rgba(239,68,68,0.4);border-radius:16px;padding:24px;text-align:center;color:#fff;max-width:400px;width:100%;" onclick="event.stopPropagation()">
                        <div style="font-size:14px;font-weight:900;color:#f87171;margin-bottom:8px;">⚠️ ${escapeHtml(err.message || 'تعذر جلب التشكيلة حالياً')}</div>
                        <p style="font-size:12px;color:#94a3b8;margin-bottom:14px;">بيانات التشكيلة والإحصائيات يتم جلبها تلقائياً لمباريات دراما لايف.</p>
                        <div style="display:flex;align-items:center;justify-content:center;gap:8px;">
                            ${window._activeMatchCenterWatchCallback ? `<button type="button" id="modalWatchLiveErrBtn" style="padding:8px 14px;border-radius:9px;background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;border:none;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer;">▶ تشغيل البث المباشر</button>` : ''}
                            <button type="button" onclick="window.closeMatchCenter365Modal()" style="padding:8px 16px;border-radius:9px;background:rgba(148,163,184,0.2);color:#fff;border:none;font-family:inherit;font-size:12px;font-weight:800;cursor:pointer;">إغلاق</button>
                        </div>
                    </div>
                `;
                const errWatchBtn = document.getElementById('modalWatchLiveErrBtn');
                if (errWatchBtn && window._activeMatchCenterWatchCallback) {
                    errWatchBtn.onclick = function() {
                        const cb = window._activeMatchCenterWatchCallback;
                        window.closeMatchCenter365Modal();
                        if (typeof cb === 'function') cb();
                    };
                }
            }
        };


        // Shorts and Reels viewer removed cleanly
        window.openShortsReelsViewer = function() {};
        window.closeShortsReelsViewer = function() {};

        // 1. Daily Live Sport Matches: GET `${API_BASE}/api/sport-matches` (with SWR Cache)
        async function loadDailySportMatches() {
            topicsStrip.style.display = 'none';
            topicDropdownWrap.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            quick9SubFilters.style.display = 'none';

            renderMatchesTopTabsBar();

            if (currentMatchesSubTab === 'highlights') {
                channelsSectionTitle.textContent = '🎬 ملخصات وأهداف المباريات';
                fetchVodShowsByTopic('sports_highlights', 1, false, currentHighlightLeague, false);
                return;
            }

            const hlSub = document.getElementById('highlightLeagueSubBar');
            if (hlSub) hlSub.style.display = 'none';

            channelsSectionTitle.textContent = 'جدول المباريات المباشرة اليومية';
            channelsSectionSub.textContent = 'مواعيد ونتائج مباشرة دقيقة 100% بتوقيت مكة المكرمة واليمن — انقر فوق أي مباراة لتشغيل القناة الناقلة';

            const cachedObj = readLocalCache(CACHE_KEYS.MATCHES, null);
            const nowMs = Date.now();
            const validCachedMatches =
                cachedObj &&
                typeof cachedObj === 'object' &&
                !Array.isArray(cachedObj) &&
                Array.isArray(cachedObj.items) &&
                cachedObj.items.length > 0 &&
                nowMs - Number(cachedObj.ts || 0) < 45000
                    ? cachedObj.items
                    : null;

            if (validCachedMatches) {
                renderSportMatchesList(validCachedMatches);
            } else {
                renderGridLoading('جاري جلب جدول مباريات اليوم والنتائج الحية...');
            }

            try {
                const res = await fetch(`${API_BASE}/api/sport-matches?_t=${nowMs}`);
                const data = await res.json();
                const matches = (data && data.matches) ? data.matches : [];
                writeLocalCache(CACHE_KEYS.MATCHES, { ts: Date.now(), items: matches });
                if (currentMode === 'matches' && currentMatchesSubTab === 'schedule') {
                    renderSportMatchesList(matches);
                }
            } catch (err) {
                if (!validCachedMatches) {
                    channelsGrid.innerHTML = `
                        <div style="grid-column: 1 / -1; padding: 30px 16px; text-align: center; color: #f87171; font-weight: 700;">
                            تعذر جلب جدول المباريات حالياً، يرجى التحقق من الاتصال والمحاولة مجدداً.
                        </div>
                    `;
                }
            }

            if (!window._matchesAutoRefreshInterval) {
                window._matchesAutoRefreshInterval = setInterval(async () => {
                    if (currentMode !== 'matches' || currentMatchesSubTab !== 'schedule' || document.hidden) return;
                    try {
                        const r = await fetch(`${API_BASE}/api/sport-matches?_t=${Date.now()}`);
                        const d = await r.json();
                        if (d && Array.isArray(d.matches) && currentMode === 'matches' && currentMatchesSubTab === 'schedule') {
                            writeLocalCache(CACHE_KEYS.MATCHES, { ts: Date.now(), items: d.matches });
                            renderSportMatchesList(d.matches);
                        }
                    } catch (_e) {}
                }, 30000);
            }
        }

        // 2. Live TV Bouquets & Radio Bouquets Grid Navigation System (شبكة الباقات الذكية)
        let isViewingBouquetsGrid = true;
        let currentBouquetCategoryFilter = 'all';

        function classifyBouquetTopic(t) {
            const rawName = String(t.name || '');
            const lower = rawName.toLowerCase();
            const idStr = String(t.id || '').toLowerCase();
            const isMtv = idStr.startsWith('mtv_');
            const source = isMtv ? 'masstv' : 'source1';
            const sourceLabel = isMtv ? 'MASSTV' : 'المصدر 1';

            // Clean display name (remove noisy prefixes like 📡 MASSTV •)
            const cleanName = rawName.replace(/^📡\s*MASSTV\s*•\s*/i, '').trim() || rawName;

            // VIP Priority Score (lower = higher priority at the very top of the grid)
            let priority = 500;
            if (lower.includes('bein') || lower.includes('بي ان') || lower.includes('بي إن')) priority = 1;
            else if (lower.includes('ssc') || lower.includes('الرياضية السعودية')) priority = 2;
            else if (lower.includes('alkass') || lower.includes('الكأس') || lower.includes('الكاس') || lower.includes('أبوظبي الرياضية') || lower.includes('ad sport')) priority = 3;
            else if (lower.includes('الأكثر مشاهدة') || idStr === 'hot_now' || lower.includes('باقات مميزة')) priority = 4;
            else if (lower.includes('mbc') || lower.includes('ام بي سي') || lower.includes('إم بي سي')) priority = 5;
            else if (lower.includes('يمن') || lower.includes('yemen')) priority = 6;
            else if (lower.includes('osn') || lower.includes('شاهد') || lower.includes('shahid') || lower.includes('روتانا') || lower.includes('rotana') || lower.includes('netflix')) priority = 7;
            else if (lower.includes('أخبار') || lower.includes('اخبار') || lower.includes('الإخبارية') || lower.includes('news') || lower.includes('الجزيرة') || lower.includes('العربية')) priority = 8;
            else if (lower.includes('رياض') || lower.includes('sport')) priority = 9;
            else if (idStr.startsWith('mtv_cat_live_')) priority = 600;

            // Category Classification
            let cat = 'other';
            let catLabel = 'باقة متنوعة';
            let icon = '📺';

            if (lower.includes('bein') || lower.includes('بي ان') || lower.includes('بي إن') || lower.includes('ssc') || lower.includes('رياض') || lower.includes('sport') || lower.includes('الكأس') || lower.includes('الكاس') || lower.includes('alkass') || lower.includes('dazn') || lower.includes('sky sport') || lower.includes('tnt') || lower.includes('canal+') || lower.includes('arena') || lower.includes('super sport') || lower.includes('premier') || lower.includes('لاليغا') || lower.includes('مباريات')) {
                cat = 'sports';
                catLabel = '⚽ رياضية';
                icon = '⚽';
            } else if (lower.includes('mbc') || lower.includes('ام بي سي') || lower.includes('إم بي سي') || lower.includes('osn') || lower.includes('روتانا') || lower.includes('rotana') || lower.includes('شاهد') || lower.includes('shahid') || lower.includes('أفلام') || lower.includes('افلام') || lower.includes('مسلسلات') || lower.includes('دراما') || lower.includes('سينما') || lower.includes('ترفيه') || lower.includes('movie') || lower.includes('cinema') || lower.includes('series') || lower.includes('drama') || lower.includes('netflix') || lower.includes('hbo') || lower.includes('box office') || lower.includes('art ') || lower.includes('اي ار تي')) {
                cat = 'entertainment';
                catLabel = '🎬 ترفيه وأفلام';
                icon = '🎬';
            } else if (lower.includes('أخبار') || lower.includes('اخبار') || lower.includes('الإخبارية') || lower.includes('news') || lower.includes('الجزيرة') || lower.includes('العربية') || lower.includes('وثائق') || lower.includes('documentary') || lower.includes('nat geo') || lower.includes('ناشيونال') || lower.includes('discovery')) {
                cat = 'news';
                catLabel = '📰 أخبار ووثائقي';
                icon = '📰';
            } else if (lower.includes('أطفال') || lower.includes('اطفال') || lower.includes('كرتون') || lower.includes('kids') || lower.includes('cartoon') || lower.includes('spacetoon') || lower.includes('سبيستون') || lower.includes('طيور') || lower.includes('ماجد') || lower.includes('قرآن') || lower.includes('اسلام') || lower.includes('إسلام') || lower.includes('ديني') || lower.includes('المجد')) {
                cat = 'kids_religion';
                catLabel = '👶 أطفال ودين';
                icon = '🎈';
            } else if (lower.includes('يمن') || lower.includes('yemen') || lower.includes('سعودي') || lower.includes('مصر') || lower.includes('خليج') || lower.includes('إمارات') || lower.includes('امارات') || lower.includes('كويت') || lower.includes('قطر') || lower.includes('عمان') || lower.includes('بحرين') || lower.includes('عراق') || lower.includes('سوري') || lower.includes('لبنان') || lower.includes('أردن') || lower.includes('اردن') || lower.includes('فلسطين') || lower.includes('مغرب') || lower.includes('جزائر') || lower.includes('تونس') || lower.includes('ليبي') || lower.includes('سودان') || lower.includes('عربي') || lower.includes('arab') || lower.includes('تركيا') || lower.includes('turk')) {
                cat = 'countries';
                catLabel = '🌍 دول وقنوات';
                icon = '🌍';
            }

            if (priority <= 9) {
                catLabel = '⭐ باقة مميزة';
            }

            return {
                id: t.id,
                name: cleanName,
                rawName: rawName,
                image: t.image || '',
                priority,
                isVip: priority <= 9,
                cat,
                catLabel,
                icon,
                source,
                sourceLabel
            };
        }

        function ensureBouquetsHelperBars() {
            let navBar = document.getElementById('bouquetActiveNavBar');
            if (!navBar) {
                navBar = document.createElement('div');
                navBar.id = 'bouquetActiveNavBar';
                navBar.className = 'bouquet-nav-bar';
                navBar.style.display = 'none';
                liveSubToolbar.appendChild(navBar);
            }
            let catBar = document.getElementById('bouquetCategoryFiltersBar');
            if (!catBar) {
                catBar = document.createElement('div');
                catBar.id = 'bouquetCategoryFiltersBar';
                catBar.className = 'bouquet-cat-filters-bar';
                catBar.style.display = 'none';
                liveSubToolbar.appendChild(catBar);
            }
            return { navBar, catBar };
        }

        function hideBouquetsHelperBars() {
            const navBar = document.getElementById('bouquetActiveNavBar');
            if (navBar) navBar.style.display = 'none';
            const catBar = document.getElementById('bouquetCategoryFiltersBar');
            if (catBar) catBar.style.display = 'none';
        }

        function renderLiveBouquetChannelCardsRow(container, channels, appendMode) {
            if (!container || !Array.isArray(channels) || channels.length === 0) return;
            const frag = document.createDocumentFragment();

            channels.forEach(ch => {
                const chId = ch.apiChannelId || ch.id;
                const chName = String(ch.name || ch.title || 'قناة مباشرة').trim();
                const logoInfo = resolveMediaLogo(ch.logo || ch.image || ch.img_url || '', 'img/c1.jpg', 120, chName);
                const badge = ch.badge || ch.res || (ch.isRadio ? 'بث إذاعي نقي' : '4K HD');
                const isCurrent = currentPlayingItem && String(currentPlayingItem.id) === String(chId);

                const card = document.createElement('div');
                card.className = `fast-ch-card ${isCurrent ? 'active' : ''}`;
                if (isCurrent) {
                    card.style.borderColor = 'rgba(56, 189, 248, 0.85)';
                    card.style.boxShadow = '0 0 16px rgba(14, 165, 233, 0.35)';
                }
                card.innerHTML = `
                    <span class="fast-ch-live-pill"><span class="live-blink-dot" style="width:5px;height:5px;"></span>${ch.isRadio ? 'RADIO' : 'LIVE'}</span>
                    <div class="fast-ch-logo-wrap">
                        <img src="${escapeHtml(logoInfo.primary)}" data-backup-src="${escapeHtml(logoInfo.backup)}" data-local-src="${escapeHtml(logoInfo.local)}" referrerpolicy="no-referrer" alt="${escapeHtml(chName)}" loading="lazy" onerror="window._handleLogoErr(this);">
                    </div>
                    <span class="fast-ch-name" title="${escapeHtml(chName)}">${escapeHtml(chName)}</span>
                    <span class="fast-ch-badge">${escapeHtml(String(badge))}</span>
                `;

                card.onclick = () => {
                    activePlaylist = channels;
                    playLiveChannelObject(ch, true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                };

                frag.appendChild(card);
            });

            if (!appendMode) {
                container.innerHTML = '';
            }
            container.appendChild(frag);
        }

        function renderBouquetsGrid(topicsList, type, filterQuery) {
            const isRadio = (type === 'radio');
            isViewingBouquetsGrid = true;
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            quick9SubFilters.style.display = 'none';

            const { navBar, catBar } = ensureBouquetsHelperBars();
            navBar.style.display = 'none';

            channelsSectionTitle.textContent = isRadio ? 'باقات الراديو المباشر' : 'باقات البث التلفزيوني المباشر';
            channelsSectionSub.textContent = isRadio
                ? 'جميع الباقات الإذاعية معروضة في صفوف سريعة للاستماع الفوري بضغطة واحدة'
                : 'جميع باقات القنوات المباشرة من المصدرين معروضة في صفوف تفاعلية مع تشغيل فوري بضغطة واحدة';
            if (globalSmartSearchInput && !filterQuery) {
                globalSmartSearchInput.placeholder = isRadio
                    ? 'ابحث عن باقة إذاعية أو محطة راديو...'
                    : 'ابحث عن باقة (مثل: بي ان، MBC، اليمن) أو ابحث عن أي قناة...';
            }

            // Classify and sort bouquets so VIP bouquets (beIN, SSC, MBC, Yemen, etc.) appear first
            const enriched = (topicsList || [])
                .filter(t => String(t.id) !== 'mtv_cat_live_all')
                .map((t, idx) => {
                    const info = classifyBouquetTopic(t);
                    info.origIdx = idx;
                    return info;
                })
                .sort((a, b) => {
                    if (a.priority !== b.priority) return a.priority - b.priority;
                    return a.origIdx - b.origIdx;
                });

            // Category Filter Chips Bar (for TV Bouquets)
            if (!isRadio) {
                catBar.style.display = 'flex';
                const categories = [
                    { id: 'all', label: '🌟 كل الباقات' },
                    { id: 'vip', label: '⭐ أهم الباقات' },
                    { id: 'source1', label: '📺 باقات المصدر 1' },
                    { id: 'masstv', label: '🔥 باقات MASSTV' },
                    { id: 'sports', label: '⚽ رياضية' },
                    { id: 'entertainment', label: '🎬 ترفيه وأفلام' },
                    { id: 'countries', label: '🌍 الدول العربية والعالم' },
                    { id: 'news', label: '📰 أخبار ووثائقي' },
                    { id: 'kids_religion', label: '🎈 أطفال ودين' }
                ];
                catBar.innerHTML = '';
                categories.forEach(c => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `bouquet-cat-chip ${currentBouquetCategoryFilter === c.id ? 'active' : ''}`;
                    btn.textContent = c.label;
                    btn.onclick = () => {
                        currentBouquetCategoryFilter = c.id;
                        renderBouquetsGrid(topicsList, type, filterQuery);
                    };
                    catBar.appendChild(btn);
                });
            } else {
                catBar.style.display = 'none';
            }

            let filtered = enriched;
            const q = String(filterQuery || '').trim().toLowerCase();
            if (q) {
                filtered = filtered.filter(b => b.name.toLowerCase().includes(q) || b.rawName.toLowerCase().includes(q));
            } else if (!isRadio && currentBouquetCategoryFilter !== 'all') {
                if (currentBouquetCategoryFilter === 'vip') {
                    filtered = filtered.filter(b => b.isVip);
                } else if (currentBouquetCategoryFilter === 'source1') {
                    filtered = filtered.filter(b => b.source === 'source1');
                } else if (currentBouquetCategoryFilter === 'masstv') {
                    filtered = filtered.filter(b => b.source === 'masstv');
                } else {
                    filtered = filtered.filter(b => b.cat === currentBouquetCategoryFilter);
                }
            }

            channelsGrid.classList.remove('vod-poster-grid');
            channelsGrid.style.display = 'flex';
            channelsGrid.style.flexDirection = 'column';
            channelsGrid.style.gap = '22px';
            channelsGrid.innerHTML = '';

            if (filtered.length === 0) {
                channelsGrid.innerHTML = `
                    <div style="padding: 30px 16px; text-align: center; color: var(--text-muted); font-weight: 700;">
                        لا توجد باقات مطابقة في هذا التصنيف حالياً.
                    </div>
                `;
                return;
            }

            const rowsFrag = document.createDocumentFragment();

            filtered.forEach(b => {
                const sec = document.createElement('section');
                sec.className = 'section-wrap';
                sec.id = `liveBouquetSec_${b.id}`;
                sec.setAttribute('data-live-topic', b.id);

                const badgeBg = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.16)' : (b.isVip ? 'rgba(245, 158, 11, 0.18)' : 'rgba(14, 165, 233, 0.16)');
                const badgeColor = b.source === 'masstv' ? '#f87171' : (b.isVip ? '#fbbf24' : '#38bdf8');
                const badgeBorder = b.source === 'masstv' ? 'rgba(239, 68, 68, 0.35)' : (b.isVip ? 'rgba(245, 158, 11, 0.4)' : 'rgba(56, 189, 248, 0.35)');
                const sourceBadge = b.source === 'masstv' ? 'MASSTV' : 'المصدر 1';
                const rowIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>`;

                sec.innerHTML = `
                    <div class="section-header">
                        <div class="section-title-wrap">
                            <div class="section-icon-badge" style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">${rowIconSvg}</div>
                            <h2 class="section-title">${escapeHtml(b.name)}</h2>
                            <span class="fast-ch-badge" style="margin-right: 6px;">${sourceBadge}</span>
                        </div>
                        <span class="section-more-link" id="liveOpenBouquetBtn_${b.id}">عرض الكل ◂</span>
                    </div>
                    <div class="scroll-row" id="liveBouquetRow_${b.id}">
                        <div style="padding: 20px 24px; color: #94a3b8; font-weight: 800; font-size: 12.5px;">جاري جلب قنوات "${escapeHtml(b.name)}"...</div>
                    </div>
                `;
                rowsFrag.appendChild(sec);
            });

            channelsGrid.appendChild(rowsFrag);

            // Bind "عرض الكل" buttons to open single bouquet grid
            filtered.forEach(b => {
                const openBtn = document.getElementById(`liveOpenBouquetBtn_${b.id}`);
                if (openBtn) {
                    openBtn.onclick = () => openSingleBouquetChannels(b.id, b.name, type, topicsList);
                }
            });

            const loadedRows = new Set();
            async function loadLiveBouquetRow(topicId, rowEl, isFirstRow) {
                if (!rowEl || loadedRows.has(topicId)) return;
                loadedRows.add(topicId);

                const chCacheKey = `${CACHE_KEYS.TOPIC_CHANNELS_PREFIX}${type || 'tv'}_${topicId}`;
                const cachedChannels = readLocalCache(chCacheKey, null);
                if (Array.isArray(cachedChannels) && cachedChannels.length > 0) {
                    renderLiveBouquetChannelCardsRow(rowEl, cachedChannels, false);
                    if (isFirstRow && !currentPlayingItem) {
                        activePlaylist = cachedChannels;
                        renderQuickChannelsStrip(cachedChannels);
                        pickInitialChannelToPlay(cachedChannels);
                    }
                    return;
                }

                try {
                    const res = await fetch(`${API_BASE}/api/channels?topicId=${encodeURIComponent(topicId)}&topic=${encodeURIComponent(topicId)}&type=${encodeURIComponent(type || 'tv')}`);
                    const data = await res.json();
                    const channels = (data && Array.isArray(data.channels)) ? data.channels : [];
                    if (channels.length > 0) {
                        writeLocalCache(chCacheKey, channels);
                        renderLiveBouquetChannelCardsRow(rowEl, channels, false);
                        if (isFirstRow && !currentPlayingItem) {
                            activePlaylist = channels;
                            renderQuickChannelsStrip(channels);
                            pickInitialChannelToPlay(channels);
                        }
                    } else {
                        rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">لا توجد قنوات متاحة في هذه الباقة حالياً.</div>`;
                    }
                } catch (e) {
                    rowEl.innerHTML = `<div style="padding: 18px 24px; color: #94a3b8; font-size: 12px; font-weight: 700;">تعذر جلب قنوات الباقة مؤقتاً.</div>`;
                }
            }

            // Load first 6 rows immediately
            filtered.slice(0, 6).forEach((b, idx) => {
                const rowEl = document.getElementById(`liveBouquetRow_${b.id}`);
                loadLiveBouquetRow(b.id, rowEl, idx === 0);
            });

            // Lazy load remaining rows via IntersectionObserver
            if ('IntersectionObserver' in window && filtered.length > 6) {
                const rowObserver = new IntersectionObserver((entries, obs) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            const rowEl = entry.target;
                            const tId = rowEl.getAttribute('data-topic-id');
                            obs.unobserve(rowEl);
                            loadLiveBouquetRow(tId, rowEl, false);
                        }
                    });
                }, { rootMargin: '450px 0px' });

                filtered.slice(6).forEach(b => {
                    const rowEl = document.getElementById(`liveBouquetRow_${b.id}`);
                    if (rowEl) {
                        rowEl.setAttribute('data-topic-id', b.id);
                        rowObserver.observe(rowEl);
                    }
                });
            } else {
                filtered.slice(6).forEach(b => {
                    const rowEl = document.getElementById(`liveBouquetRow_${b.id}`);
                    loadLiveBouquetRow(b.id, rowEl, false);
                });
            }
        }

        function openSingleBouquetChannels(topicId, topicName, type, topicsList) {
            const isRadio = (type === 'radio');
            isViewingBouquetsGrid = false;
            if (isRadio) {
                currentRadioTopicId = topicId;
            } else {
                currentTvTopicId = topicId;
                writeLocalCache(CACHE_KEYS.LAST_TV_TOPIC, topicId);
            }

            const allTopics = topicsList || (isRadio ? radioTopicsCache : tvTopicsCache) || [];
            const foundTopic = allTopics.find(t => String(t.id) === String(topicId));
            const cleanTitle = topicName || (foundTopic ? classifyBouquetTopic(foundTopic).name : 'قنوات الباقة');

            channelsSectionTitle.textContent = cleanTitle;
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';

            const { navBar, catBar } = ensureBouquetsHelperBars();
            catBar.style.display = 'none';
            navBar.style.display = 'flex';

            // Build quick switcher options for jumping directly to another bouquet if desired
            const optionsHtml = allTopics
                .filter(t => String(t.id) !== 'mtv_cat_live_all')
                .map(t => {
                    const cName = classifyBouquetTopic(t).name;
                    const sel = String(t.id) === String(topicId) ? 'selected' : '';
                    return `<option value="${escapeHtml(String(t.id))}" ${sel}>${escapeHtml(cName)}</option>`;
                })
                .join('');

            navBar.innerHTML = `
                <button type="button" class="back-to-bouquets-btn" id="backToBouquetsGridBtn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                    <span>العودة لصفوف الباقات ◂</span>
                </button>
                <div style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end;min-width:160px;">
                    <span style="font-size:11px;font-weight:800;color:var(--text-muted);white-space:nowrap;">انتقال سريع:</span>
                    <select id="quickBouquetJumpSelect" class="quality-select" style="max-width:210px;width:100%;height:34px;font-size:11.5px;padding:0 10px;">
                        ${optionsHtml}
                    </select>
                </div>
            `;

            const backBtn = document.getElementById('backToBouquetsGridBtn');
            if (backBtn) {
                backBtn.onclick = () => {
                    renderBouquetsGrid(allTopics, type, '');
                };
            }

            const jumpSelect = document.getElementById('quickBouquetJumpSelect');
            if (jumpSelect) {
                jumpSelect.onchange = (e) => {
                    const nextId = e.target.value;
                    const nextObj = allTopics.find(t => String(t.id) === String(nextId));
                    const nextName = nextObj ? classifyBouquetTopic(nextObj).name : '';
                    openSingleBouquetChannels(nextId, nextName, type, allTopics);
                };
            }

            fetchChannelsInTopic(topicId, type || 'tv', true);
        }

        async function loadTopicsAndChannels(type, forceBouquetsGrid) {
            const isRadio = (type === 'radio');
            channelsSectionTitle.textContent = isRadio ? 'باقات الراديو المباشر' : 'باقات البث التلفزيوني المباشر';
            channelsSectionSub.textContent = isRadio ? 'اختر الباقة الإذاعية للاستماع الفوري بأعلى نقاء صوتي' : 'اختر الباقة التلفزيونية لتصفح وتشغيل القنوات بجودات متعددة (SD / HD / 4K)';
            quick9SubFilters.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            topicsStrip.style.display = 'none';
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';

            const cacheKey = isRadio ? CACHE_KEYS.RADIO_TOPICS : CACHE_KEYS.TV_TOPICS;
            let topics = isRadio ? radioTopicsCache : tvTopicsCache;

            if (!topics || topics.length === 0) {
                const cachedTopics = readLocalCache(cacheKey, []);
                if (Array.isArray(cachedTopics) && cachedTopics.length > 0) {
                    topics = cachedTopics;
                    if (isRadio) radioTopicsCache = topics;
                    else tvTopicsCache = topics;
                }
            }

            const mountTopicsUI = (topicsList) => {
                if (!topicsList || topicsList.length === 0) return;
                renderBouquetsGrid(topicsList, type || 'tv', '');
            };

            // Instant render if cached topics exist
            if (topics && topics.length > 0) {
                mountTopicsUI(topics);
                // Revalidate in background silently after startup settles
                setTimeout(() => {
                    fetch(`${API_BASE}/api/topics?type=${encodeURIComponent(type || 'tv')}`)
                        .then(r => r.json())
                        .then(data => {
                            if (data && Array.isArray(data.topics) && data.topics.length > 0) {
                                writeLocalCache(cacheKey, data.topics);
                                if (isRadio) radioTopicsCache = data.topics;
                                else tvTopicsCache = data.topics;
                            }
                        })
                        .catch(() => {});
                }, 3500);
                return;
            }

            renderGridLoading(isRadio ? 'جاري جلب باقات الراديو...' : 'جاري جلب باقات البث التلفزيوني...');
            try {
                const res = await fetch(`${API_BASE}/api/topics?type=${encodeURIComponent(type || 'tv')}`);
                const data = await res.json();
                topics = (data && data.topics) ? data.topics : [];
                if (topics.length > 0) {
                    writeLocalCache(cacheKey, topics);
                    if (isRadio) radioTopicsCache = topics;
                    else tvTopicsCache = topics;
                    mountTopicsUI(topics);
                } else {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: var(--text-muted);">لا توجد باقات متاحة.</div>`;
                }
            } catch (err) {
                channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171; font-weight: 700;">تعذر جلب الباقات حالياً.</div>`;
            }
        }

        function renderTopicsControls(topics, activeTopicId, onSelectTopic) {
            if (topicDropdownWrap) topicDropdownWrap.style.display = 'none';
            topicDropdownSelect.innerHTML = '';
            const selectFrag = document.createDocumentFragment();
            topics.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.id;
                opt.textContent = `${t.name}`;
                if (String(t.id) === String(activeTopicId)) opt.selected = true;
                selectFrag.appendChild(opt);
            });
            topicDropdownSelect.appendChild(selectFrag);
            topicDropdownSelect.onchange = function(e) {
                onSelectTopic(e.target.value);
            };

            topicsStrip.innerHTML = '';
            const INITIAL_TOPICS_LIMIT = 28;
            let displayTopics = topics.slice(0, INITIAL_TOPICS_LIMIT);
            if (activeTopicId && !displayTopics.some(t => String(t.id) === String(activeTopicId))) {
                const actT = topics.find(t => String(t.id) === String(activeTopicId));
                if (actT) displayTopics.push(actT);
            }

            function createTopicChip(t) {
                const isSelected = String(t.id) === String(activeTopicId);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `quick-ch-chip ${isSelected ? 'active' : ''}`;
                btn.dataset.topicId = t.id;

                let mediaHtml = '';
                if (t.image && typeof t.image === 'string' && t.image.trim()) {
                    const logoInfo = resolveMediaLogo(t.image, '', 44);
                    mediaHtml = `
                        <div class="chip-logo-wrap">
                            <img src="${BLANK_IMG}" data-lazy-src="${escapeHtml(logoInfo.primary)}" data-backup-src="${escapeHtml(logoInfo.backup)}" class="chip-logo" alt="${escapeHtml(t.name)}" decoding="async" onerror="this.onerror=null; if(this.dataset.backupSrc && this.src!==this.dataset.backupSrc){ this.src=this.dataset.backupSrc; } else { this.parentElement.style.display='none'; const d = this.parentElement.nextElementSibling; if(d) d.style.display='inline-block'; }">
                        </div>
                        <span class="chip-dot" style="display: none;"></span>
                    `;
                } else {
                    mediaHtml = `<span class="chip-dot"></span>`;
                }

                btn.innerHTML = `${mediaHtml}<span>${escapeHtml(t.name)}</span>`;
                btn.addEventListener('click', () => {
                    topicDropdownSelect.value = t.id;
                    topicsStrip.querySelectorAll('.quick-ch-chip').forEach(c => c.classList.remove('active'));
                    btn.classList.add('active');
                    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                    onSelectTopic(t.id);
                });
                return btn;
            }

            const stripFrag = document.createDocumentFragment();
            displayTopics.forEach(t => {
                stripFrag.appendChild(createTopicChip(t));
            });

            if (topics.length > INITIAL_TOPICS_LIMIT) {
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'quick-ch-chip';
                moreBtn.style.borderColor = 'rgba(245, 158, 11, 0.45)';
                moreBtn.style.color = '#fbbf24';
                moreBtn.innerHTML = `<span>➕ كل الباقات (${topics.length})</span>`;
                moreBtn.addEventListener('click', () => {
                    moreBtn.remove();
                    const restFrag = document.createDocumentFragment();
                    topics.slice(INITIAL_TOPICS_LIMIT).forEach(t => {
                        if (!topicsStrip.querySelector(`[data-topic-id="${CSS.escape(String(t.id))}"]`)) {
                            restFrag.appendChild(createTopicChip(t));
                        }
                    });
                    topicsStrip.appendChild(restFrag);
                    observeLazyImages(topicsStrip);
                });
                stripFrag.appendChild(moreBtn);
            }

            topicsStrip.appendChild(stripFrag);
            observeLazyImages(topicsStrip);
        }

        function pickInitialChannelToPlay(channelsList) {
            if (!channelsList || channelsList.length === 0) return;
            const lastWatched = readLocalCache(CACHE_KEYS.LAST_WATCHED, null);
            if (lastWatched && lastWatched.id) {
                const matchedIdx = channelsList.findIndex(function(c) {
                    return String(c.apiChannelId || c.id) === String(lastWatched.apiChannelId || lastWatched.id);
                });
                if (matchedIdx !== -1) {
                    switchChannelFromList(matchedIdx);
                    return;
                }
                if ((lastWatched.url && String(lastWatched.url).trim()) || (lastWatched.backup && String(lastWatched.backup).trim()) || (lastWatched.channelUrl && String(lastWatched.channelUrl).trim()) || (lastWatched.channelBackup && String(lastWatched.channelBackup).trim())) {
                    playLiveChannelObject(lastWatched);
                    return;
                }
            }
            switchChannelFromList(0);
        }

        // 3. Channels inside each Bouquet: GET `${API_BASE}/api/channels?topicId=${id}&type=tv` (with SWR Cache)
        async function fetchChannelsInTopic(topicId, type, userOpenedBouquet) {
            const chCacheKey = `${CACHE_KEYS.TOPIC_CHANNELS_PREFIX}${type || 'tv'}_${topicId}`;
            const cachedChannels = readLocalCache(chCacheKey, null);
            const hasCached = Boolean(cachedChannels && Array.isArray(cachedChannels) && cachedChannels.length > 0 && (cachedChannels[0].url || cachedChannels[0].backup));

            if (hasCached) {
                if (!isViewingBouquetsGrid || userOpenedBouquet) {
                    renderChannelsList(cachedChannels, false);
                }
                if (!currentPlayingItem) {
                    pickInitialChannelToPlay(cachedChannels);
                }
            } else if (!isViewingBouquetsGrid || userOpenedBouquet) {
                renderGridLoading('جاري تحميل قنوات الباقة...');
            }

            try {
                const res = await fetch(`${API_BASE}/api/channels?topicId=${encodeURIComponent(topicId)}&topic=${encodeURIComponent(topicId)}&type=${encodeURIComponent(type || 'tv')}`);
                const data = await res.json();
                const channels = (data && data.channels) ? data.channels : [];
                if (channels.length > 0) {
                    writeLocalCache(chCacheKey, channels);
                }
                if ((currentMode === 'tv' || currentMode === 'radio') && String(topicId) === String(type === 'radio' ? currentRadioTopicId : currentTvTopicId)) {
                    if (channels.length > 0 && !isViewingBouquetsGrid) {
                        renderChannelsList(channels, false);
                    }
                    if (!currentPlayingItem && channels.length > 0) {
                        pickInitialChannelToPlay(channels);
                    }
                }
            } catch (err) {
                if (!hasCached && !isViewingBouquetsGrid) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171; font-weight: 700;">تعذر جلب قنوات هذه الباقة حالياً.</div>`;
                }
            }
        }

        // Favorites Section View
        function loadFavoriteChannelsSection() {
            hideBouquetsHelperBars();
            channelsSectionTitle.textContent = 'قنواتك المفضلة المحفوظة ⭐';
            channelsSectionSub.textContent = 'قنواتك المفضلة محفوظة على جهازك للوصول السريع الفوري في أي وقت';
            quick9SubFilters.style.display = 'none';
            topicsStrip.style.display = 'none';
            topicDropdownWrap.style.display = 'none';
            vodPaginationWrap.style.display = 'none';

            channelsGrid.classList.remove('vod-poster-grid');
            const favs = getFavoriteChannels();
            if (favs.length === 0) {
                channelsGrid.innerHTML = `
                    <div style="grid-column: 1 / -1; padding: 32px 16px; text-align: center; color: var(--text-muted); font-weight: 700;">
                        لم تقم بإضافة أي قناة إلى المفضلة بعد. اضغط على علامة النجمة (☆) أعلى أي قناة لإضافتها هنا.
                    </div>
                `;
                return;
            }
            renderChannelsList(favs, false);
        }

        // 4. Smart Global Search: GET `${API_BASE}/api/search-channels?q=${encodeURIComponent(query)}` (or VOD / MASSTV search)
        async function executeSmartSearch(query) {
            const q = String(query || '').trim();
            if (!q) return;

            if (currentMode === 'masstv') {
                loadMasstvItemsForCurrentTab(q, 1, false);
                return;
            }

            if (currentMode === 'movies') {
                const { navBar, catBar } = ensureBouquetsHelperBars();
                catBar.style.display = 'none';
                navBar.style.display = 'flex';
                navBar.innerHTML = `
                    <button type="button" class="back-to-bouquets-btn" id="clearMoviesSearchBackBtn">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                        <span>العودة لأقسام الأفلام</span>
                    </button>
                    <span style="font-size:11.5px;font-weight:800;color:#38bdf8;">نتائج البحث: "${escapeHtml(q)}"</span>
                `;
                const cBtn = document.getElementById('clearMoviesSearchBackBtn');
                if (cBtn) {
                    cBtn.onclick = () => {
                        if (globalSmartSearchInput) globalSmartSearchInput.value = '';
                        loadMoviesLibrary();
                    };
                }
                channelsSectionTitle.textContent = `نتائج البحث في قسم الأفلام: "${q}"`;
                vodPaginationWrap.style.display = 'none';
                renderGridLoading('جاري البحث في جميع الأفلام...', 'movies');
                try {
                    const res = await fetch(`${API_BASE}/api/movies/shows?q=${encodeURIComponent(q)}&topicId=all_movies_combined`);
                    const data = await res.json();
                    const shows = (data && data.shows) ? data.shows : [];
                    renderVodShowsGrid(shows, false);
                } catch (err) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر إتمام البحث في الأفلام حالياً.</div>`;
                }
                return;
            }

            if (currentMode === 'vod') {
                const { navBar, catBar } = ensureBouquetsHelperBars();
                catBar.style.display = 'none';
                navBar.style.display = 'flex';
                navBar.innerHTML = `
                    <button type="button" class="back-to-bouquets-btn" id="clearSeriesSearchBackBtn">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                        <span>العودة لأقسام المسلسلات</span>
                    </button>
                    <span style="font-size:11.5px;font-weight:800;color:#38bdf8;">نتائج البحث: "${escapeHtml(q)}"</span>
                `;
                const cBtn = document.getElementById('clearSeriesSearchBackBtn');
                if (cBtn) {
                    cBtn.onclick = () => {
                        if (globalSmartSearchInput) globalSmartSearchInput.value = '';
                        loadVodLibrary();
                    };
                }
                channelsSectionTitle.textContent = `نتائج البحث في المسلسلات: "${q}"`;
                vodPaginationWrap.style.display = 'none';
                renderGridLoading('جاري البحث في جميع المسلسلات...');
                try {
                    const res = await fetch(`${API_BASE}/api/series/shows?q=${encodeURIComponent(q)}`);
                    const data = await res.json();
                    const shows = (data && data.shows) ? data.shows : [];
                    renderVodShowsGrid(shows, false);
                } catch (err) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر إتمام البحث في المسلسلات حالياً.</div>`;
                }
                return;
            }

            // Dual Smart Search for Live TV: Show matching Bouquets at the top + matching Channels below!
            const { navBar, catBar } = ensureBouquetsHelperBars();
            catBar.style.display = 'none';
            navBar.style.display = 'flex';
            navBar.innerHTML = `
                <button type="button" class="back-to-bouquets-btn" id="clearSearchBackToBouquetsBtn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="9 18 15 12 9 6"/></svg>
                    <span>العودة لشبكة كل الباقات</span>
                </button>
                <span style="font-size:11.5px;font-weight:800;color:#38bdf8;">نتائج البحث عن: "${escapeHtml(q)}"</span>
            `;
            const clearBtn = document.getElementById('clearSearchBackToBouquetsBtn');
            if (clearBtn) {
                clearBtn.onclick = () => {
                    if (globalSmartSearchInput) globalSmartSearchInput.value = '';
                    loadTopicsAndChannels(currentMode === 'radio' ? 'radio' : 'tv', true);
                };
            }

            channelsSectionTitle.textContent = `نتائج البحث الشامل: "${q}"`;
            channelsSectionSub.textContent = 'انقر فوق أي باقة لفتحها أو أي قناة لتشغيلها فوراً';
            quick9SubFilters.style.display = 'none';
            vodPaginationWrap.style.display = 'none';
            renderGridLoading('جاري البحث الذكي في الباقات والقنوات...');

            const allTopics = (currentMode === 'radio' ? radioTopicsCache : tvTopicsCache) || [];
            const qLower = q.toLowerCase();
            const matchingBouquets = allTopics
                .filter(t => String(t.id) !== 'mtv_cat_live_all')
                .map(t => classifyBouquetTopic(t))
                .filter(b => b.name.toLowerCase().includes(qLower) || b.rawName.toLowerCase().includes(qLower))
                .slice(0, 9);

            try {
                const res = await fetch(`${API_BASE}/api/search-channels?q=${encodeURIComponent(q)}`);
                const data = await res.json();
                const channels = (data && data.channels) ? data.channels : [];

                if (channels.length > 0) {
                    renderChannelsList(channels, false);
                } else {
                    channelsGrid.innerHTML = '';
                }

                // Prepend matching Bouquet Cards at the top of search results so user can enter a bouquet directly
                if (matchingBouquets.length > 0) {
                    const bFrag = document.createDocumentFragment();
                    matchingBouquets.forEach(b => {
                        const card = document.createElement('div');
                        card.className = `bouquet-grid-card vip-bouquet`;
                        card.innerHTML = `
                            <div class="bouquet-cat-badge">📂 باقة كاملة</div>
                            <div class="ch-logo-container">
                                <div class="bouquet-icon-fallback">${b.icon}</div>
                            </div>
                            <div class="ch-meta-title">${escapeHtml(b.name)}</div>
                            <div class="bouquet-enter-pill">
                                <span>فتح الباقة</span>
                                <span>◂</span>
                            </div>
                        `;
                        card.onclick = () => {
                            openSingleBouquetChannels(b.id, b.name, currentMode === 'radio' ? 'radio' : 'tv', allTopics);
                        };
                        bFrag.appendChild(card);
                    });
                    channelsGrid.insertBefore(bFrag, channelsGrid.firstChild);
                } else if (channels.length === 0) {
                    channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: var(--text-muted); font-weight: 700;">لا توجد باقات أو قنوات مطابقة لبحثك "${escapeHtml(q)}".</div>`;
                }
            } catch (err) {
                channelsGrid.innerHTML = `<div style="grid-column: 1 / -1; padding: 30px; text-align: center; color: #f87171;">تعذر البحث حالياً.</div>`;
            }
        }

        let currentHighlightLeague = 'all';

        function ensureSportsHighlightsTopic(list) {
            const arr = Array.isArray(list) ? list.slice() : [];
            if (!arr.some(t => t && t.id === 'sports_highlights')) {
                arr.unshift({
                    id: 'sports_highlights',
                    name: '⚽ ملخصات وأهداف المباريات 🔥',
                    image: '',
                    badge: 'فيديو HD'
                });
            }
            return arr;
        }

        // =====================================================================
        // ANTI-INSPECT, STREAM SOURCE SHIELD & DOM TAMPER PROTECTION
        // =====================================================================
        (function _initSecurityShieldAndSpeedHub() {
            // 1. Block Right-Click Context Menu (except inside text inputs)
            document.addEventListener('contextmenu', function(e) {
                var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
                if (tag === 'input' || tag === 'textarea') return;
                e.preventDefault();
                return false;
            }, false);

            // 2. Block DevTools & Source View Shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U, Ctrl+S)
            document.addEventListener('keydown', function(e) {
                var key = e.keyCode || e.which;
                var ch = String.fromCharCode(key).toUpperCase();
                var isCtrlOrCmd = e.ctrlKey || e.metaKey;
                if (
                    key === 123 || // F12
                    (isCtrlOrCmd && e.shiftKey && (ch === 'I' || ch === 'J' || ch === 'C')) ||
                    (isCtrlOrCmd && (ch === 'U' || ch === 'S'))
                ) {
                    e.preventDefault();
                    e.stopPropagation();
                    return false;
                }
            }, true);

            // 3. Prevent dragging video elements or images to reveal raw URLs
            document.addEventListener('dragstart', function(e) {
                var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
                if (tag === 'video' || tag === 'img' || tag === 'a') {
                    e.preventDefault();
                }
            }, false);

            // 4. MutationObserver Shield: Prevent deleting or hiding #networkLockOverlay when blocked
            if (window.MutationObserver && document.body) {
                var lockObserver = new MutationObserver(function() {
                    if (!window._networkBlocked) return;
                    var lockEl = document.getElementById('networkLockOverlay');
                    if (
                        !lockEl ||
                        lockEl.style.display !== 'flex' ||
                        lockEl.style.visibility === 'hidden' ||
                        lockEl.style.opacity === '0'
                    ) {
                        if (typeof window._triggerNetworkKillSwitch === 'function') {
                            window._triggerNetworkKillSwitch();
                        }
                    }
                });
                lockObserver.observe(document.body, { childList: true, subtree: false, attributes: true });
            }

            // 5. Liquid Glass YemenNet Speed Test & Subscriber Services Hub Controller
            var speedBtn = document.getElementById('samiSpeedServicesBtn');
            var speedOverlay = document.getElementById('samiSpeedServicesOverlay');
            var speedCloseBtn = document.getElementById('samiSpeedServicesCloseBtn');
            var tabSpeedBtn = document.getElementById('ispTabSpeedBtn');
            var tabBalanceBtn = document.getElementById('ispTabBalanceBtn');
            var panelSpeed = document.getElementById('ispPanelSpeed');
            var panelBalance = document.getElementById('ispPanelBalance');
            var launchSpeedBtn = document.getElementById('samiLaunchSpeedtestBtn');
            var speedFrameWrap = document.getElementById('samiSpeedtestFrameWrap');
            var pingValueEl = document.getElementById('samiLiveServerPingValue');
            var refreshPingBtn = document.getElementById('samiRefreshPingBtn');
            var speedtestLoaded = false;

            function measureServerPing() {
                if (!pingValueEl) return;
                pingValueEl.textContent = 'جاري القياس...';
                pingValueEl.style.color = '#38bdf8';
                var t0 = Date.now();
                fetch(API_BASE + '/api.json?t=' + t0, { cache: 'no-store' })
                    .then(function() {
                        var rtt = Math.max(1, Date.now() - t0);
                        pingValueEl.textContent = rtt + ' ms (' + (rtt < 90 ? 'ممتاز جداً' : (rtt < 180 ? 'مستقر' : 'متوسط')) + ')';
                        pingValueEl.style.color = rtt < 120 ? '#34d399' : (rtt < 220 ? '#fbbf24' : '#f87171');
                    })
                    .catch(function() {
                        pingValueEl.textContent = 'غير متصل';
                        pingValueEl.style.color = '#f87171';
                    });
            }

            function openSpeedServicesModal() {
                if (!speedOverlay) return;
                speedOverlay.classList.add('open');
                speedOverlay.setAttribute('aria-hidden', 'false');
                measureServerPing();
            }

            function closeSpeedServicesModal() {
                if (!speedOverlay) return;
                speedOverlay.classList.remove('open');
                speedOverlay.setAttribute('aria-hidden', 'true');
            }

            if (speedBtn) {
                speedBtn.addEventListener('click', openSpeedServicesModal);
            }
            if (speedCloseBtn) {
                speedCloseBtn.addEventListener('click', closeSpeedServicesModal);
            }
            if (speedOverlay) {
                speedOverlay.addEventListener('click', function(e) {
                    if (e.target === speedOverlay) closeSpeedServicesModal();
                });
            }
            if (refreshPingBtn) {
                refreshPingBtn.addEventListener('click', measureServerPing);
            }

            if (tabSpeedBtn && tabBalanceBtn && panelSpeed && panelBalance) {
                tabSpeedBtn.addEventListener('click', function() {
                    tabSpeedBtn.classList.add('active');
                    tabBalanceBtn.classList.remove('active');
                    panelSpeed.style.display = 'block';
                    panelBalance.style.display = 'none';
                });
                tabBalanceBtn.addEventListener('click', function() {
                    tabBalanceBtn.classList.add('active');
                    tabSpeedBtn.classList.remove('active');
                    panelBalance.style.display = 'block';
                    panelSpeed.style.display = 'none';
                });
            }

            if (launchSpeedBtn && speedFrameWrap) {
                launchSpeedBtn.addEventListener('click', function() {
                    if (speedtestLoaded) return;
                    speedtestLoaded = true;
                    speedFrameWrap.innerHTML = '<iframe src="https://yem.dualstack.speedtestcustom.com" width="100%" height="420" frameborder="0" style="border:0;width:100%;height:420px;display:block;background:#090e1a;" allow="geolocation *"></iframe>';
                });
            }
        })();

