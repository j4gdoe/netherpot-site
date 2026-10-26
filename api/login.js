const crypto = require('crypto');
const { redis, makeToken } = require('./_lib');
const h = s => crypto.createHash('sha256').update(String(s)).digest();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return res.status(500).json({ error: 'ADMIN_PASSWORD не задан в настройках Vercel' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const k = 'netherpot:fail:' + ip;
  try {
    const n = Number((await redis(['GET', k])) || 0);
    if (n >= 8) return res.status(429).json({ error: 'Слишком много попыток. Подожди 10 минут.' });
  } catch (e) {}

  const ok = crypto.timingSafeEqual(h((req.body || {}).password || ''), h(pw));
  if (!ok) {
    try { await redis(['INCR', k]); await redis(['EXPIRE', k, '600']); } catch (e) {}
    return res.status(401).json({ error: 'Неверный пароль' });
  }
  try { await redis(['DEL', k]); } catch (e) {}
  res.status(200).json({ token: makeToken() });
};
