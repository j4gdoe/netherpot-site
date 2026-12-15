const MYTIERS_URL = 'https://mytiers.ru/api/players/all';
const USER_AGENT = 'NethPotCIS-Site/1.0';
const TIER_ORDER = ['ht1', 'lt1', 'ht2', 'lt2', 'ht3', 'lt3', 'ht4', 'lt4', 'ht5', 'lt5'];
const CACHE_TTL_MS = 15 * 60 * 1000;

let indexCache = null, indexExpiresAt = 0, lastEtag = null, inflight = null, failedUntil = 0;

function buildIndex(playersArr) {
  const orderMap = new Map(TIER_ORDER.map((t, i) => [t, i]));
  const byLower = new Map();
  const list = [];

  for (const p of playersArr) {
    if (!p || typeof p !== 'object') continue;
    const rawNick = String(p.nickname || '').trim();
    if (!rawNick) continue;

    const rawTier = Array.isArray(p.netherpotTiers) && p.netherpotTiers.length ? p.netherpotTiers[0] : null;
    const rawPeak = Array.isArray(p.netherpotPeakTiers) && p.netherpotPeakTiers.length ? p.netherpotPeakTiers[0] : null;
    if (!rawTier && !rawPeak) continue;

    const tier = rawTier ? String(rawTier).trim().toLowerCase() : null;
    const peak = rawPeak ? String(rawPeak).trim().toLowerCase() : null;
    const retired = Boolean(tier && tier.startsWith('r'));
    const restricted = Boolean(tier && tier.startsWith('x'));
    const m = tier ? tier.match(/([1-5])$/) : null;

    const rec = {
      nick: rawNick,
      tier,
      label: tier ? tier.toUpperCase() : null,
      retired,
      restricted,
      tierGroup: m ? Number(m[1]) : null,
      peak,
      peakLabel: peak ? peak.toUpperCase() : null,
      rank: typeof p.rank === 'number' ? p.rank : null,
      overallScore: typeof p.overallScore === 'number' ? p.overallScore : null
    };
    byLower.set(rawNick.toLowerCase(), rec);
    list.push(rec);
  }

  list.sort((a, b) => {
    if (a.retired !== b.retired) return a.retired ? 1 : -1;
    const ak = (a.retired || a.restricted) && a.tier ? a.tier.slice(1) : a.tier;
    const bk = (b.retired || b.restricted) && b.tier ? b.tier.slice(1) : b.tier;
    const ai = orderMap.has(ak) ? orderMap.get(ak) : 999;
    const bi = orderMap.has(bk) ? orderMap.get(bk) : 999;
    return ai !== bi ? ai - bi : (a.rank || 999999) - (b.rank || 999999);
  });

  return { byLower, list, meta: { total_netherpot_players: list.length } };
}

async function getIndex() {
  const now = Date.now();
  if (indexCache && now < indexExpiresAt) return indexCache;
  if (inflight) return inflight;
  if (now < failedUntil) { if (indexCache) return indexCache; throw new Error('upstream_backoff'); }

  inflight = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 22000);
    try {
      const headers = { 'User-Agent': USER_AGENT, 'Accept': 'application/json' };
      if (lastEtag) headers['If-None-Match'] = lastEtag;

      const res = await fetch(MYTIERS_URL, { method: 'GET', headers, redirect: 'error', signal: ctrl.signal });
      if (res.status === 304 && indexCache) {
        indexExpiresAt = Date.now() + CACHE_TTL_MS;
        return indexCache;
      }
      if (!res.ok) throw new Error(`MyTiers HTTP ${res.status}`);

      const json = await res.json();
      if (!Array.isArray(json?.players)) throw new Error('Invalid MyTiers payload');

      const etag = res.headers.get('etag');
      if (etag) lastEtag = etag;

      indexCache = buildIndex(json.players);
      indexExpiresAt = Date.now() + CACHE_TTL_MS;
      return indexCache;
    } catch (err) {
      failedUntil = Date.now() + 30000;
      if (indexCache) return indexCache;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  })();

  try { return await inflight; } finally { inflight = null; }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const q = (req.query && typeof req.query === 'object') ? req.query : Object.fromEntries(new URL(req.url || '/', 'http://localhost').searchParams.entries());
    const index = await getIndex();
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=1800');

    if (typeof q.nick === 'string' && q.nick.trim()) {
      const n = q.nick.trim().toLowerCase();
      const player = /^[a-z0-9_]{3,16}$/.test(n) ? (index.byLower.get(n) || null) : null;
      return res.status(200).json({ ok: true, kit: 'netherpot', player, meta: index.meta });
    }
    if (typeof q.nicks === 'string' && q.nicks.trim()) {
      const players = Object.create(null);
      for (const raw of q.nicks.slice(0, 2000).split(',').slice(0, 100)) {
        const n = raw.trim().toLowerCase();
        if (/^[a-z0-9_]{3,16}$/.test(n)) players[n] = index.byLower.get(n) || null;
      }
      return res.status(200).json({ ok: true, kit: 'netherpot', players, meta: index.meta });
    }
    const tf = typeof q.tier === 'string' ? q.tier.trim().toLowerCase() : '';
    const limit = Math.min(50, Math.max(1, Number(q.limit) || 50));
    const filtered = tf ? index.list.filter(p => p.tier === tf) : index.list;
    return res.status(200).json({ ok: true, kit: 'netherpot', players: filtered.slice(0, limit), total_matched: filtered.length, meta: index.meta });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ ok: false, error: 'Failed to fetch MyTiers data' });
  }
}
