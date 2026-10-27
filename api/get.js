export default async function handler(req, res) {
  // Разрешаем CORS, чтобы не было CORS error в браузере
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // Берем адрес вашей базы из переменных окружения Vercel
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  try {
    // Делаем HTTP-запрос вместо прямого подключения по redis://
    const response = await fetch(`${url}/get/my_site_data`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    const result = await response.json();
    // Upstash возвращает данные в поле result
    return res.status(200).json({ data: result.result });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка получения данных из БД' });
  }
}
