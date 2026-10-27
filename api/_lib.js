const crypto = require('crypto');

// Константы для валидации, которые были у вас в проекте
const BOARDS = ['home', 'lt3', 'overall'];
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const UPDATED = /^.{1,40}$/;
const KEY = 'np_data'; // Основной ключ вашей базы

// Проверка токена админа (из ваших Environment Variables)
function checkToken(token) {
  if (!token || !process.env.ADMIN_PASSWORD) return false;
  const expected = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex');
  return token === expected;
}

// Переписанная функция работы с базой через HTTP REST API
async function redis(args) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  
  if (!url || !token) {
    throw new Error('Переменные окружения KV не настроены в Vercel');
  }

  const command = args[0].toUpperCase(); // GET или SET
  const key = args[1];

  if (command === 'GET') {
    const response = await fetch(`${url}/get/${key}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return data.result; // Возвращает строку или null
  }

  if (command === 'SET') {
    const value = args[2];
    const response = await fetch(`${url}/set/${key}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(value) // Upstash REST API ожидает JSON строку/значение
    });
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return data.result; // OK
  }
}

module.exports = { redis, checkToken, BOARDS, NICK, UPDATED, KEY };
