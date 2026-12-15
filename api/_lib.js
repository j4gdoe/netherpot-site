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
  } finally { clearTimeout(t); }
}

// Ключ подписи: случайный ADMIN_SECRET + пароль. Смена любого из них отзывает все токены,
// а по перехваченному токену пароль не подобрать.
function signingKey() {
  const s = process.env.ADMIN_SECRET || '', pw = process.env.ADMIN_PASSWORD || '';
  if (s.length < 32 || !pw) return null;
  return crypto.createHmac('sha256', s).update(pw).digest();
}
const sign = p => crypto.createHmac('sha256', signingKey()).update(p).digest('base64url');

function makeToken() {
  const p = Buffer.from(JSON.stringify({ exp: Date.now() + 2 * 3600e3 })).toString('base64url');
  return p + '.' + sign(p);
}
function checkToken(t) {
  if (!signingKey() || !t) return false;
  const [p, s] = String(t).split('.');
  if (!p || !s) return false;
  const a = Buffer.from(s), b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}

module.exports = {
  redis, makeToken, checkToken, signingKey,
  BOARDS: ['home', 'overall', 'lt3'],
  NICK: /^[A-Za-z0-9_]{3,16}$/,
  UPDATED: /^[A-Za-zА-Яа-яЁё0-9 .,:()\-]{1,40}$/,
  KEY: 'netherpot:players'
};
