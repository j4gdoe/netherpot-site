const crypto = require('crypto');
const { redis, makeToken, signingKey } = require('./_lib');
const h = s => crypto.createHash('sha256').update(String(s)).digest();

const LIMIT = 8, WINDOW_SEC = 600;
// INCR и EXPIRE одной атомарной операцией: параллельные запросы не проскочат
const HIT = "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n";

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || !signingKey()) return res.status(500).json({ error: 'Задай ADMIN_PASSWORD и ADMIN_SECRET (от 32 символов)' });

  let password;
  try { password = req.body && req.body.password; } catch (e) {}
  if (typeof password !== 'string' || !password || password.length > 200) {
    return res.status(400).json({ error: 'Введите пароль' });
  }

  // На Vercel заголовок перезаписывается платформой. Если переедешь на другой хостинг, перепроверь.
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const k = 'netherpot:fail:' + ip;
  try {
    const n = Number(await redis(['EVAL', HIT, '1', k, String(WINDOW_SEC)]));
    if (!(n <= LIMIT)) return res.status(429).json({ error: 'Слишком дохуя попыток. Подожди 10 минут.' });
  } catch (e) {
    return res.status(503).json({ error: 'Вход временно недоступен' });
  }

  if (!crypto.timingSafeEqual(h(password), h(pw))) return res.status(401).json({ error: 'Неверный пароль' });
  try { await redis(['DEL', k]); } catch (e) {}
  res.status(200).json({ token: makeToken() });
};
