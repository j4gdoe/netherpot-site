(() => {
  const KEY = 'np_admin_token', $ = (s, r = document) => r.querySelector(s);
  const tok = () => sessionStorage.getItem(KEY) || '';
  // Определяем раздел по адресу страницы. Без привязки к .html —
  // в vercel.json включён cleanUrls, так что в адресе расширения нет
  // (overall.html открывается как /overall).
  const board = () => {
    if (/overall/.test(location.pathname)) return 'overall';
    if (/lt3/.test(location.pathname)) return 'lt3';
    return 'home';
  };

  const st = document.createElement('style');
  st.textContent = `
#npBtn{all:unset;position:fixed;left:12px;bottom:12px;z-index:99999;font:600 .62rem/1 var(--mono,ui-monospace,Menlo,Consolas,monospace);letter-spacing:.09em;text-transform:uppercase;color:#748198;text-decoration:underline;text-underline-offset:3px;cursor:pointer;opacity:.85;transition:color .2s,opacity .2s}
#npBtn:hover{color:#fff;opacity:1}
.np-edit{order:9;flex:none;margin-left:auto;width:24px;height:24px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.55);color:#fff;font-size:13px;line-height:1;cursor:pointer}
.np-edit:hover{background:rgba(255,255,255,.25)}
.np-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px}
.np-box{width:100%;max-width:340px;background:#101014;color:#fafafa;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:18px;font-family:system-ui,sans-serif}
.np-box h3{margin:0 0 12px;font-size:15px}
.np-box input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:#06060a;color:#fff;font:500 15px ui-monospace,Menlo,Consolas,monospace}
.np-err{min-height:18px;margin:8px 0 0;color:#ff8a8a;font-size:12px}
.np-row{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}
.np-row button{padding:8px 14px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#fff;cursor:pointer;font-size:13px}
.np-row button[type=submit]{background:#fff;color:#000;border-color:#fff}`;
  document.head.appendChild(st);

  // Диалог: onSubmit(value) -> строка с ошибкой (остаёмся в окне) или falsy (закрыть)
  function dialog({ title, type = 'text', value = '', max, onSubmit }) {
    const ov = document.createElement('div');
    ov.className = 'np-ov';
    ov.innerHTML = '<form class="np-box"><h3></h3><input autocomplete="off" spellcheck="false"><div class="np-err"></div><div class="np-row"><button type="button">Отмена</button><button type="submit">OK</button></div></form>';
    $('h3', ov).textContent = title;
    const inp = $('input', ov), err = $('.np-err', ov), form = $('form', ov);
    inp.type = type; inp.value = value; if (max) inp.maxLength = max;
    const close = () => ov.remove();
    $('button[type=button]', ov).onclick = close;
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') close(); e.stopPropagation(); });
    form.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      const msg = await onSubmit(inp.value.trim());
      if (msg) err.textContent = msg; else close();
    };
    document.body.appendChild(ov);
    inp.focus(); inp.select();
  }

  const btn = document.createElement('button');
  btn.id = 'npBtn'; btn.type = 'button';
  document.body.appendChild(btn);

  function decorate() {
    document.querySelectorAll('.np-edit').forEach(b => { if (!tok()) b.remove(); });
    if (!tok()) return;
    document.querySelectorAll('#lb li[data-nick]').forEach(li => {
      if ($('.np-edit', li)) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'np-edit'; b.title = 'Изменить ник'; b.textContent = '✎';
      b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); edit(li); });
      b.addEventListener('keydown', e => e.stopPropagation());
      li.appendChild(b);
    });
    const upd = $('#updText');
    if (upd && !$('.np-edit', upd)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'np-edit'; b.title = 'Изменить дату'; b.textContent = '✎';
      b.style.marginLeft = '6px'; b.style.verticalAlign = 'middle';
      b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); editUpdated(); });
      b.addEventListener('keydown', e => e.stopPropagation());
      upd.appendChild(b);
    }
  }

  // Страница читает список игроков из localStorage (см. np_cache в самом
  // HTML) и обновляет его в фоне с таймаутом, чтобы не виснуть при
  // недоступной базе. После сохранения правим тот же кэш на лету — иначе
  // сам админ увидит свежие данные только через одну лишнюю перезагрузку.
  function patchCache(mut) {
    let cache;
    try { cache = JSON.parse(localStorage.getItem('np_cache') || '{}') || {}; } catch (e) { cache = {}; }
    mut(cache);
    try { localStorage.setItem('np_cache', JSON.stringify(cache)); } catch (e) {}
  }

  function edit(li) {
    const rows = [...document.querySelectorAll('#lb li[data-nick]')];
    const idx = rows.indexOf(li), b = board();
    dialog({
      title: `Новый ник для места #${idx + 1}`, value: li.dataset.nick, max: 16,
      onSubmit: async nick => {
        if (!/^[A-Za-z0-9_]{3,16}$/.test(nick)) return 'Ник: 3–16 символов, латиница, цифры или _';
        const players = rows.map(r => r.dataset.nick);
        players[idx] = nick;
        try {
          const r = await fetch('/api/players', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() },
            body: JSON.stringify({ board: b, players })
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 401) { sessionStorage.removeItem(KEY); sync(); return 'Сессия истекла, войди заново'; }
          if (!r.ok) return j.error || 'Не удалось сохранить';
        } catch (e) { return 'Нет связи с сервером'; }
        patchCache(cache => { cache[b] = players; });
        location.reload();
      }
    });
  }

  function editUpdated() {
    const val = $('#updVal');
    dialog({
      title: 'Текст "Обновлено"', value: val ? val.textContent : '', max: 40,
      onSubmit: async text => {
        if (!text) return 'Введите текст';
        try {
          const r = await fetch('/api/players', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() },
            body: JSON.stringify({ board: board(), updated: text })
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 401) { sessionStorage.removeItem(KEY); sync(); return 'Сессия истекла, войди заново'; }
          if (!r.ok) return j.error || 'Не удалось сохранить';
        } catch (e) { return 'Нет связи с сервером'; }
        patchCache(cache => { cache.updated = cache.updated || {}; cache.updated[board()] = text; });
        location.reload();
      }
    });
  }

  function login() {
    dialog({
      title: 'Вход в админку', type: 'password',
      onSubmit: async pw => {
        try {
          const r = await fetch('/api/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: pw })
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) return j.error || 'Ошибка входа';
          sessionStorage.setItem(KEY, j.token);
          sync();
        } catch (e) { return 'Нет связи с сервером'; }
      }
    });
  }

  function sync() { btn.textContent = tok() ? 'EXIT' : 'ADMIN'; decorate(); }
  btn.onclick = () => { if (tok()) { sessionStorage.removeItem(KEY); sync(); } else login(); };

  // Если на странице есть подпись "MADE BY VIVIENN" — кнопка становится
  // её частью (вставляется внутрь того же блока сразу после текста), чтобы
  // браузер сам выровнял их по одной строке и одной базовой линии, без
  // ручного подбора координат.
  function placeNear() {
    const credit = $('.home-credit');
    if (!credit || btn.parentElement === credit) return;
    credit.appendChild(btn);
    btn.style.position = 'static';
    btn.style.display = 'inline';
    btn.style.marginLeft = '18px';
  }
  placeNear();

  const lb = $('#lb');
  if (lb) new MutationObserver(decorate).observe(lb, { childList: true });
  sync();
})();
