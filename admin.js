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

.np-ov{position:fixed;inset:0;z-index:100000;background:rgba(5,8,16,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;animation:npFade .18s ease}
@keyframes npFade{from{opacity:0}to{opacity:1}}

.np-box{position:relative;width:100%;max-width:340px;padding:22px 20px;border-radius:26px;font-family:system-ui,-apple-system,sans-serif;color:#fff;isolation:isolate;overflow:hidden;
  background:
    linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.08) 100%);
  box-shadow:
    0 20px 60px rgba(0,0,0,.45),
    inset 0 1px 1px rgba(255,255,255,.55),
    inset 0 -1px 1px rgba(255,255,255,.08),
    inset 0 0 0 1px rgba(255,255,255,.12);
  backdrop-filter:blur(22px) saturate(180%);
  -webkit-backdrop-filter:blur(22px) saturate(180%);
  animation:npPop .22s cubic-bezier(.2,.9,.3,1.2)}
@keyframes npPop{from{opacity:0;transform:scale(.92) translateY(6px)}to{opacity:1;transform:scale(1) translateY(0)}}

.np-box::before{content:'';position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;
  background:linear-gradient(135deg,rgba(255,255,255,.9),rgba(140,190,255,.15) 30%,rgba(255,255,255,.05) 55%,rgba(120,170,255,.35) 100%);
  -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;mask-composite:exclude}
.np-box::after{content:'';position:absolute;top:-40%;left:-20%;width:140%;height:90%;pointer-events:none;
  background:radial-gradient(60% 60% at 30% 20%,rgba(255,255,255,.35),rgba(255,255,255,0) 60%),
             radial-gradient(50% 50% at 85% 10%,rgba(120,190,255,.3),rgba(120,190,255,0) 65%);
  filter:blur(2px);mix-blend-mode:screen}

.np-box h3{position:relative;z-index:1;margin:0 0 14px;font-size:16px;font-weight:600;letter-spacing:.01em;text-shadow:0 1px 2px rgba(0,0,0,.35)}

.np-field{position:relative;z-index:1;display:flex;align-items:center}
.np-box input{width:100%;box-sizing:border-box;padding:12px 44px 12px 14px;border-radius:14px;color:#fff;
  font:500 15px ui-monospace,Menlo,Consolas,monospace;outline:none;
  border:1px solid rgba(255,255,255,.22);
  background:linear-gradient(135deg,rgba(255,255,255,.1),rgba(255,255,255,.02));
  box-shadow:inset 0 1px 1px rgba(255,255,255,.25),inset 0 0 0 1px rgba(0,0,0,.1);
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  transition:border-color .2s,box-shadow .2s}
.np-box input::placeholder{color:rgba(255,255,255,.45)}
.np-box input:focus{border-color:rgba(130,185,255,.6);box-shadow:inset 0 1px 1px rgba(255,255,255,.3),0 0 0 3px rgba(110,170,255,.22)}

.np-eye{all:unset;position:absolute;right:6px;top:50%;transform:translateY(-50%);width:30px;height:30px;
  display:flex;align-items:center;justify-content:center;border-radius:50%;cursor:pointer;color:rgba(255,255,255,.75);
  transition:background .2s,color .2s}
.np-eye:hover{background:rgba(255,255,255,.12);color:#fff}
.np-eye svg{width:18px;height:18px;display:block}

.np-err{position:relative;z-index:1;min-height:16px;margin:9px 2px 0;color:#ffb0b0;font-size:12px;text-shadow:0 1px 2px rgba(0,0,0,.4)}
.np-row{position:relative;z-index:1;display:flex;gap:10px;justify-content:flex-end;margin-top:14px}

.np-row button{padding:9px 18px;border-radius:13px;cursor:pointer;font-size:13px;font-weight:600;letter-spacing:.01em;
  color:#fff;border:1px solid rgba(255,255,255,.22);
  background:linear-gradient(135deg,rgba(255,255,255,.12),rgba(255,255,255,.02));
  box-shadow:inset 0 1px 1px rgba(255,255,255,.3);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  transition:transform .15s,box-shadow .15s,background .15s}
.np-row button:hover{background:linear-gradient(135deg,rgba(255,255,255,.2),rgba(255,255,255,.05))}
.np-row button:active{transform:scale(.96)}

.np-row button[type=submit]{color:#fff;border-color:rgba(130,185,255,.55);
  background:linear-gradient(135deg,rgba(90,160,255,.85),rgba(40,110,230,.75) 55%,rgba(70,140,255,.8));
  box-shadow:inset 0 1px 1px rgba(255,255,255,.6),inset 0 -6px 14px rgba(20,70,180,.35),0 6px 18px rgba(30,100,220,.4)}
.np-row button[type=submit]:hover{background:linear-gradient(135deg,rgba(110,175,255,.9),rgba(50,120,235,.8) 55%,rgba(85,155,255,.85))}`;
  document.head.appendChild(st);

  const EYE_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a20.6 20.6 0 0 1 5.06-5.94M9.9 4.24A10.9 10.9 0 0 1 12 4c7 0 11 7 11 7a20.6 20.6 0 0 1-2.16 3.19m-6.2-1.07a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/></svg>';

  // Диалог: onSubmit(value) -> строка с ошибкой (остаёмся в окне) или falsy (закрыть)
  function dialog({ title, type = 'text', value = '', max, onSubmit }) {
    const ov = document.createElement('div');
    ov.className = 'np-ov';
    const isPw = type === 'password';
    ov.innerHTML = `<form class="np-box"><h3></h3><div class="np-field"><input autocomplete="off" spellcheck="false">${isPw ? `<button type="button" class="np-eye">${EYE_OPEN}</button>` : ''}</div><div class="np-err"></div><div class="np-row"><button type="button">Отмена</button><button type="submit">OK</button></div></form>`;
    $('h3', ov).textContent = title;
    const inp = $('input', ov), err = $('.np-err', ov), form = $('form', ov);
    inp.type = isPw ? 'password' : type; inp.value = value; if (max) inp.maxLength = max;
    if (isPw) {
      const eye = $('.np-eye', ov);
      let shown = false;
      eye.onclick = () => {
        shown = !shown;
        inp.type = shown ? 'text' : 'password';
        eye.innerHTML = shown ? EYE_OFF : EYE_OPEN;
        inp.focus();
      };
    }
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
