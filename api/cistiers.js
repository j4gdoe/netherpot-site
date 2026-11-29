const CISTIERS_ORIGIN = 'https://cistiers.com';
const CONFIG_URL = `${CISTIERS_ORIGIN}/api/config`;
const USER_AGENT = 'NethPotCIS-Site/1.0 (+https://cistiers.com/docs)';
const DEFAULT_TIER_ORDER = ['ht1', 'lt1', 'ht2', 'lt2', 'ht3', 'lt3', 'ht4', 'lt4', 'ht5', 'lt5'];

let configCache = null, configExpiresAt = 0, configEtag = null;
let indexCache = null, indexExpiresAt = 0, retryAfterUntil = 0, inflightIndex = null;
const dumpEtags = new Map();

async function fetchWithTimeout(url, headers = {}, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': USER_AGENT, 'Accept': 'application/json', ...headers },
      signal: ctrl.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseMaxAgeMs(cc) {
  const m = cc ? String(cc).match(/max-age=(\d+)/i) : null;
  return m ? Number(m[1]) * 1000 : 0;
}

function parseRetryAfterMs(header) {
  if (!header) return 60000;
  const sec = Number(header);
  if (!Number.isNaN(sec) && sec > 0) return sec * 1000;
  const dateMs = Date.parse(header);
  return !Number.isNaN(dateMs) ? Math.max(5000, dateMs - Date.now()) : 60000;
}

async function getConfig() {
  const now = Date.now();
  if (configCache && now < configExpiresAt) return configCache;
  const headers = configEtag ? { 'If-None-Match': configEtag } : {};
  try {
    const res = await fetchWithTimeout(CONFIG_URL, headers, 7000);
    if (res.status === 304 && configCache) { configExpiresAt = now + 3600000; return configCache; }
    if (res.ok) {
      const json = await res.json();
      const etag = res.headers.get('etag');
      if (etag) configEtag = etag;
      const kits = Array.isArray(json?.tierlists) ? json.tierlists : [];
      const netheriteKit = kits.find(k => String(k?.name || '').toLowerCase() === 'netherite') || null;
      const peakUrls = Array.isArray(json?.tiertagger?.dump_with_peaks_urls) ? json.tiertagger.dump_with_peaks_urls : [];
      const dumpUrls = Array.isArray(json?.tiertagger?.dump_urls) ? json.tiertagger.dump_urls : [];
      const urls = [...peakUrls, ...dumpUrls, '/api/dump-with-peaks'].filter(Boolean).map(u => new URL(u, CISTIERS_ORIGIN).toString());
      const refreshSec = Math.max(300, Number(json?.tiertagger?.refresh_interval_seconds) || 300);
      configCache = {
        dumpUrls: [...new Set(urls)],
        refreshMs: refreshSec * 1000,
        tierOrder: Array.isArray(netheriteKit?.tier_order) && netheriteKit.tier_order.length
          ? netheriteKit.tier_order.map(t => String(t).toLowerCase()) : DEFAULT_TIER_ORDER,
        tierPoints: netheriteKit?.tier_points || null,
        kitMeta: { name: 'netherite', display_name: netheriteKit?.display_name || 'Netherite', color: netheriteKit?.color || null }
      };
      configExpiresAt = now + Math.max(3600000, parseMaxAgeMs(res.headers.get('cache-control')));
      return configCache;
    }
  } catch (_) {}
  return configCache || {
    dumpUrls: [`${CISTIERS_ORIGIN}/api/dump-with-peaks`, `${CISTIERS_ORIGIN}/api/dump`],
    refreshMs: 300000, tierOrder: DEFAULT_TIER_ORDER, tierPoints: null, kitMeta: { name: 'netherite', display_name: 'Netherite' }
  };
}

function buildNetheriteIndex(rawData, meta, cfg) {
  const orderMap = new Map(cfg.tierOrder.map((t, i) => [t, i]));
  const byLower = new Map();
  const list = [];
  for (const [rawNick, entry] of Object.entries(rawData || {})) {
    if (!entry || typeof entry !== 'object') continue;
    const rawTier = entry.tiers?.netherite, rawPeak = entry.peak_tiers?.netherite;
    if (!rawTier && !rawPeak) continue;
    const tier = rawTier ? String(rawTier).trim().toLowerCase() : null;
    const peak = rawPeak ? String(rawPeak).trim().toLowerCase() : null;
    const retired = Boolean(tier && tier.startsWith('r'));
    const baseTier = retired ? tier.slice(1) : tier;
    const m = baseTier ? baseTier.match(/([1-5])$/) : null;
    const record = {
      nick: rawNick, tier, label: tier ? tier.toUpperCase() : null,
      retired, tierGroup: m ? Number(m[1]) : null,
      peak, peakLabel: peak ? peak.toUpperCase() : null,
      points: tier && cfg.tierPoints && Object.prototype.hasOwnProperty.call(cfg.tierPoints, tier) ? cfg.tierPoints[tier] : null
    };
    byLower.set(rawNick.toLowerCase(), record);
    list.push(record);
  }
  list.sort((a, b) => {
    if (a.retired !== b.retired) return a.retired ? 1 : -1;
    const ak = a.retired && a.tier ? a.tier.slice(1) : a.tier, bk = b.retired && b.tier ? b.tier.slice(1) : b.tier;
    const ai = orderMap.has(ak) ? orderMap.get(ak) : 999, bi = orderMap.has(bk) ? orderMap.get(bk) : 999;
    return ai !== bi ? ai - bi : a.nick.localeCompare(b.nick);
  });
  return { byLower, list, kit: cfg.kitMeta, meta: { last_updated: meta?.last_updated || null, total_netherite_players: list.length } };
}

async function getNetheriteIndex() {
  const now = Date.now();
  if (indexCache && (now < indexExpiresAt || now < retryAfterUntil)) return indexCache;
  if (inflightIndex) return inflightIndex;
  inflightIndex = (async () => {
    const cfg = await getConfig();
    for (const url of cfg.dumpUrls) {
      const prevEtag = dumpEtags.get(url);
      try {
        const res = await fetchWithTimeout(url, prevEtag ? { 'If-None-Match': prevEtag } : {}, 12000);
        if (res.status === 304 && indexCache) { indexExpiresAt = Date.now() + Math.max(cfg.refreshMs, parseMaxAgeMs(res.headers.get('cache-control'))); return indexCache; }
        if (res.status === 429) { retryAfterUntil = Date.now() + parseRetryAfterMs(res.headers.get('retry-after')); if (indexCache) return indexCache; break; }
        if (!res.ok) continue;
        const json = await res.json();
        if (!json?.data || typeof json.data !== 'object') continue;
        const etag = res.headers.get('etag'); if (etag) dumpEtags.set(url, etag);
        indexCache = buildNetheriteIndex(json.data, json.meta, cfg);
        indexExpiresAt = Date.now() + Math.max(cfg.refreshMs, parseMaxAgeMs(res.headers.get('cache-control')));
        return indexCache;
      } catch (_) {}
    }
    if (indexCache) return indexCache;
    throw new Error('CISTiers upstream unavailable');
  })();
  try { return await inflightIndex; } finally { inflightIndex = null; }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  try {
    const q = (req.query && typeof req.query === 'object') ? req.query : Object.fromEntries(new URL(req.url || '/', 'http://localhost').searchParams.entries());
    const index = await getNetheriteIndex();
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    if (typeof q.nick === 'string' && q.nick.trim()) {
      return res.status(200).json({ ok: true, kit: 'netherite', player: index.byLower.get(q.nick.trim().toLowerCase()) || null, meta: index.meta });
    }
    if (typeof q.nicks === 'string' && q.nicks.trim()) {
      const players = {};
      for (const nick of q.nicks.split(',').map(s => s.trim()).filter(Boolean).slice(0, 100)) {
        players[nick.toLowerCase()] = index.byLower.get(nick.toLowerCase()) || null;
      }
      return res.status(200).json({ ok: true, kit: 'netherite', players, meta: index.meta });
    }
    const tf = typeof q.tier === 'string' ? q.tier.trim().toLowerCase() : '';
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const filtered = tf ? index.list.filter(p => p.tier === tf) : index.list;
    return res.status(200).json({ ok: true, kit: 'netherite', kitMeta: index.kit, players: filtered.slice(0, limit), total_matched: filtered.length, meta: index.meta });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, error: err?.message || 'Failed to fetch CISTiers data' });
  }
}