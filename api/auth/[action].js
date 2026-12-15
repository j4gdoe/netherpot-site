const crypto = require('crypto');
const {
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
  AUDIT_KEY
} = require('../_lib');

const ALLOWED_RETURN = new Set(['/', '/overall', '/lt3', '/overall.html', '/lt3.html']);
const CONSUME_STATE = `
local v = redis.call('GET', KEYS[1])
if v then redis.call('DEL', KEYS[1]) end
return v
`;

function safeReturnTo(raw) {
  const s = typeof raw === 'string' ? raw.trim() : '/';
  return ALLOWED_RETURN.has(s) ? s : '/';
}

function redirectErr(res, returnTo, code) {
  const sep = returnTo.includes('?') ? '&' : '?';
  res.writeHead(302, { Location: `${returnTo}${sep}auth_err=${encodeURIComponent(code)}` });
  res.end();
}

async function fetchJson(url, opts = {}) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch(url, { ...opts, redirect: 'error', signal: c.signal });
    const data = await r.json().catch(() => null);
    return { ok: r.ok, status: r.status, data };
  } finally {
    clearTimeout(t);
  }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const action = (req.query && req.query.action) || urlObj.pathname.split('/').filter(Boolean).pop();

  // 1) Начало входа: редирект на Discord
  if (action === 'login') {
    if (req.method !== 'GET') return res.status(405).end();
    const clientId = process.env.DISCORD_CLIENT_ID;
    const redirectUri = process.env.DISCORD_REDIRECT_URI;
    if (!clientId || !process.env.DISCORD_CLIENT_SECRET || !redirectUri || !signingKey() || !getAllowedAdmins().size) {
      console.error('Discord OAuth env vars are not fully configured');
      return redirectErr(res, '/', 'config');
    }

    const returnTo = safeReturnTo(urlObj.searchParams.get('returnTo'));
    const state = crypto.randomBytes(24).toString('base64url');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

    try {
      await redis(['SET', 'netherpot:oauth:' + state, JSON.stringify({ verifier, returnTo }), 'EX', '300']);
    } catch {
      return redirectErr(res, returnTo, 'storage');
    }

    const sec = isHttps(req) ? '; Secure' : '';
    res.setHeader('Set-Cookie', `np_oauth_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=300${sec}`);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'identify',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256'
    });
    res.writeHead(302, { Location: `https://discord.com/oauth2/authorize?${params.toString()}` });
    return res.end();
  }

  // 2) Коллбэк от Discord
  if (action === 'callback') {
    if (req.method !== 'GET') return res.status(405).end();
    const cookies = parseCookies(req);
    const sec = isHttps(req) ? '; Secure' : '';
    const clearStateCookie = `np_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${sec}`;

    const errParam = urlObj.searchParams.get('error');
    const code = urlObj.searchParams.get('code') || '';
    const state = urlObj.searchParams.get('state') || '';
    const cookieState = cookies.np_oauth_state || '';

    if (errParam) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, '/', 'denied');
    }

    if (!code || !/^[A-Za-z0-9_-]{20,80}$/.test(state) || !cookieState) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, '/', 'invalid_state');
    }

    const a = Buffer.from(state);
    const b = Buffer.from(cookieState);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, '/', 'invalid_state');
    }

    let stored;
    try {
      const raw = await redis(['EVAL', CONSUME_STATE, '1', 'netherpot:oauth:' + state]);
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, '/', 'storage');
    }

    const returnTo = safeReturnTo(stored && stored.returnTo);
    if (!stored || !stored.verifier) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, returnTo, 'expired');
    }

    const tokenRes = await fetchJson('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID || '',
        client_secret: process.env.DISCORD_CLIENT_SECRET || '',
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI || '',
        code_verifier: stored.verifier
      })
    }).catch(() => ({ ok: false, data: null }));

    if (!tokenRes.ok || !tokenRes.data || !tokenRes.data.access_token) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, returnTo, 'discord');
    }

    const userRes = await fetchJson('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenRes.data.access_token}` }
    }).catch(() => ({ ok: false, data: null }));

    const user = userRes.data;
    if (!userRes.ok || !user || typeof user.id !== 'string') {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, returnTo, 'discord');
    }

    if (!getAllowedAdmins().has(user.id)) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, returnTo, 'not_admin');
    }

    if (user.mfa_enabled !== true) {
      res.setHeader('Set-Cookie', clearStateCookie);
      return redirectErr(res, returnTo, 'no_2fa');
    }

    const sessionToken = makeSessionToken(user.id, user.username);
    setAuthCookies(req, res, sessionToken);
    // Дополнительно чистим np_oauth_state вместе с новыми куками
    const curCookies = res.getHeader('Set-Cookie');
    res.setHeader('Set-Cookie', [...(Array.isArray(curCookies) ? curCookies : [curCookies]), clearStateCookie]);

    try {
      const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      await redis(['LPUSH', AUDIT_KEY, JSON.stringify({ at: Date.now(), act: 'login', uid: user.id, usr: user.username, ip })]);
      await redis(['LTRIM', AUDIT_KEY, '0', '99']);
    } catch {}

    res.writeHead(302, { Location: returnTo });
    return res.end();
  }

  // 3) Проверка текущей сессии (только если есть кука np_ui)
  if (action === 'me') {
    if (req.method !== 'GET') return res.status(405).end();
    const cookies = parseCookies(req);
    const session = await checkToken(cookies.np_sess);
    if (!session) {
      if (cookies.np_ui || cookies.np_sess) clearAuthCookies(req, res);
      return res.status(200).json({ authenticated: false });
    }
    return res.status(200).json({ authenticated: true, uid: session.uid, username: session.usr });
  }

  // 4) Выход с отзывом токена в Redis
  if (action === 'logout') {
    if (req.method !== 'POST') return res.status(405).end();
    if (!checkCsrf(req)) return res.status(403).json({ error: 'Forbidden' });
    const cookies = parseCookies(req);
    try { await revokeToken(cookies.np_sess); } catch {}
    clearAuthCookies(req, res);
    return res.status(200).json({ ok: true });
  }

  return res.status(404).end();
};