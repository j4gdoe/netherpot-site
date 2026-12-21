(() => {
  const CACHE_TTL = 5 * 60 * 1000;
  const TIER_THEME = {
    1: { color: '#f2c84b', rgb: '242,200,75' },
    2: { color: '#a9d4ff', rgb: '169,212,255' },
    3: { color: '#e09868', rgb: '224,152,104' },
    4: { color: '#8fb3d9', rgb: '143,179,217' },
    5: { color: '#9aa4b2', rgb: '154,164,178' }
  };

  const sources = {
    cis: {
      cacheKey: 'np_cistiers_netherite_v4',
      endpoint: 'https://d5dni8o32ihk6suil30m.c9rejyzt.apigw.yandexcloud.net/api/cistiers',
      profileUrl: n => `https://cistiers.com/player/${encodeURIComponent(n)}`,
      titlePrefix: 'CISTiers Netherite',
      linkId: 'cistierLink',
      badgeId: 'cistierBadge',
      map: Object.create(null),
      loaded: false,
      lastKey: ''
    },
    my: {
      cacheKey: 'np_mytiers_netherpot_v1',
      endpoint: 'https://d5dni8o32ihk6suil30m.c9rejyzt.apigw.yandexcloud.net/api/mytiers',
      profileUrl: n => `https://mytiers.ru/?player=${encodeURIComponent(n)}`,
      titlePrefix: 'MyTiers NetherPot',
      linkId: 'mytierLink',
      badgeId: 'mytierBadge',
      map: Object.create(null),
      loaded: false,
      lastKey: ''
    }
  };

  for (const s of Object.values(sources)) {
    try {
      const c = JSON.parse(localStorage.getItem(s.cacheKey) || 'null');
      if (c && Date.now() - c.ts < CACHE_TTL && c.players) { s.map = c.players; s.loaded = true; }
    } catch (_) {}
  }

  function getSelectedNick() {
    const row = document.querySelector('#lb li.selected-player[data-nick]');
    if (row) return row.dataset.nick.trim();
    const sr = document.querySelector('#lbSkinTitle .sr-only');
    return (sr?.textContent || document.querySelector('#lbSkinTitle')?.textContent || '').trim();
  }

  function renderSource(s, nick) {
    const link = document.getElementById(s.linkId), badge = document.getElementById(s.badgeId);
    if (!link || !badge || !nick) return;
    const key = nick.toLowerCase(), hasEntry = Object.prototype.hasOwnProperty.call(s.map, key), info = hasEntry ? s.map[key] : null;
    link.hidden = false;
    link.href = s.profileUrl(info?.nick || nick);
    if (info && info.label) {
      const t = TIER_THEME[info.tierGroup] || TIER_THEME[4];
      link.classList.remove('is-empty');
      link.style.setProperty('--tier-color', t.color);
      link.style.setProperty('--tier-rgb', t.rgb);
      badge.textContent = info.label;
      link.title = info.peakLabel && info.peakLabel !== info.label ? `${s.titlePrefix}: ${info.label} (Пик: ${info.peakLabel})` : `${s.titlePrefix}: ${info.label}`;
      link.setAttribute('aria-label', `${s.titlePrefix} ${nick}: ${info.label}`);
    } else {
      link.classList.add('is-empty');
      link.style.setProperty('--tier-color', '#7d8796');
      link.style.setProperty('--tier-rgb', '125,135,150');
      badge.textContent = s.loaded || hasEntry ? 'пусто' : '...';
      link.title = `Открыть профиль ${nick} (${s.titlePrefix})`;
      link.setAttribute('aria-label', `${s.titlePrefix} ${nick}: пусто`);
    }
  }

  function renderSelected(explicitNick) {
    const nick = (explicitNick || getSelectedNick()).trim();
    if (!nick) return;
    renderSource(sources.cis, nick);
    renderSource(sources.my, nick);
  }

  async function fetchSource(s, nicks, force) {
    const key = nicks.map(n => n.toLowerCase()).join(',');
    if (!force && key === s.lastKey && nicks.every(n => Object.prototype.hasOwnProperty.call(s.map, n.toLowerCase()))) return;
    s.lastKey = key;
    try {
      const res = await fetch(`${s.endpoint}?nicks=${encodeURIComponent(nicks.join(','))}`);
      if (!res.ok) throw 0;
      const data = await res.json();
      if (!data?.ok || !data.players) throw 0;
      s.map = { ...s.map, ...data.players }; s.loaded = true;
      try { localStorage.setItem(s.cacheKey, JSON.stringify({ ts: Date.now(), players: s.map })); } catch (_) {}
      renderSelected();
    } catch (_) { s.loaded = true; renderSelected(); }
  }

  function syncAll(force = false) {
    document.querySelectorAll('#lb .ct').forEach(el => el.remove());
    const nicks = Array.from(document.querySelectorAll('#lb li[data-nick]')).map(el => (el.dataset.nick || '').trim()).filter(Boolean);
    if (!nicks.length) return;
    renderSelected();
    fetchSource(sources.cis, nicks, force);
    fetchSource(sources.my, nicks, force);
  }

  window.addEventListener('np:select', e => renderSelected(e.detail?.nick));
  const lb = document.getElementById('lb');
  if (lb) {
    let t = 0;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => syncAll(false), 80); })
      .observe(lb, { childList: true, attributes: true, attributeFilter: ['data-nick'] });
  }
  window.refreshCistiersTiers = () => syncAll(true);
  syncAll(true);
})();