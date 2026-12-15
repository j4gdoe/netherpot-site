const crypto = require('crypto');

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmd) {
  if (!URL_ || !TOK) throw new Error('storage_not_configured');
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(URL_, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
      signal: c.signal
    });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j.result;
  } finally {
    clearTimeout(t);
  }
}

function getAllowedAdmins() {
  return new Set(
    String(process.env.ADMIN_DISCORD_IDS || '')
      .split(',')
      .map(s => s.trim())
      .filter(s => /^\d{17,22}$/.test(s))
  );
}

function signingKey() {
  const s = process.env.ADMIN_SECRET || '';
  if (s.length < 32) return null;
  return crypto.createHmac('sha256', s).update('np-session-v2').digest();
}

const sign = p => crypto.createHmac('sha256', signingKey()).update(p).digest('base64url');

function makeSessionToken(uid, username) {
  const payload = {
    jti: crypto.randomUUID(),
    uid: String(uid),
    usr: String(username || '').slice(0, 32),
    exp: Date.now() + 2 * 3600e3
  };
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return p + '.' + sign(p);
}

function parseToken(t) {
  if (!signingKey() || typeof t !== 'string' || !t) return null;
  const parts = t.split('.');
  if (parts.length !== 2) return null;
  const [p, s] = parts;
  if (!p || !s) return null;
  const a = Buffer.from(s);
  const b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(p, 'base64url').toString());
    if (!data || typeof data.jti !== 'string' || typeof data.uid !== 'string' || typeof data.exp !== 'number') {
      return null;
    }
    if (data.exp <= Date.now()) return null;
    if (!getAllowedAdmins().has(data.uid)) return null;
    return data;
  } catch {
    return null;
  }
}

async function checkToken(t) {
  const data = parseToken(t);
  if (!data) return null;
  try {
    const revoked = await redis(['GET', 'netherpot:revoked:' + data.jti]);
    return revoked ? null : data;
  } catch {
    return null;
  }
}

async function revokeToken(t) {
  const data = parseToken(t);
  if (!data) return;
  const ttlSec = Math.max(1, Math.ceil((data.exp - Date.now()) / 1000));
  await redis(['SET', 'netherpot:revoked:' + data.jti, '1', 'EX', String(ttlSec)]);
}

function parseCookies(req) {
  const out = Object.create(null);
  const raw = req && req.headers && req.headers.cookie;
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL === '1';
}

function setAuthCookies(req, res, token) {
  const sec = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `np_sess=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=7200${sec}`,
    `np_ui=1; Path=/; SameSite=Lax; Max-Age=7200${sec}`
  ]);
}

function clearAuthCookies(req, res) {
  const sec = isHttps(req) ? '; Secure' : '';
  res.setHeader('Set-Cookie', [
    `np_sess=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${sec}`,
    `np_ui=; Path=/; SameSite=Lax; Max-Age=0${sec}`
  ]);
}

function checkCsrf(req) {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (!ct.includes('application/json')) return false;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

module.exports = {
  redis,
  getAllowedAdmins,
  signingKey,
  makeSessionToken,
  checkToken,
  revokeToken,
  parseCookies,
  isHttps,
  setAuthCookies,
  clearAuthCookies,
  checkCsrf,
  BOARDS: ['overall', 'lt3'],
  NICK: /^[A-Za-z0-9_]{3,16}$/,
  UPDATED: /^[A-Za-zА-Яа-яЁё0-9 .,:()\-]{1,40}$/,
  KEY: 'netherpot:players',
  HASH_KEY: 'netherpot:players:h',
  AUDIT_KEY: 'netherpot:audit'
};
