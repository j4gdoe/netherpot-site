const crypto = require('crypto');

// Оригинальные константы из вашего проекта
const BOARDS = ['home', 'lt3', 'overall'];
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const UPDATED = /^.{1,40}$/;
const KEY = 'np_data'; // Ключ, в котором хранятся все данные вашего сайта

// Функция проверки токена/пароля админа
function checkToken(token) {
  if (!token || !process.env.ADMIN_PASSWORD) return false;
  const expected = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex');
  return token === expected;
}

// Новая HTTP REST-версия функции для обхода блокировок Upstash в России
async function redis(args) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    throw new Error('Переменные окружения KV не настроены в панели Vercel');
  }

  // Правильно разбираем массив аргументов ['GET', KEY] или ['SET', KEY, VALUE]
  const command = args[0].toUpperCase();
  const key = args[1];

  if (command === 'GET') {
    const response = await fetch(`${url}/get/${key}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return data.result; // Возвращает строку данных или null
  }

  if (command === 'SET') {
    const value = args[2];
    const response = await fetch(`${url}/set/${key}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(value)
    });
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return data.result; // Возвращает "OK" при успешной записи
  }

  throw new Error(`Неподдерживаемая команда Redis: ${command}`);
}

module.exports = { redis, checkToken, BOARDS, NICK, UPDATED, KEY };
