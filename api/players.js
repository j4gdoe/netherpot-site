const { redis, checkToken, BOARDS, NICK, UPDATED, KEY } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    let data = null;
    try { const raw = await redis(['GET', KEY]); data = raw ? JSON.parse(raw) : null; } catch (e) {}
    if (req.query && req.query.js) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      return res.status(200).send('window.__NP=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';');
    }
    return res.status(200).json(data || {});
  }

  if (req.method === 'POST') {
    const t = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!checkToken(t)) return res.status(401).json({ error: 'unauthorized' });
    const { board, players, updated } = req.body || {};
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
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(500).json({ error: 'Хранилище не подключено или недоступно' });
    }
  }
  res.status(405).end();
};
