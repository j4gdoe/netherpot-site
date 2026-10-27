import { redis } from './_lib.js'; // Подключаем общую либу с таймаутом

export default async function handler(req, res) {
  // Разрешаем CORS, чтобы не было ошибок в браузере
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    // Вызываем безопасную функцию. Вместо ручного fetch передаем команду Redis.
    // 'get' — команда, 'my_site_data' — твой ключ в базе (из строки 14 твоего скрина)
    const result = await redis(['get', 'my_site_data']);
    
    // Возвращаем данные фронтенду
    return res.status(200).json({ data: result });
  } catch (error) {
    // Если база лежит или заблокирована, сервер не зависнет, а сразу отдаст ошибку 500
    return res.status(500).json({ error: 'Ошибка получения данных из БД', details: error.message });
  }
}
