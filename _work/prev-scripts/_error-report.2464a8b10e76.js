import {GameOptions} from './state.db96310d5d48.js';


(function (global) {
    const ErrorReporter = {};
    const config = {
        endpoint: '/error-reporter.php',
        castleId: 'unknown',
    };

    // Keep originals
    const originalConsole = {
        error: console.error,
    };

    function nowTs() {
        return new Date().toISOString();
    }

    function toPlain(val) {
        try {
            if (val instanceof Error) {
                return {
                    type: 'Error',
                    message: String(val.message || val),
                    stack: String(val.stack || ''),
                };
            }
            if (typeof val === 'object' && val !== null) {
                return JSON.parse(JSON.stringify(val));
            }
            return val;
        } catch (e) {
            return String(val);
        }
    }

    function serializeArgs(args) {
        return Array.prototype.map.call(args, toPlain);
    }

    function captureCallerStack() {
        try {
            if (typeof Error.captureStackTrace === 'function') {
                const obj = {};
                Error.captureStackTrace(obj, console.error);
                return String(obj.stack || '');
            }
            const raw = String((new Error()).stack || '');
            const lines = raw.split('\n');
            const cleaned = lines.filter((line, idx) => {
                if (idx === 0) return true;
                return !/_error-report.*\.js/.test(line) && !/console\.error/.test(line) && !/wrapConsole/.test(line);
            });
            return cleaned.join('\n');
        } catch (_) {
            return '';
        }
    }

    const lastSent = { key: null, ts: 0 };
    function shouldSend(key) {
        const t = Date.now();
        if (lastSent.key === key && (t - lastSent.ts) < 2000) return false;
        lastSent.key = key;
        lastSent.ts = t;
        return true;
    }

    function postReport(payload) {
        if (GameOptions.optionErrorReportingEnabled === false)
            return Promise.resolve();

        try {
            if (typeof fetch === 'function') {
                return fetch(config.endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    keepalive: true,
                })
                    .then(async (res) => {
                        let text = '';
                        try { text = await res.text(); } catch (_) {}
                        let json;
                        try { json = text ? JSON.parse(text) : undefined; } catch (_) {}

                        const ok = res.ok && json && json.success === true;
                        if (!ok) {
                            const msg = (json && json.error) ? json.error : (text || ('HTTP ' + res.status));
                            originalConsole.error.call(console, '[ErrorReporter] Failed to send report:', msg);
                        }
                    })
                    .catch((err) => {
                        originalConsole.error.call(console, '[ErrorReporter] Network/send failed:', (err && err.message) ? err.message : String(err));
                    });
            }

            return new Promise((resolve) => {
                try {
                    const xhr = new XMLHttpRequest();
                    xhr.open('POST', config.endpoint, true);
                    xhr.setRequestHeader('Content-Type', 'application/json');
                    xhr.onreadystatechange = function () {
                        if (xhr.readyState === 4) {
                            let json;
                            try { json = JSON.parse(xhr.responseText); } catch (_) {}
                            const ok = xhr.status >= 200 && xhr.status < 300 && json && json.success === true;
                            if (!ok) {
                                const msg = (json && json.error) ? json.error : (xhr.responseText || ('HTTP ' + xhr.status));
                                originalConsole.error.call(console, '[ErrorReporter] Failed to send report:', msg);
                            }
                            resolve();
                        }
                    };
                    xhr.send(JSON.stringify(payload));
                } catch (e) {
                    originalConsole.error.call(console, '[ErrorReporter] XHR send failed:', e && e.message ? e.message : String(e));
                    resolve();
                }
            });
        } catch (e) {
            originalConsole.error.call(console, '[ErrorReporter] Unexpected error while sending:', e && e.message ? e.message : String(e));
            return Promise.resolve();
        }
    }

    function buildReport(params) {
        return {
            clientTimestamp: nowTs(),
            castleId: config.castleId || 'unknown',
            pageUrl: String(location && location.href ? location.href : ''),
            userAgent: (navigator && navigator.userAgent) || '',
            error: {
                message: params.message || '',
                stack: params.stack || '',
                source: params.source || '',
                line: params.line || null,
                column: params.column || null,
                kind: params.kind || 'error',
                extra: params.extra || null
            }
        };
    }

    // ONLY wrap console.error
    function wrapConsoleError() {
        const originalError = originalConsole.error;
        console.error = function () {
            const argsArr = Array.prototype.slice.call(arguments);
            let errLike = null;

            for (let i = 0; i < argsArr.length; i++) {
                if (argsArr[i] instanceof Error) {
                    errLike = argsArr[i];
                    break;
                }
            }

            const stack = errLike && errLike.stack
                ? String(errLike.stack)
                : captureCallerStack();

            const msg = errLike
                ? String(errLike.message || errLike)
                : argsArr.map((a) => String(a)).join(' ');

            const key = (msg || '') + '|' + (stack || '');
            if (shouldSend(key)) {
                postReport(buildReport({
                    message: msg,
                    stack: stack,
                    kind: 'console.error',
                    extra: { consoleArgs: serializeArgs(arguments) }
                }));
            }

            return originalError.apply(console, arguments);
        };
    }

    function installGlobalHandlers() {
        if (typeof window !== 'undefined') {
            window.addEventListener('error', (ev) => {
                try {
                    const e = ev.error;
                    const message = ev.message || (e && e.message) || 'Unhandled error';
                    const stack = (e && e.stack) || '';
                    const src = ev.filename || (e && e.fileName) || '';
                    const line = ev.lineno || (e && e.lineNumber) || null;
                    const column = ev.colno || (e && e.columnNumber) || null;

                    const key = (message || '') + '|' + (stack || '');
                    if (!shouldSend(key)) return;

                    postReport(buildReport({
                        message: String(message),
                        stack: String(stack),
                        source: String(src),
                        line: line,
                        column: column,
                        kind: 'window.onerror'
                    }));
                } catch (_) {}
            });

            window.addEventListener('unhandledrejection', (ev) => {
                try {
                    const reason = ev.reason;
                    const message = (reason && reason.message) ? reason.message : String(reason);
                    const stack = (reason && reason.stack) ? String(reason.stack) : '';
                    const key = (message || '') + '|' + (stack || '');
                    if (!shouldSend(key)) return;

                    postReport(buildReport({
                        message: message,
                        stack: stack,
                        kind: 'unhandledrejection'
                    }));
                } catch (_) {}
            });
        }
    }

    ErrorReporter.init = function (options) {
        options = options || {};
        if (options.endpoint) {
            const endpoint = String(options.endpoint);
            if (endpoint.length > 200) throw new Error('Endpoint URL too long');
            config.endpoint = endpoint;
        }
        if (options.castleId) {
            const castleId = String(options.castleId);
            if (castleId.length > 50) throw new Error('Castle ID too long');
            config.castleId = castleId;
        }

        wrapConsoleError();
        installGlobalHandlers();
    };

    ErrorReporter.setCastleId = function (castleId) {
        config.castleId = String(castleId || 'unknown');
    };

    global.ErrorReporter = ErrorReporter;
})(typeof window !== 'undefined' ? window : this);