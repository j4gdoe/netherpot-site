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
.np-edit{order:9;flex:none;margin-left:auto;width:26px;height:24px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.55);color:#fff;font-size:13px;line-height:1;cursor:pointer}
.np-edit:hover{background:rgba(255,255,255,.25)}

/* === iOS Liquid Glass Dialog === */
.np-ov{
  position:fixed;inset:0;z-index:100000;
  display:flex;align-items:center;justify-content:center;padding:20px;
  background:radial-gradient(circle at 50% 42%,rgba(16,22,36,.38),rgba(4,6,12,.72));
  backdrop-filter:blur(14px) saturate(140%);
  -webkit-backdrop-filter:blur(14px) saturate(140%);
  opacity:0;
  transition:opacity .24s cubic-bezier(.22,1,.36,1);
}
.np-ov.np-open{opacity:1}
.np-ov.np-closing{opacity:0;pointer-events:none}

.np-box{
  position:relative;
  width:100%;max-width:348px;
  padding:24px 20px 20px;
  border-radius:30px;
  box-sizing:border-box;
  overflow:hidden;
  color:#fff;
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",system-ui,sans-serif;
  background:linear-gradient(155deg,rgba(255,255,255,.17) 0%,rgba(255,255,255,.06) 46%,rgba(255,255,255,.11) 100%);
  backdrop-filter:blur(44px) saturate(210%) contrast(108%) brightness(1.06);
  -webkit-backdrop-filter:blur(44px) saturate(210%) contrast(108%) brightness(1.06);
  box-shadow:
    0 30px 72px rgba(0,0,0,.62),
    0 8px 22px rgba(0,0,0,.34),
    inset 0 1px .5px rgba(255,255,255,.45),
    inset 0 -1px 1px rgba(255,255,255,.10);
  transform:scale(.92) translateY(10px);
  opacity:0;
  transition:transform .34s cubic-bezier(.22,1.25,.36,1),opacity .24s ease;
}
.np-ov.np-open .np-box{transform:scale(1) translateY(0);opacity:1}
.np-ov.np-closing .np-box{transform:scale(.94) translateY(6px);opacity:0;transition:transform .18s ease,opacity .18s ease}

/* Преломляющая стеклянная кромка по периметру */
.np-box::before{
  content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;
  background:linear-gradient(142deg,rgba(255,255,255,.58) 0%,rgba(255,255,255,.10) 38%,rgba(255,255,255,.04) 64%,rgba(255,255,255,.32) 100%);
  -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;
  mask-composite:exclude;
  pointer-events:none;
}
/* Верхний жидкий блик стекла */
.np-box::after{
  content:"";position:absolute;left:12%;right:12%;top:0;height:44%;
  border-radius:50%;
  background:radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.20) 0%,rgba(255,255,255,0) 72%);
  pointer-events:none;
}

.np-box.np-shake{animation:npShake .36s cubic-bezier(.36,.07,.19,.97) both}
@keyframes npShake{
  0%,100%{transform:translateX(0)}
  20%{transform:translateX(-7px)}
  40%{transform:translateX(6px)}
  60%{transform:translateX(-4px)}
  80%{transform:translateX(3px)}
}

.np-box h3{
  position:relative;z-index:1;
  margin:0 0 16px;
  font-size:17px;font-weight:600;line-height:1.28;letter-spacing:-.02em;
  text-align:center;color:rgba(255,255,255,.96);
  text-shadow:0 1px 10px rgba(0,0,0,.25);
}

.np-field{position:relative;z-index:1}
.np-box input{
  width:100%;box-sizing:border-box;
  height:44px;padding:0 15px;
  border-radius:15px;
  border:1px solid rgba(255,255,255,.15);
  background:rgba(8,10,16,.28);
  box-shadow:inset 0 1.5px 4px rgba(0,0,0,.35),inset 0 -1px 0 rgba(255,255,255,.07);
  color:#fff;caret-color:#fff;
  font:500 15px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;
  letter-spacing:.01em;
  outline:none !important;
  -webkit-appearance:none;appearance:none;
  -webkit-tap-highlight-color:transparent;
  transition:none;
}
.np-box input::placeholder{color:rgba(255,255,255,.36)}
.np-box input:focus,
.np-box input:focus-visible,
.np-box input:active,
.np-box input:hover{
  outline:none !important;
  border-color:rgba(255,255,255,.15);
  background:rgba(8,10,16,.28);
  box-shadow:inset 0 1.5px 4px rgba(0,0,0,.35),inset 0 -1px 0 rgba(255,255,255,.07);
}
.np-box input::selection{background:rgba(255,255,255,.16);color:#fff}

.np-err{
  position:relative;z-index:1;
  min-height:18px;margin:9px 2px 0;
  color:#ff8b85;font-size:12.5px;font-weight:500;line-height:1.35;text-align:center;
}

.np-row{
  position:relative;z-index:1;
  display:flex;gap:10px;margin-top:14px;
}
.np-row button{
  flex:1;height:43px;padding:0 16px;
  border-radius:999px;
  font:600 15px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;
  letter-spacing:-.01em;
  cursor:pointer;
  outline:none;
  -webkit-tap-highlight-color:transparent;
  transition:transform .16s cubic-bezier(.22,1,.36,1),filter .16s ease,background .18s ease,opacity .18s ease;
}
.np-row button:active{transform:scale(.96)}
.np-row button:disabled{opacity:.65;cursor:default;transform:none}

.np-row button[type=button]{
  border:1px solid rgba(255,255,255,.18);
  background:linear-gradient(180deg,rgba(255,255,255,.15) 0%,rgba(255,255,255,.07) 100%);
  color:rgba(255,255,255,.92);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 4px 14px rgba(0,0,0,.20);
}
.np-row button[type=button]:hover{
  background:linear-gradient(180deg,rgba(255,255,255,.21) 0%,rgba(255,255,255,.11) 100%);
}

.np-row button[type=submit]{
  border:1px solid rgba(135,200,255,.48);
  background:linear-gradient(180deg,rgba(36,148,255,.94) 0%,rgba(0,122,255,.94) 100%);
  color:#fff;
  box-shadow:
    inset 0 1px .5px rgba(255,255,255,.48),
    inset 0 -1px 1px rgba(0,65,165,.35),
    0 8px 22px rgba(0,122,255,.38);
}
.np-row button[type=submit]:hover{filter:brightness(1.07)}`;
  document.head.appendChild(st);

  // Диалог: onSubmit(value) -> строка с ошибкой (остаёмся в окне) или falsy (закрыть)
  function dialog({ title, type = 'text', value = '', max, onSubmit }) {
    const ov = document.createElement('div');
    ov.className = 'np-ov';
    ov.innerHTML = '<form class="np-box"><h3></h3><div class="np-field"><input autocomplete="off" spellcheck="false"></div><div class="np-err"></div><div class="np-row"><button type="button">Отмена</button><button type="submit">OK</button></div></form>';
    $('h3', ov).textContent = title;
    const box = $('.np-box', ov), inp = $('input', ov), err = $('.np-err', ov), form = $('form', ov);
    const cancelBtn = $('button[type=button]', ov), okBtn = $('button[type=submit]', ov);
    inp.type = type; inp.value = value; if (max) inp.maxLength = max;
    inp.placeholder = type === 'password' ? 'Введите пароль' : '';

    let closed = false, busy = false;
    const close = () => {
      if (closed) return;
      closed = true;
      ov.classList.remove('np-open');
      ov.classList.add('np-closing');
      setTimeout(() => ov.remove(), 190);
    };

    cancelBtn.onclick = close;
    ov.addEventListener('mousedown', e => { if (e.target === ov && !busy) close(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape' && !busy) close(); e.stopPropagation(); });

    form.onsubmit = async e => {
      e.preventDefault();
      if (busy || closed) return;
      busy = true;
      okBtn.disabled = true;
      cancelBtn.disabled = true;
      err.textContent = '';
      box.classList.remove('np-shake');
      try {
        const msg = await onSubmit(inp.value.trim());
        if (msg) {
          err.textContent = msg;
          void box.offsetWidth;
          box.classList.add('np-shake');
          inp.focus();
        } else {
          close();
        }
      } finally {
        busy = false;
        if (!closed) {
          okBtn.disabled = false;
          cancelBtn.disabled = false;
        }
      }
    };

    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('np-open'));
    inp.focus();
    if (value) inp.select();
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
      title: 'Admin Login', type: 'password',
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