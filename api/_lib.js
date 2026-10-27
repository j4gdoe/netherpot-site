const crypto = require('crypto');
const https = require('https');

const BOARDS = ['home', 'lt3', 'overall'];
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const UPDATED = /^.{1,40}$/;
const KEY = 'np_data'; 

function checkToken(token) {
  if (!token || !process.env.ADMIN_PASSWORD) return false;
  const expected = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex');
  return token === expected;
}

function upstashRequest(url, token, method, path, bodyData = null) {
  return new Promise((resolve, reject) => {
    const fullUrl = url.replace(/^https?:\/\//, '');
    const options = {
      hostname: fullUrl,
      port: 443,
      path: path,
      method: method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error('Не удалось распарсить ответ от БД'));
        }
      });
    });

    req.on('error', (err) => { reject(err); });

    if (bodyData !== null) {
      req.write(JSON.stringify({ value: bodyData }));
    }
    req.end();
  });
}

async function redis(args) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    throw new Error('Переменные окружения KV не настроены в панели Vercel');
  }

  // Правильно достаем команду и ключ из переданного массива аргументов
  const command = String(args[0]).toUpperCase();
  const key = args[1];

  if (command === 'GET') {
    const data = await upstashRequest(url, token, 'GET', `/get/${key}`);
    if (data.error) throw new Error(data.error);
    return data.result; 
  }

  if (command === 'SET') {
    const value = args[2];
    // Для сохранения строк/объектов в Upstash REST API отправляем POST запрос
    const data = await upstashRequest(url, token, 'POST', `/set/${key}`, value);
    if (data.error) throw new Error(data.error);
    return data.result; 
  }

  throw new Error(`Неподдерживаемая команда Redis: ${command}`);
}

module.exports = { redis, checkToken, BOARDS, NICK, UPDATED, KEY };
