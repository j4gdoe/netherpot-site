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
#npBtn{position:fixed;left:3.8%;bottom:4.2%;z-index:99999;display:flex;align-items:center;gap:.45em;padding:0;border:0;border-radius:0;background:transparent;font:600 .62rem/1 var(--mono,ui-monospace,Menlo,Consolas,monospace);letter-spacing:.09em;color:#748198;text-transform:uppercase;cursor:default;opacity:1}
#npBtn .np-admin-label{padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#npBtn .np-admin-label:hover{color:#dbe7fa}
#npBtn:focus-visible .np-admin-label{outline:1px solid currentColor;outline-offset:3px}
@media(max-width:600px){#npBtn{left:5%;bottom:4%;font-size:.52rem}}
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

  function sync() {
    btn.innerHTML = '<span>MADE BY VIVIENN</span><span class="np-admin-label" role="button" tabindex="0">' + (tok() ? 'ВЫЙТИ' : 'АДМИН') + '</span>';
    decorate();
  }
  const activateAdmin = e => {
    const label = e.target.closest('.np-admin-label');
    if (!label) return;
    e.preventDefault();
    e.stopPropagation();
    if (tok()) { sessionStorage.removeItem(KEY); sync(); } else login();
  };
  btn.addEventListener('click', activateAdmin);
  btn.addEventListener('keydown', e => {
    if (e.target.closest('.np-admin-label') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      activateAdmin(e);
    }
  });

  const lb = $('#lb');
  if (lb) new MutationObserver(decorate).observe(lb, { childList: true });
  sync();
})();
