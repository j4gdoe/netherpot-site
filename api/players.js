const { redis, checkToken, BOARDS, NICK, UPDATED, KEY } = require('./_lib');

let cache = null, cacheUntil = 0;

// Отдаём только то, что проходит те же проверки, что и при записи
function clean(d) {
  const out = {};
  for (const b of BOARDS) {
    if (Array.isArray(d && d[b])) out[b] = d[b].filter(n => typeof n === 'string' && NICK.test(n)).slice(0, 30);
    const u = d && d.updated && d.updated[b];
    if (typeof u === 'string' && UPDATED.test(u)) (out.updated = out.updated || {})[b] = u;
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    // 5 секунд кэша в памяти, чтобы поток запросов не съел квоту Redis
    if (!cache || Date.now() >= cacheUntil) {
      try { const raw = await redis(['GET', KEY]); cache = clean(raw ? JSON.parse(raw) : {}); }
      catch (e) { cache = cache || {}; }
      cacheUntil = Date.now() + 5000;
    }
    return res.status(200).json(cache);
  }

  if (req.method === 'POST') {
    const t = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!checkToken(t)) return res.status(401).json({ error: 'unauthorized' });
    let body;
    try { body = req.body; } catch (e) {}
    const { board, players, updated } = body || {};
    if (!BOARDS.includes(board)) return res.status(400).json({ error: 'Неверный раздел' });

    const hasPlayers = players !== undefined, hasUpdated = updated !== undefined;
    if (!hasPlayers && !hasUpdated) return res.status(400).json({ error: 'Нечего сохранять' });
    if (hasPlayers && (!Array.isArray(players) || players.length < 1 || players.length > 30
        || !players.every(n => typeof n === 'string' && NICK.test(n)))) {
      return res.status(400).json({ error: 'Ник: 3–16 символов, латиница, цифры или _' });
    }
    if (hasUpdated && (typeof updated !== 'string' || !UPDATED.test(updated))) {
      return res.status(400).json({ error: 'Текст: до 40 символов' });
    }

    try {
      const raw = await redis(['GET', KEY]);
      const cur = raw ? JSON.parse(raw) : {};
      if (hasPlayers) cur[board] = players;
      if (hasUpdated) { cur.updated = cur.updated || {}; cur.updated[board] = updated; }
      await redis(['SET', KEY, JSON.stringify(cur)]);
      cacheUntil = 0;
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(500).json({ error: 'Хранилище не подключено или недоступно' });
    }
  }
  res.status(405).end();
};