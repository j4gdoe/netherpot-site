(() => {
  const CACHE_KEY = 'np_cistiers_netherite_v1';
  const CACHE_TTL = 5 * 60 * 1000;
  const TIER_THEME = {
    1: { color: '#f2c84b', rgb: '242,200,75' },
    2: { color: '#a9d4ff', rgb: '169,212,255' },
    3: { color: '#d99a6b', rgb: '217,154,107' },
    4: { color: '#c8d2e1', rgb: '200,210,225' },
    5: { color: '#8f9eb3', rgb: '143,158,179' }
  };

  let tiersByLower = Object.create(null);
  let lastQueriedKey = '';

  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && Date.now() - cached.ts < CACHE_TTL && cached.players) tiersByLower = cached.players;
  } catch (_) {}

  function applyTheme(el, group) {
    if (!el) return;
    const t = TIER_THEME[group] || TIER_THEME[4];
    el.style.setProperty('--tier-color', t.color);
    el.style.setProperty('--tier-rgb', t.rgb);
  }

  function getSelectedNick() {
    const selectedRow = document.querySelector('#lb li.selected-player[data-nick]');
    if (selectedRow) return selectedRow.dataset.nick.trim();
    const sr = document.querySelector('#lbSkinTitle .sr-only');
    return (sr?.textContent || document.querySelector('#lbSkinTitle')?.textContent || '').trim();
  }

  function renderRoster() {
    document.querySelectorAll('#lb li[data-nick]').forEach(row => {
      const nick = (row.dataset.nick || '').trim().toLowerCase();
      const info = tiersByLower[nick] || null;
      let slot = row.querySelector('.ct');
      if (!slot) {
        slot = document.createElement('span');
        slot.className = 'ct';
        const rk = row.querySelector('.rk');
        if (rk) row.insertBefore(slot, rk);
        else row.appendChild(slot);
      }
      if (info && info.label) {
        slot.textContent = info.label;
        slot.hidden = false;
        applyTheme(slot, info.tierGroup);
        slot.title = info.peakLabel ? `Netherite: ${info.label} (Пик: ${info.peakLabel})` : `Netherite: ${info.label}`;
      } else {
        slot.textContent = '';
        slot.hidden = true;
      }
    });
  }

  function renderSelected(explicitNick) {
    const link = document.getElementById('cistierLink');
    const badge = document.getElementById('cistierBadge');
    const meta = document.getElementById('cistierMeta');
    if (!link || !badge || !meta) return;

    const nick = (explicitNick || getSelectedNick()).trim();
    const info = nick ? tiersByLower[nick.toLowerCase()] : null;
    if (!nick || !info || !info.label) { link.hidden = true; return; }

    link.hidden = false;
    link.href = `https://cistiers.com/player/${encodeURIComponent(info.nick || nick)}`;
    link.setAttribute('aria-label', `Профиль ${nick} на CISTiers (${info.label})`);
    applyTheme(link, info.tierGroup);

    badge.textContent = info.label;
    if (info.peakLabel && info.peakLabel !== info.label) meta.textContent = `PEAK ${info.peakLabel} · NETHERITE ↗`;
    else if (info.retired) meta.textContent = 'RETIRED · NETHERITE ↗';
    else meta.textContent = 'CISTIERS · NETHERITE ↗';
  }

  async function syncNetheriteTiers(force = false) {
    const nicks = Array.from(document.querySelectorAll('#lb li[data-nick]')).map(el => (el.dataset.nick || '').trim()).filter(Boolean);
    if (!nicks.length) return;
    renderRoster();
    renderSelected();

    const key = nicks.map(n => n.toLowerCase()).join(',');
    if (!force && key === lastQueriedKey && nicks.every(n => Object.prototype.hasOwnProperty.call(tiersByLower, n.toLowerCase()))) return;
    lastQueriedKey = key;

    try {
      const res = await fetch(`/api/cistiers?nicks=${encodeURIComponent(nicks.join(','))}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok || !data.players) return;
      tiersByLower = { ...tiersByLower, ...data.players };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), players: tiersByLower })); } catch (_) {}
      renderRoster();
      renderSelected();
    } catch (_) {}
  }

  window.addEventListener('np:select', e => renderSelected(e.detail?.nick));
  const lb = document.getElementById('lb');
  if (lb) {
    let t = 0;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => syncNetheriteTiers(false), 80); })
      .observe(lb, { childList: true, attributes: true, attributeFilter: ['data-nick'] });
  }
  window.refreshCistiersTiers = () => syncNetheriteTiers(true);
  syncNetheriteTiers(true);
})();