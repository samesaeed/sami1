import crypto from 'crypto';
import express from 'express';
import pg from 'pg';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  proto,
} from '@whiskeysockets/baileys';
import {
  clearPostgresAuthState,
  clearSignalSessions,
  getSentMessageFromDb,
  saveSentMessageToDb,
  usePostgresAuthState,
} from './authStore.mjs';

const { Pool } = pg;

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = String(process.env.DATABASE_URL || '').trim();
const WA_API_KEY = String(process.env.WA_API_KEY || '').trim();
const SESSION_ID = String(process.env.WA_SESSION_ID || 'main').trim() || 'main';
const DEFAULT_COUNTRY_CODE = String(process.env.DEFAULT_COUNTRY_CODE || '967').replace(/\D/g, '') || '967';
const SELF_PING_URL = String(process.env.SELF_PING_URL || process.env.RENDER_EXTERNAL_URL || '').trim();

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL (Neon PostgreSQL connection string) is required.');
  process.exit(1);
}
if (!WA_API_KEY || WA_API_KEY.length < 12) {
  console.error('ERROR: WA_API_KEY (minimum 12 characters) is required for API security.');
  process.exit(1);
}

function sanitizeDatabaseUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete('channel_binding');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const SAFE_DATABASE_URL = sanitizeDatabaseUrl(DATABASE_URL);

const pool = new Pool({
  connectionString: SAFE_DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
  ssl: SAFE_DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false },
});

const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });

const state = {
  sock: null,
  status: 'starting', // starting | qr | connecting | open | closed | logged_out
  connected: false,
  phone: '',
  pushName: '',
  lastQrText: '',
  lastQrDataUrl: '',
  lastQrUpdatedAt: 0,
  lastError: '',
  startedAt: Date.now(),
  messagesSent: 0,
  reconnectAttempts: 0,
  reconnectTimer: null,
  isShuttingDown: false,
};

function timingSafeMatch(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractApiKey(req) {
  const auth = String(req.headers.authorization || '').trim();
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const headerKey = String(req.headers['x-api-key'] || '').trim();
  if (headerKey) return headerKey;
  if (req.method === 'GET' && typeof req.query.key === 'string') {
    return req.query.key.trim();
  }
  return '';
}

function requireApiKey(req, res, next) {
  const provided = extractApiKey(req);
  if (!timingSafeMatch(provided, WA_API_KEY)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: invalid WA_API_KEY' });
  }
  next();
}

export function normalizePhoneNumber(rawPhone, countryCode = DEFAULT_COUNTRY_CODE) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && countryCode) {
    digits = countryCode + digits.slice(1);
  }
  // If local Yemeni mobile (9 digits starting with 7), prepend 967
  if (digits.length === 9 && digits.startsWith('7') && countryCode === '967') {
    digits = `967${digits}`;
  }
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

// Serial anti-ban message queue with gentle human-like delay
let sendChain = Promise.resolve();
let queuedCount = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueueSend(taskFn) {
  queuedCount += 1;
  const run = sendChain.then(async () => {
    try {
      const res = await taskFn();
      const jitterMs = 1100 + Math.floor(Math.random() * 900);
      await sleep(jitterMs);
      return res;
    } finally {
      queuedCount = Math.max(0, queuedCount - 1);
    }
  });
  sendChain = run.catch(() => {});
  return run;
}

// Bounded CacheStore for Baileys msgRetryCounterCache (prevents E2EE retry loops/stalls)
function createRetryCacheStore(ttlMs = 30 * 60_000, maxEntries = 2000) {
  const store = new Map();
  return {
    get(key) {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (Date.now() > entry.expiresAt) {
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },
    set(key, value) {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      if (store.size > maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey) store.delete(oldestKey);
      }
    },
    del(key) {
      store.delete(key);
    },
    flushAll() {
      store.clear();
    },
  };
}

const msgRetryCounterCache = createRetryCacheStore();

// Dual RAM + Neon PostgreSQL cache of sent messages so WhatsApp E2EE retry requests never fail
const sentMessageCache = new Map();
function cacheSentMessage(msg) {
  const id = msg?.key?.id;
  if (!id || !msg?.message) return;
  sentMessageCache.set(id, msg.message);
  if (sentMessageCache.size > 400) {
    const oldestKey = sentMessageCache.keys().next().value;
    if (oldestKey) sentMessageCache.delete(oldestKey);
  }
  void saveSentMessageToDb(pool, SESSION_ID, id, msg.message);
}

async function resolveCachedMessage(key) {
  if (!key?.id) return undefined;
  const mem = sentMessageCache.get(key.id);
  if (mem) {
    try {
      return proto.Message.fromObject(mem);
    } catch {
      return mem;
    }
  }
  const fromDb = await getSentMessageFromDb(pool, SESSION_ID, key.id);
  if (fromDb) {
    sentMessageCache.set(key.id, fromDb);
    return fromDb;
  }
  return undefined;
}

async function connectWhatsApp() {
  if (state.isShuttingDown) return;
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }

  try {
    state.status = 'connecting';
    state.lastError = '';

    const { state: authState, saveCreds } = await usePostgresAuthState(pool, SESSION_ID);
    const { version } = await fetchLatestBaileysVersion().catch(() => ({
      version: [2, 3000, 1025190524],
    }));

    const sock = makeWASocket({
      version,
      logger,
      printQRInTerminal: false,
      browser: Browsers.ubuntu('Chrome'),
      auth: {
        creds: authState.creds,
        keys: makeCacheableSignalKeyStore(authState.keys, logger),
      },
      msgRetryCounterCache,
      retryRequestDelayMs: 500,
      defaultQueryTimeoutMs: 60_000,
      getMessage: async (key) => resolveCachedMessage(key),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 30_000,
      keepAliveIntervalMs: 25_000,
    });

    state.sock = sock;

    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch (err) {
        console.error('Failed saving creds to Postgres:', err?.message || err);
      }
    });

    sock.ev.on('messages.upsert', ({ messages }) => {
      for (const m of messages || []) {
        if (m?.key?.fromMe && m?.key?.id && m?.message) {
          cacheSentMessage(m);
        }
      }
    });

    sock.ev.on('messages.update', (updates) => {
      for (const u of updates || []) {
        if (u?.update?.status === 1) {
          console.warn('WhatsApp delivery ack error for message:', u?.key?.id, u?.key?.remoteJid);
        }
      }
    });

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        state.status = 'qr';
        state.connected = false;
        state.lastQrText = qr;
        state.lastQrUpdatedAt = Date.now();
        try {
          state.lastQrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
        } catch {}
        console.log('New QR generated — open /qr?key=... to link WhatsApp.');
      }

      if (connection === 'open') {
        state.status = 'open';
        state.connected = true;
        state.reconnectAttempts = 0;
        state.lastQrText = '';
        state.lastQrDataUrl = '';
        state.lastError = '';
        const rawId = String(sock.user?.id || '');
        state.phone = rawId.split(':')[0].split('@')[0] || '';
        state.pushName = String(sock.user?.name || '');
        console.log(`WhatsApp connected cleanly as +${state.phone}`);
      } else if (connection === 'close') {
        state.connected = false;
        const statusCode = Number(lastDisconnect?.error?.output?.statusCode || 0);
        const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
        state.lastError = lastDisconnect?.error?.message || `Disconnected (${statusCode || 'unknown'})`;

        if (isLoggedOut) {
          state.status = 'logged_out';
          state.phone = '';
          console.warn('WhatsApp logged out (401). Clearing saved auth state and awaiting new link...');
          await clearPostgresAuthState(pool, SESSION_ID).catch(() => {});
          if (!state.isShuttingDown) {
            state.reconnectTimer = setTimeout(connectWhatsApp, 3000);
          }
          return;
        }

        state.status = 'closed';
        state.reconnectAttempts += 1;
        const delayMs = Math.min(30_000, 2000 * Math.pow(1.5, Math.min(state.reconnectAttempts, 6)));
        console.warn(`WhatsApp disconnected (${statusCode}). Reconnecting in ${Math.round(delayMs)}ms...`);
        if (!state.isShuttingDown) {
          state.reconnectTimer = setTimeout(connectWhatsApp, delayMs);
        }
      }
    });
  } catch (err) {
    state.status = 'closed';
    state.connected = false;
    state.lastError = err?.message || 'Failed to initialize WhatsApp socket';
    console.error('WhatsApp init error:', state.lastError);
    if (!state.isShuttingDown) {
      state.reconnectTimer = setTimeout(connectWhatsApp, 5000);
    }
  }
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Public Health Check (for cron-job.org / UptimeRobot 24/7 anti-sleep)
app.get(['/', '/health'], async (_req, res) => {
  let dbReady = false;
  try {
    await pool.query('SELECT 1');
    dbReady = true;
  } catch {}
  res.json({
    ok: true,
    service: 'SamiPlus WhatsApp Gateway',
    status: state.status,
    connected: state.connected,
    dbReady,
    uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
    timestamp: new Date().toISOString(),
  });
});

app.get('/status', requireApiKey, (_req, res) => {
  res.json({
    ok: true,
    status: state.status,
    connected: state.connected,
    phone: state.phone,
    pushName: state.pushName,
    hasQr: Boolean(state.lastQrDataUrl),
    messagesSent: state.messagesSent,
    queuedCount,
    lastError: state.lastError || null,
    uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
  });
});

app.get('/qr-json', requireApiKey, (_req, res) => {
  res.json({
    ok: true,
    status: state.status,
    connected: state.connected,
    phone: state.phone,
    qrDataUrl: state.lastQrDataUrl || null,
    updatedAt: state.lastQrUpdatedAt || null,
    lastError: state.lastError || null,
  });
});

app.get('/qr', requireApiKey, (req, res) => {
  const safeKey = encodeURIComponent(extractApiKey(req));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ربط واتساب 24/7</title>
  <style>
    body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:#090d16; color:#f8fafc; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:16px; }
    .card { width:100%; max-width:440px; background:#111827; border:1px solid rgba(255,255,255,0.1); border-radius:20px; padding:24px; text-align:center; box-shadow:0 20px 60px rgba(0,0,0,0.6); }
    h1 { font-size:20px; margin:0 0 8px; }
    p { color:#94a3b8; font-size:13px; margin:0 0 18px; line-height:1.6; }
    .badge { display:inline-block; padding:6px 14px; border-radius:999px; font-size:13px; font-weight:700; margin-bottom:16px; }
    .ok { background:rgba(16,185,129,0.18); color:#34d399; border:1px solid rgba(16,185,129,0.4); }
    .wait { background:rgba(245,158,11,0.18); color:#fbbf24; border:1px solid rgba(245,158,11,0.4); }
    .qr-box { background:#fff; padding:14px; border-radius:16px; display:inline-block; margin:10px 0 18px; }
    .qr-box img { display:block; width:240px; height:240px; }
    .divider { border-top:1px solid rgba(255,255,255,0.08); margin:18px 0; padding-top:16px; }
    input { width:100%; box-sizing:border-box; padding:12px; border-radius:12px; border:1px solid rgba(255,255,255,0.15); background:#0f172a; color:#fff; font-size:15px; text-align:center; direction:ltr; margin-bottom:10px; }
    button { width:100%; padding:12px; border:0; border-radius:12px; background:#10b981; color:#042f2e; font-weight:800; font-size:14px; cursor:pointer; }
    button.danger { background:#ef4444; color:#fff; margin-top:12px; }
    .code-box { margin-top:12px; padding:12px; background:#064e3b; border:1px solid #10b981; border-radius:12px; font-size:22px; font-weight:900; letter-spacing:3px; direction:ltr; display:none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>بوابة الواتساب الدائمة 24/7</h1>
    <p>الجلسة ومفاتيح التشفير محفوظة في قاعدة Neon PostgreSQL الدائمة.</p>
    <div id="statusBadge" class="badge wait">جاري التحميل...</div>
    <div id="qrArea"></div>
    <div id="pairSection" class="divider">
      <p>أو اربط برقم الهاتف (كود من 8 أرقام بدون كاميرا):</p>
      <input id="phoneInput" type="text" placeholder="967770000000" />
      <button onclick="requestPairCode()">توليد كود الربط</button>
      <div id="pairResult" class="code-box"></div>
    </div>
    <button id="refreshSessionsBtn" style="display:none;background:#f59e0b;color:#111827;margin-top:10px" onclick="clearSessions()">تجديد مفاتيح التشفير (حل تعليق الرسائل)</button>
    <button id="logoutBtn" class="danger" style="display:none" onclick="doLogout()">فصل الرقم الحالي</button>
  </div>
  <script>
    const key = "${safeKey}";
    async function refresh() {
      try {
        const res = await fetch('/qr-json?key=' + key);
        const d = await res.json();
        const badge = document.getElementById('statusBadge');
        const qrArea = document.getElementById('qrArea');
        const pairSec = document.getElementById('pairSection');
        const refreshSessionsBtn = document.getElementById('refreshSessionsBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        if (d.connected) {
          badge.className = 'badge ok';
          badge.textContent = 'متصل بالواتساب: +' + (d.phone || '');
          qrArea.innerHTML = '<p style="color:#34d399;font-weight:700;">الواتساب متصل ويعمل 24 ساعة بنجاح</p>';
          pairSec.style.display = 'none';
          refreshSessionsBtn.style.display = 'block';
          logoutBtn.style.display = 'block';
        } else if (d.qrDataUrl) {
          badge.className = 'badge wait';
          badge.textContent = 'امسح الكود من واتساب -> الأجهزة المرتبطة';
          qrArea.innerHTML = '<div class="qr-box"><img src="' + d.qrDataUrl + '" alt="QR" /></div>';
          pairSec.style.display = 'block';
          refreshSessionsBtn.style.display = 'none';
          logoutBtn.style.display = 'none';
        } else {
          badge.className = 'badge wait';
          badge.textContent = 'الحالة: ' + (d.status || 'connecting');
          qrArea.innerHTML = d.lastError ? '<p style="color:#f87171;">' + d.lastError + '</p>' : '';
          pairSec.style.display = 'block';
          refreshSessionsBtn.style.display = 'none';
          logoutBtn.style.display = 'none';
        }
      } catch {}
    }
    async function requestPairCode() {
      const phone = document.getElementById('phoneInput').value.trim();
      const box = document.getElementById('pairResult');
      if (!phone) return;
      const res = await fetch('/pair-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': decodeURIComponent(key) },
        body: JSON.stringify({ phone })
      });
      const d = await res.json();
      box.style.display = 'block';
      box.textContent = d.code || d.error || 'خطأ';
    }
    async function clearSessions() {
      const btn = document.getElementById('refreshSessionsBtn');
      btn.textContent = 'جاري تجديد مفاتيح التشفير...';
      await fetch('/clear-sessions', { method: 'POST', headers: { 'X-API-Key': decodeURIComponent(key) } });
      btn.textContent = 'تم التجديد! أعد إرسال رسالة الآن';
      setTimeout(refresh, 1500);
    }
    async function doLogout() {
      await fetch('/logout', { method: 'POST', headers: { 'X-API-Key': decodeURIComponent(key) } });
      setTimeout(refresh, 1500);
    }
    refresh();
    setInterval(refresh, 3000);
  </script>
</body>
</html>`);
});

app.post('/pair-code', requireApiKey, async (req, res) => {
  try {
    if (!state.sock) {
      return res.status(503).json({ ok: false, error: 'الخدمة قيد التهيئة، حاول بعد ثوانٍ' });
    }
    if (state.connected) {
      return res.status(400).json({ ok: false, error: 'الواتساب متصل بالفعل' });
    }
    const phone = normalizePhoneNumber(req.body?.phone);
    if (!phone) {
      return res.status(400).json({ ok: false, error: 'يرجى إدخال رقم هاتف صحيح مع رمز الدولة' });
    }
    const rawCode = await state.sock.requestPairingCode(phone);
    const formatted = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
    return res.json({ ok: true, phone, code: formatted });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'تعذر توليد كود الربط' });
  }
});

async function deliverTextMessage(to, message) {
  const probeJid = `${to}@s.whatsapp.net`;
  let resolvedJid = probeJid;

  try {
    const results = await state.sock.onWhatsApp(probeJid);
    const match = Array.isArray(results) ? results[0] : null;
    if (match && match.exists === false) {
      return { ok: false, status: 400, error: `الرقم (+${to}) غير مسجل في واتساب` };
    }
    if (match?.jid) {
      resolvedJid = match.jid;
    }
  } catch (err) {
    console.warn('onWhatsApp check skipped:', err?.message || err);
  }

  const isSelfNumber = Boolean(state.phone && to === state.phone);
  const sent = await enqueueSend(async () => {
    if (typeof state.sock.assertSessions === 'function') {
      await state.sock.assertSessions([resolvedJid], false).catch(() => {});
    }
    const out = await state.sock.sendMessage(resolvedJid, { text: message });
    cacheSentMessage(out);
    state.messagesSent += 1;
    return out;
  });

  return {
    ok: true,
    to,
    jid: resolvedJid,
    messageId: sent?.key?.id || null,
    isSelfNumber,
    warning: isSelfNumber
      ? 'تنبيه: الرقم المستلم هو نفس الرقم المربوط بالبوابة؛ جرب الإرسال إلى رقم واتساب آخر للتأكد من الوصول'
      : undefined,
  };
}

app.post('/send', requireApiKey, async (req, res) => {
  try {
    if (!state.sock || !state.connected) {
      return res.status(503).json({ ok: false, error: 'الواتساب غير متصل حالياً، يرجى الربط أولاً' });
    }
    const to = normalizePhoneNumber(req.body?.to || req.body?.phone);
    const message = String(req.body?.message || req.body?.text || '').trim();
    if (!to) {
      return res.status(400).json({ ok: false, error: 'رقم المستلم غير صالح' });
    }
    if (!message || message.length > 2000) {
      return res.status(400).json({ ok: false, error: 'نص الرسالة مطلوب ولا يتجاوز 2000 حرف' });
    }

    const out = await deliverTextMessage(to, message);
    if (!out.ok) {
      return res.status(out.status || 400).json({ ok: false, error: out.error });
    }

    return res.json({
      ok: true,
      to: out.to,
      jid: out.jid,
      messageId: out.messageId,
      isSelfNumber: out.isSelfNumber,
      warning: out.warning,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'فشل إرسال الرسالة' });
  }
});

app.post('/send-otp', requireApiKey, async (req, res) => {
  const to = normalizePhoneNumber(req.body?.to || req.body?.phone);
  const code = String(req.body?.code || '').replace(/\D/g, '').slice(0, 8);
  const appName = String(req.body?.appName || 'تطبيق الرياضة').trim().slice(0, 40);
  if (!to || code.length < 4) {
    return res.status(400).json({ ok: false, error: 'بيانات التحقق غير مكتملة' });
  }
  const text = `رمز التحقق الخاص بك في ${appName}: *${code}*\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص.`;
  try {
    if (!state.sock || !state.connected) {
      return res.status(503).json({ ok: false, error: 'الواتساب غير متصل حالياً' });
    }
    const out = await deliverTextMessage(to, text);
    if (!out.ok) {
      return res.status(out.status || 400).json({ ok: false, error: out.error });
    }
    return res.json({
      ok: true,
      to: out.to,
      jid: out.jid,
      messageId: out.messageId,
      warning: out.warning,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'فشل إرسال كود التحقق' });
  }
});

app.post('/clear-sessions', requireApiKey, async (_req, res) => {
  try {
    await clearSignalSessions(pool, SESSION_ID);
    msgRetryCounterCache.flushAll();
    if (state.sock) {
      try {
        state.sock.end(new Error('Refresh Signal sessions'));
      } catch {}
    }
    state.connected = false;
    state.status = 'connecting';
    setTimeout(connectWhatsApp, 1000);
    res.json({ ok: true, message: 'تم تجديد مفاتيح التشفير بنجاح دون فصل الرقم' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || 'تعذر تجديد مفاتيح التشفير' });
  }
});

app.post('/logout', requireApiKey, async (_req, res) => {
  try {
    if (state.sock) {
      await state.sock.logout().catch(() => {});
    }
    await clearPostgresAuthState(pool, SESSION_ID);
    msgRetryCounterCache.flushAll();
    state.connected = false;
    state.phone = '';
    state.status = 'logged_out';
    setTimeout(connectWhatsApp, 1500);
    res.json({ ok: true, message: 'تم تسجيل الخروج ومسح الجلسة بنجاح' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || 'تعذر تسجيل الخروج' });
  }
});

app.use((err, _req, res, _next) => {
  res.status(err?.status || 500).json({ ok: false, error: err?.message || 'Server error' });
});

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`WhatsApp Gateway listening on 0.0.0.0:${PORT}`);
  await connectWhatsApp();

  // Internal safety self-ping + DB heartbeat so neither Render nor Neon goes idle
  if (SELF_PING_URL && SELF_PING_URL.startsWith('http')) {
    const cleanTarget = `${SELF_PING_URL.replace(/\/+$/, '')}/health`;
    setInterval(() => {
      fetch(cleanTarget).catch(() => {});
    }, 9 * 60 * 1000);
  }
});

async function shutdown() {
  state.isShuttingDown = true;
  if (state.reconnectTimer) clearTimeout(state.reconnectTimer);
  try {
    await pool.end();
  } catch {}
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
