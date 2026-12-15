const {
  redis, checkToken, parseCookies, checkCsrf,
  BOARDS, NICK, UPDATED, KEY, HASH_KEY, AUDIT_KEY
} = require('./_lib');

let cache = null, cacheUntil = 0;

function parseHash(arr) {
  const map = Object.create(null);
  if (!Array.isArray(arr)) return map;
  for (let i = 0; i < arr.length; i += 2) map[arr[i]] = arr[i + 1];
  return map;
}

function cleanHash(map) {
  const out = {};
  for (const b of BOARDS) {
    if (typeof map[b] === 'string') {
      try {
        const arr = JSON.parse(map[b]);
        if (Array.isArray(arr)) out[b] = arr.filter(n => typeof n === 'string' && NICK.test(n)).slice(0, 10);
      } catch {}
    }
    const u = map['updated:' + b];
    if (typeof u === 'string' && UPDATED.test(u)) {
      (out.updated = out.updated || {})[b] = u;
    }
  }
  if (map._ts) out._ts = Number(map._ts) || 0;
  return out;
}

function cleanLegacy(d) {
  const out = {};
  for (const b of BOARDS) {
    if (Array.isArray(d && d[b])) out[b] = d[b].filter(n => typeof n === 'string' && NICK.test(n)).slice(0, 10);
    const u = d && d.updated && d.updated[b];
    if (typeof u === 'string' && UPDATED.test(u)) (out.updated = out.updated || {})[b] = u;
  }
  return out;
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=60');
    if (!cache || Date.now() >= cacheUntil) {
      try {
        const hRaw = await redis(['HGETALL', HASH_KEY]);
        if (Array.isArray(hRaw) && hRaw.length > 0) {
          cache = cleanHash(parseHash(hRaw));
        } else {
          const raw = await redis(['GET', KEY]);
          cache = cleanLegacy(raw ? JSON.parse(raw) : {});
        }
      } catch {
        cache = cache || {};
      }
      cacheUntil = Date.now() + 5000;
    }
    return res.status(200).json(cache);
  }

  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') {
    if (!checkCsrf(req)) return res.status(403).json({ error: 'Forbidden' });
    const cookies = parseCookies(req);
    const session = await checkToken(cookies.np_sess);
    if (!session) return res.status(401).json({ error: 'unauthorized' });

    let body;
    try { body = req.body; } catch {}
    const { board, players, updated } = body || {};
    if (!BOARDS.includes(board)) return res.status(400).json({ error: 'Неверный раздел' });

    const hasPlayers = players !== undefined, hasUpdated = updated !== undefined;
    if (!hasPlayers && !hasUpdated) return res.status(400).json({ error: 'Нечего сохранять' });

    if (hasPlayers) {
      if (!Array.isArray(players) || players.length < 1 || players.length > 10
          || !players.every(n => typeof n === 'string' && NICK.test(n))) {
        return res.status(400).json({ error: 'От 1 до 10 игроков; ник: 3–16 символов (латиница, цифры, _)' });
      }
      if (new Set(players.map(n => n.toLowerCase())).size !== players.length) {
        return res.status(400).json({ error: 'Ники не должны повторяться' });
      }
    }
    if (hasUpdated && (typeof updated !== 'string' || !UPDATED.test(updated))) {
      return res.status(400).json({ error: 'Текст: до 40 символов' });
    }

    try {
      const fields = ['_ts', String(Date.now())];
      if (hasPlayers) fields.push(board, JSON.stringify(players));
      if (hasUpdated) fields.push('updated:' + board, updated);
      await redis(['HSET', HASH_KEY, ...fields]);
      await redis(['LPUSH', AUDIT_KEY, JSON.stringify({ at: Date.now(), act: 'edit', uid: session.uid, board, hasPlayers, hasUpdated })]);
      await redis(['LTRIM', AUDIT_KEY, '0', '99']);
      cacheUntil = 0;
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(500).json({ error: 'Хранилище недоступно' });
    }
  }

  return res.status(405).end();
};
