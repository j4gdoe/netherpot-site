(() => {
  const CACHE_KEY = 'np_cistiers_netherite_v4';
  const CACHE_TTL = 5 * 60 * 1000;
  const TIER_THEME = {
    1: { color: '#f2c84b', rgb: '242,200,75' },
    2: { color: '#a9d4ff', rgb: '169,212,255' },
    3: { color: '#e09868', rgb: '224,152,104' },
    4: { color: '#8fb3d9', rgb: '143,179,217' },
    5: { color: '#9aa4b2', rgb: '154,164,178' }
  };

  let tiersByLower = Object.create(null);
  let lastQueriedKey = '';
  let loadedOnce = false;

  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && Date.now() - cached.ts < CACHE_TTL && cached.players) {
      tiersByLower = cached.players;
      loadedOnce = true;
    }
  } catch (_) {}

  function applyTheme(el, group) {
    const t = TIER_THEME[group] || TIER_THEME[4];
    el.style.setProperty('--tier-color', t.color);
    el.style.setProperty('--tier-rgb', t.rgb);
  }

  function getSelectedNick() {
    const row = document.querySelector('#lb li.selected-player[data-nick]');
    if (row) return row.dataset.nick.trim();
    const sr = document.querySelector('#lbSkinTitle .sr-only');
    return (sr?.textContent || document.querySelector('#lbSkinTitle')?.textContent || '').trim();
  }

  function renderSelected(explicitNick) {
    const link = document.getElementById('cistierLink');
    const badge = document.getElementById('cistierBadge');
    if (!link || !badge) return;

    const nick = (explicitNick || getSelectedNick()).trim();
    if (!nick) return;

    const key = nick.toLowerCase();
    const hasEntry = Object.prototype.hasOwnProperty.call(tiersByLower, key);
    const info = hasEntry ? tiersByLower[key] : null;

    link.hidden = false;
    link.href = `https://cistiers.com/player/${encodeURIComponent(info?.nick || nick)}`;

    if (info && info.label) {
      link.classList.remove('is-empty');
      applyTheme(link, info.tierGroup);
      badge.textContent = info.label;
      link.title = info.peakLabel && info.peakLabel !== info.label
        ? `CISTiers Netherite: ${info.label} (Пик: ${info.peakLabel})`
        : `CISTiers Netherite: ${info.label}`;
      link.setAttribute('aria-label', `Профиль ${nick} на CISTiers — тир ${info.label}`);
    } else {
      link.classList.add('is-empty');
      link.style.setProperty('--tier-color', '#7d8796');
      link.style.setProperty('--tier-rgb', '125,135,150');
      badge.textContent = loadedOnce || hasEntry ? 'пусто' : '...';
      link.title = `Открыть профиль ${nick} на CISTiers`;
      link.setAttribute('aria-label', `Профиль ${nick} на CISTiers — тир отсутствует`);
    }
  }

  async function syncNetheriteTiers(force = false) {
    document.querySelectorAll('#lb .ct').forEach(el => el.remove());
    const nicks = Array.from(document.querySelectorAll('#lb li[data-nick]')).map(el => (el.dataset.nick || '').trim()).filter(Boolean);
    if (!nicks.length) return;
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
      loadedOnce = true;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), players: tiersByLower })); } catch (_) {}
      renderSelected();
    } catch (_) {
      loadedOnce = true;
      renderSelected();
    }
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