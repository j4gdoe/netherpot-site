(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const hasUiCookie = () => document.cookie.split(';').some(c => c.trim() === 'np_ui=1');
  const isHome = () => /^\/(?:index(?:\.html)?)?$/i.test(location.pathname);
  let authed = false;

  const board = () => {
    if (/overall/.test(location.pathname)) return 'overall';
    if (/lt3/.test(location.pathname)) return 'lt3';
    return 'home';
  };

  const st = document.createElement('style');
  st.textContent = `
#npBtn{
  position:fixed;top:14px;right:60px;z-index:10;
  height:34px;padding:0 15px;
  display:inline-flex;align-items:center;gap:7px;
  border-radius:999px;
  border:none;
  background:#e3e6ff;
  color:#151722;
  font:600 13px/1 "Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  letter-spacing:-.01em;
  text-transform:none;
  cursor:pointer;outline:none;
  box-shadow:0 4px 16px rgba(0,0,0,.35);
  -webkit-tap-highlight-color:transparent;
  transition:background .18s ease,transform .16s cubic-bezier(.22,1,.36,1),box-shadow .18s ease,opacity .24s ease,filter .24s ease;
}
#npBtn:hover{
  background:#ffffff;
  transform:translateY(-1px);
  box-shadow:0 8px 24px rgba(227,230,255,.20);
}
#npBtn:active{transform:scale(.96)}
#npBtn svg{flex-shrink:0}
#npBtn.np-authed{
  border:1px solid rgba(255,255,255,.18);
  background:rgba(255,255,255,.08);
  backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
  color:rgba(255,255,255,.92);
  box-shadow:0 4px 14px rgba(0,0,0,.35);
}
#npBtn.np-authed:hover{
  background:rgba(255,255,255,.14);
  border-color:rgba(255,255,255,.32);
  color:#fff;
  box-shadow:0 6px 20px rgba(0,0,0,.45);
}
html.np-leaving #npBtn{opacity:0!important;filter:blur(3px)}
@media(max-width:640px){
  #npBtn{top:11px;right:20px;height:30px;padding:0 12px;gap:6px;font-size:12px}
  #npBtn svg{width:14px;height:14px}
}

.np-edit{order:9;flex:none;margin-left:auto;width:26px;height:24px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.55);color:#fff;font-size:13px;line-height:1;cursor:pointer;pointer-events:auto}
.np-edit:hover{background:rgba(255,255,255,.25)}

/* Верхнее уведомление в стиле телефона + v0 */
.np-toast-ov{
  position:fixed;inset:0;z-index:100000;
  background:transparent;
}
.np-toast-ov.np-closing{pointer-events:none}
.np-toast{
  position:fixed;top:14px;left:50%;z-index:100001;
  width:min(410px,calc(100vw - 24px));
  padding:16px 16px 10px;
  box-sizing:border-box;
  border-radius:18px;
  background:rgba(14,14,17,.80);
  backdrop-filter:blur(24px) saturate(160%);
  -webkit-backdrop-filter:blur(24px) saturate(160%);
  border:1px solid rgba(255,255,255,.14);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.10),
    0 24px 56px rgba(0,0,0,.78),
    0 6px 20px rgba(0,0,0,.45);
  color:#fafafa;
  font-family:"Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  transform:translate3d(-50%,calc(-100% - 32px),0) scale(.95);
  opacity:0;
  transition:transform .44s cubic-bezier(.16,1.14,.3,1),opacity .24s ease;
}
.np-toast-ov.np-open .np-toast{
  transform:translate3d(-50%,0,0) scale(1);
  opacity:1;
}
.np-toast-ov.np-closing .np-toast{
  transform:translate3d(-50%,calc(-100% - 32px),0) scale(.95);
  opacity:0;
  transition:transform .24s cubic-bezier(.4,0,1,1),opacity .18s ease;
}
.np-toast-top{
  display:flex;align-items:flex-start;gap:12px;
}
.np-toast-ico{
  flex:none;
  width:38px;height:38px;
  border-radius:11px;
  display:inline-flex;align-items:center;justify-content:center;
  background:rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.10);
  color:#fafafa;
}
.np-toast-ico.is-err{
  background:rgba(239,68,68,.12);
  border-color:rgba(239,68,68,.28);
  color:#fca5a5;
}
.np-toast-body{
  flex:1;min-width:0;padding-top:1px;
}
.np-toast-msg{
  margin:0;
  font-size:15.5px;font-weight:600;line-height:1.32;letter-spacing:-.015em;
  color:#fafafa;
}
.np-toast-msg.is-err{color:#fecaca}
.np-toast-sub{
  margin:3px 0 0;
  font-size:12.5px;font-weight:400;line-height:1.35;
  color:#a1a1aa;
}
.np-toast-x{
  all:unset;flex:none;margin:-2px -2px 0 0;
  width:26px;height:26px;border-radius:8px;
  display:inline-flex;align-items:center;justify-content:center;
  color:rgba(255,255,255,.45);font-size:14px;line-height:1;
  cursor:pointer;transition:color .16s ease,background .16s ease;
}
.np-toast-x:hover{color:#fff;background:rgba(255,255,255,.09)}
.np-toast-foot{
  display:flex;align-items:center;justify-content:space-between;gap:12px;
  margin-top:14px;padding-top:12px;
  border-top:1px solid rgba(255,255,255,.08);
}
.np-toast-tag{
  display:inline-flex;align-items:center;gap:7px;
  font:500 10.5px/1 "Geist Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  letter-spacing:.1em;text-transform:uppercase;color:#71717a;
}
.np-toast-dot{
  width:6px;height:6px;border-radius:50%;
  background:#e3e6ff;
  box-shadow:0 0 8px rgba(227,230,255,.65);
}
.np-toast-dot.is-err{
  background:#f87171;
  box-shadow:0 0 8px rgba(248,113,113,.65);
}
.np-v0-btn{
  display:inline-flex;align-items:center;gap:6px;
  height:32px;padding:0 14px;
  border-radius:8px;
  border:1px solid #ffffff;
  background:#ffffff;
  color:#000000;
  font:600 13px/1 "Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  letter-spacing:-.01em;
  cursor:pointer;outline:none;
  -webkit-tap-highlight-color:transparent;
  transition:background .16s ease,transform .14s ease,opacity .16s ease;
}
.np-v0-btn:hover{background:#e4e4e7}
.np-v0-btn:active{transform:scale(.96)}
.np-v0-btn:disabled{opacity:.65;cursor:default;transform:none}
.np-v0-arr{display:inline-block;font-size:13px;transition:transform .18s ease}
.np-v0-btn:hover .np-v0-arr{transform:translate(2px,-2px)}
.np-toast-grab{
  width:34px;height:3px;border-radius:999px;
  margin:10px auto 0;
  background:rgba(255,255,255,.16);
}

/* Модалка для редактирования ников/даты */
.np-ov{
  position:fixed;inset:0;z-index:100000;
  display:flex;align-items:center;justify-content:center;padding:20px;
  background:rgba(0,0,0,.32);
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
  background:linear-gradient(155deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,.015) 50%,rgba(255,255,255,.04) 100%);
  backdrop-filter:blur(16px) saturate(180%);
  -webkit-backdrop-filter:blur(16px) saturate(180%);
  box-shadow:
    0 24px 60px rgba(0,0,0,.48),
    0 6px 18px rgba(0,0,0,.25),
    inset 0 1px .5px rgba(255,255,255,.30),
    inset 0 -1px 1px rgba(255,255,255,.08);
  transform:scale(.92) translateY(10px);
  opacity:0;
  transition:transform .34s cubic-bezier(.22,1.25,.36,1),opacity .24s ease;
}
.np-ov.np-open .np-box{transform:scale(1) translateY(0);opacity:1}
.np-ov.np-closing .np-box{transform:scale(.94) translateY(6px);opacity:0;transition:transform .18s ease,opacity .18s ease}
.np-box::before{
  content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;
  background:linear-gradient(142deg,rgba(255,255,255,.46) 0%,rgba(255,255,255,.08) 38%,rgba(255,255,255,.03) 64%,rgba(255,255,255,.26) 100%);
  -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;
  mask-composite:exclude;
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
  font-size:17px;font-weight:600;line-height:1.32;letter-spacing:-.02em;
  text-align:center;color:rgba(255,255,255,.96);
}
.np-field{position:relative;z-index:1}
.np-box input{
  width:100%;box-sizing:border-box;
  height:44px;padding:0 15px;
  border-radius:15px;
  border:1px solid rgba(255,255,255,.15);
  background:rgba(0,0,0,.18);
  box-shadow:inset 0 1px 3px rgba(0,0,0,.28),inset 0 -1px 0 rgba(255,255,255,.06);
  color:#fff;caret-color:#fff;
  font:500 15px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;
  letter-spacing:.01em;
  outline:none!important;
  -webkit-appearance:none;appearance:none;
  -webkit-tap-highlight-color:transparent;
}
.np-box input::placeholder{color:rgba(255,255,255,.38)}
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
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  border-radius:999px;
  font:600 15px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;
  letter-spacing:-.01em;
  cursor:pointer;outline:none;
  -webkit-tap-highlight-color:transparent;
  transition:transform .16s cubic-bezier(.22,1,.36,1),filter .16s ease,background .18s ease,opacity .18s ease;
}
.np-row button:active{transform:scale(.96)}
.np-row button:disabled{opacity:.65;cursor:default;transform:none}
.np-row .np-cancel{
  border:1px solid rgba(255,255,255,.18);
  background:linear-gradient(180deg,rgba(255,255,255,.09) 0%,rgba(255,255,255,.03) 100%);
  color:rgba(255,255,255,.92);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 4px 12px rgba(0,0,0,.18);
}
.np-row .np-cancel:hover{background:linear-gradient(180deg,rgba(255,255,255,.14) 0%,rgba(255,255,255,.06) 100%)}
.np-row .np-primary{
  border:1px solid rgba(135,200,255,.48);
  background:linear-gradient(180deg,rgba(36,148,255,.90) 0%,rgba(0,122,255,.90) 100%);
  color:#fff;
  box-shadow:inset 0 1px .5px rgba(255,255,255,.45),inset 0 -1px 1px rgba(0,65,165,.35),0 8px 22px rgba(0,122,255,.35);
}
.np-row .np-primary:hover{filter:brightness(1.07)}`;
  document.head.appendChild(st);

  const DISCORD_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>';
  const SHIELD_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';
  const ALERT_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

  let activeToastClose = null;
  function showTopNotification({ message, subtitle = '', tag = 'ADMIN ONLY', isError = false, actionLabel, onAction }) {
    if (activeToastClose) activeToastClose();

    const ov = document.createElement('div');
    ov.className = 'np-toast-ov';
    ov.innerHTML =
      '<div class="np-toast" role="dialog" aria-modal="true">' +
        '<div class="np-toast-top">' +
          `<div class="np-toast-ico${isError ? ' is-err' : ''}">${isError ? ALERT_SVG : SHIELD_SVG}</div>` +
          '<div class="np-toast-body">' +
            '<p class="np-toast-msg"></p>' +
            '<p class="np-toast-sub"></p>' +
          '</div>' +
          '<button type="button" class="np-toast-x" aria-label="Закрыть">✕</button>' +
        '</div>' +
        '<div class="np-toast-foot">' +
          `<span class="np-toast-tag"><span class="np-toast-dot${isError ? ' is-err' : ''}"></span><span class="np-toast-tag-txt"></span></span>` +
        '</div>' +
        '<div class="np-toast-grab" aria-hidden="true"></div>' +
      '</div>';

    const toast = $('.np-toast', ov);
    const msgEl = $('.np-toast-msg', ov);
    const subEl = $('.np-toast-sub', ov);
    const tagEl = $('.np-toast-tag-txt', ov);
    const foot = $('.np-toast-foot', ov);
    const closeX = $('.np-toast-x', ov);

    msgEl.textContent = message;
    if (isError) msgEl.classList.add('is-err');
    if (subtitle) subEl.textContent = subtitle;
    else subEl.remove();
    tagEl.textContent = tag;

    let closed = false, busy = false, resetTimer = 0;

    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    };

    const onPageShow = e => {
      busy = false;
      actBtn.disabled = false;
      if (e.persisted) close();
    };

    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(resetTimer);
      if (activeToastClose === close) activeToastClose = null;
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pageshow', onPageShow);
      ov.classList.remove('np-open');
      ov.classList.add('np-closing');
      setTimeout(() => ov.remove(), 260);
    };
    activeToastClose = close;

    const actBtn = document.createElement('button');
    actBtn.type = 'button';
    actBtn.className = 'np-v0-btn';
    actBtn.innerHTML = actionLabel
      ? `<span>${actionLabel}</span><span class="np-v0-arr">↗</span>`
      : '<span>Понятно</span>';

    actBtn.onclick = () => {
      if (busy) return;
      if (onAction) {
        busy = true;
        actBtn.disabled = true;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          busy = false;
          if (!closed) actBtn.disabled = false;
        }, 4000);
        onAction();
      } else {
        close();
      }
    };
    foot.appendChild(actBtn);

    closeX.onclick = close;
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });

    let touchY = 0;
    toast.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
    toast.addEventListener('touchend', e => {
      if (e.changedTouches[0].clientY - touchY < -24) close();
    }, { passive: true });

    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pageshow', onPageShow);
    document.body.appendChild(ov);
    requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('np-open')));
    actBtn.focus();
  }

  function dialog({ title, value = '', max, readOnlyMsg, onSubmit }) {
    const ov = document.createElement('div');
    ov.className = 'np-ov';
    ov.innerHTML = readOnlyMsg
      ? '<div class="np-box"><h3></h3><div class="np-err" style="margin-top:0"></div><div class="np-row"><button type="button" class="np-primary">OK</button></div></div>'
      : '<form class="np-box"><h3></h3><div class="np-field"><input autocomplete="off" spellcheck="false"></div><div class="np-err"></div><div class="np-row"><button type="button" class="np-cancel">Отмена</button><button type="submit" class="np-primary">OK</button></div></form>';

    $('h3', ov).textContent = title;
    let closed = false, busy = false;
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!busy) close();
      }
    };
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      ov.classList.remove('np-open');
      ov.classList.add('np-closing');
      setTimeout(() => ov.remove(), 190);
    };

    window.addEventListener('keydown', onKey, true);
    ov.addEventListener('mousedown', e => { if (e.target === ov && !busy) close(); });

    if (readOnlyMsg) {
      $('.np-err', ov).textContent = readOnlyMsg;
      const ok = $('.np-primary', ov);
      ok.onclick = close;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('np-open'));
      ok.focus();
      return;
    }

    const box = $('.np-box', ov), inp = $('input', ov), err = $('.np-err', ov), form = $('form', ov);
    const cancelBtn = $('.np-cancel', ov), okBtn = $('.np-primary', ov);
    inp.value = value; if (max) inp.maxLength = max;
    cancelBtn.onclick = close;
    ov.addEventListener('keydown', e => e.stopPropagation());

    form.onsubmit = async e => {
      e.preventDefault();
      if (busy || closed) return;
      busy = true; okBtn.disabled = true; cancelBtn.disabled = true;
      err.textContent = ''; box.classList.remove('np-shake');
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
        if (!closed) { okBtn.disabled = false; cancelBtn.disabled = false; }
      }
    };

    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('np-open'));
    inp.focus();
    if (value) inp.select();
  }

  function login() {
    showTopNotification({
      message: 'Логин доступен только для админов',
      subtitle: 'Авторизация через Discord',
      tag: 'ADMIN ONLY',
      actionLabel: 'Перейти',
      onAction: () => {
        location.href = `/api/auth/login?returnTo=${encodeURIComponent(location.pathname)}`;
      }
    });
  }

  let btn = null;
  if (isHome()) {
    btn = document.createElement('button');
    btn.id = 'npBtn';
    btn.type = 'button';
    if (hasUiCookie()) btn.hidden = true;
    document.body.appendChild(btn);

    btn.onclick = async () => {
      if (authed) {
        authed = false;
        sync();
        try { await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch {}
      } else {
        login();
      }
    };
  }

  function decorate() {
    document.querySelectorAll('.np-edit').forEach(b => { if (!authed) b.remove(); });
    if (!authed) return;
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

  function patchCache(mut) {
    let cache;
    try { cache = JSON.parse(localStorage.getItem('np_cache') || '{}') || {}; } catch { cache = {}; }
    mut(cache);
    cache._ts = Date.now();
    try { localStorage.setItem('np_cache', JSON.stringify(cache)); } catch {}
  }

  function edit(li) {
    if (!window.__NP_SYNCED) {
      return dialog({ title: 'Подожди', readOnlyMsg: 'Данные с сервера ещё не загрузились. Обнови страницу.' });
    }
    const rows = [...document.querySelectorAll('#lb li[data-nick]')];
    const idx = rows.indexOf(li), b = board();
    dialog({
      title: `Новый ник для места #${idx + 1}`, value: li.dataset.nick, max: 16,
      onSubmit: async nick => {
        if (!/^[A-Za-z0-9_]{3,16}$/.test(nick)) return 'Ник: 3–16 символов, латиница, цифры или _';
        const players = rows.map(r => r.dataset.nick);
        players[idx] = nick;
        if (new Set(players.map(n => n.toLowerCase())).size !== players.length) return 'Ники не должны повторяться';
        try {
          const r = await fetch('/api/players', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ board: b, players })
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 401) { authed = false; sync(); return 'Сессия истекла, перейди на главную и войди заново'; }
          if (!r.ok) return j.error || 'Не удалось сохранить';
        } catch { return 'Нет связи с сервером'; }
        patchCache(cache => { cache[b] = players; });
        location.reload();
      }
    });
  }

  function editUpdated() {
    if (!window.__NP_SYNCED) {
      return dialog({ title: 'Подожди', readOnlyMsg: 'Данные с сервера ещё не загрузились. Обнови страницу.' });
    }
    const val = $('#updVal');
    dialog({
      title: 'Текст "Обновлено"', value: val ? val.textContent : '', max: 40,
      onSubmit: async text => {
        if (!text) return 'Введите текст';
        try {
          const r = await fetch('/api/players', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ board: board(), updated: text })
          });
          const j = await r.json().catch(() => ({}));
          if (r.status === 401) { authed = false; sync(); return 'Сессия истекла, перейди на главную и войди заново'; }
          if (!r.ok) return j.error || 'Не удалось сохранить';
        } catch { return 'Нет связи с сервером'; }
        patchCache(cache => { cache.updated = cache.updated || {}; cache.updated[board()] = text; });
        location.reload();
      }
    });
  }

  function sync() {
    if (btn) {
      btn.hidden = false;
      btn.classList.toggle('np-authed', authed);
      btn.innerHTML = authed ? '<span>Выйти</span>' : `${DISCORD_SVG}<span>Войти</span>`;
    }
    decorate();
  }

  const params = new URLSearchParams(location.search);
  const authErr = params.get('auth_err');
  if (authErr) {
    const msgs = {
      denied: 'Авторизация в Discord отменена.',
      not_admin: 'Доступ запрещён: твой Discord ID не в списке админов.',
      no_2fa: 'Включи 2FA в настройках своего аккаунта Discord.',
      expired: 'Время входа истекло, попробуй ещё раз.',
      invalid_state: 'Ошибка проверки безопасности (state). Попробуй ещё раз.',
      config: 'Не настроены переменные окружения Discord OAuth.',
      discord: 'Ошибка связи с Discord API.',
      storage: 'Хранилище Redis временно недоступно.'
    };
    showTopNotification({
      message: msgs[authErr] || 'Ошибка авторизации',
      subtitle: 'Попробуйте авторизоваться повторно',
      tag: 'AUTH ERROR',
      isError: true
    });
    params.delete('auth_err');
    const cleanUrl = location.pathname + (params.toString() ? '?' + params.toString() : '') + location.hash;
    history.replaceState(null, '', cleanUrl);
  }

  const lb = $('#lb');
  if (lb) new MutationObserver(decorate).observe(lb, { childList: true });

  if (hasUiCookie()) {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { authed = Boolean(d && d.authenticated); sync(); })
      .catch(() => { authed = false; sync(); });
  } else {
    sync();
  }
})();
