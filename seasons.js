const { redis, checkToken, parseCookies, checkCsrf, BOARDS, NICK, KEY, HASH_KEY, AUDIT_KEY } = require('./_lib');

const SEASONS_KEY = 'netherpot:seasons';
// То, что сайт показывает, пока топ ни разу не меняли через админку
const DEFAULTS = { overall: ['vetakua', 'LEONID_CHOPPER', 'skwilqq', '192Tenzo', 'kolufan', 'HoliganUgur', 'Mailru_group', 'JENYA_KOTENKO', 'CanadianWarriors', '2w7lowwy'], lt3: ['whyletmodia', 'iamprettycatgirl', 'Md_Biswas', 'ceilingxgod', 'iJelis', '9I_CMEPTb', 'Jorik', '1tzParadise', 'apeiraphobia', 'sodiumsulp'], updated: '23.10.2026' };

const parse = s => { try { return JSON.parse(s); } catch { return null; } };

async function currentTop() {
  const h = await redis(['HGETALL', HASH_KEY]);
  let data = {}, updated = {};
  if (Array.isArray(h) && h.length) {
    for (let i = 0; i < h.length; i += 2) {
      if (BOARDS.includes(h[i])) data[h[i]] = parse(h[i + 1]);
      else if (h[i].startsWith('updated:')) updated[h[i].slice(8)] = h[i + 1];
    }
  } else {
    data = parse(await redis(['GET', KEY])) || {};
    updated = data.updated || {};
  }
  const out = { updated: {} };
  for (const b of BOARDS) {
    out[b] = Array.isArray(data[b]) && data[b].length ? data[b] : DEFAULTS[b];
    out.updated[b] = updated[b] || DEFAULTS.updated;
  }
  return out;
}

// Битые данные дают ошибку, а не пустой список, чтобы не затереть историю
async function pastSeasons() {
  const raw = await redis(['GET', SEASONS_KEY]);
  return raw ? JSON.parse(raw) : [];
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ past: await pastSeasons(), current: await currentTop() });
    if (req.method !== 'POST') return res.status(405).end();
    if (!checkCsrf(req)) return res.status(403).json({ error: 'Forbidden' });
    const session = await checkToken(parseCookies(req).np_sess);
    if (!session) return res.status(401).json({ error: 'unauthorized' });

    const { action, season, board, players } = req.body || {};
    const past = await pastSeasons();
    if (action === 'close') {
      if (season !== past.length + 1) return res.status(409).json({ error: 'Сезон уже завершён, обнови страницу' });
      const { overall, lt3 } = await currentTop();
      past.push({ date: new Date().toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' }), overall, lt3 });
    } else if (action === 'edit' && past[season - 1] && BOARDS.includes(board)) {
      if (!Array.isArray(players) || players.length < 1 || players.length > 10
          || !players.every(n => typeof n === 'string' && NICK.test(n))
          || new Set(players.map(n => n.toLowerCase())).size !== players.length) {
        return res.status(400).json({ error: 'Ники: 3–16 символов (латиница, цифры, _), без повторов' });
      }
      past[season - 1][board] = players;
    } else {
      return res.status(400).json({ error: 'Неверный запрос' });
    }
    await redis(['SET', SEASONS_KEY, JSON.stringify(past)]);
    await redis(['LPUSH', AUDIT_KEY, JSON.stringify({ at: Date.now(), act: 'season-' + action, uid: session.uid, season })]);
    await redis(['LTRIM', AUDIT_KEY, '0', '99']);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Хранилище недоступно' });
  }
};
