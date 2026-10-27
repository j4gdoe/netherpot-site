import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'POST') {
    const { newData, password } = req.body;

    // Защита: проверяем пароль из переменных окружения Vercel
    if (password !== process.env.ADMIN_PASSWORD) {
      return res.status(401).json({ error: 'Неверный пароль' });
    }

    try {
      await kv.set('my_site_data', newData);
      return res.status(200).json({ success: true });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  return res.status(405).end();
}
