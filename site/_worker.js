// Open Shelf news search. Reads public headline feeds and returns matching
// headlines with their source and a link. No article text leaves this function.
const FEEDS = {
  'NPR': ['1001', '1019', '1006', '1007', '1128', '1014'].map(n => 'https://feeds.npr.org/' + n + '/rss.xml'),
  'BBC News': ['', 'world/', 'technology/', 'business/', 'science_and_environment/', 'health/'].map(s => 'https://feeds.bbci.co.uk/news/' + s + 'rss.xml'),
  'The Guardian': ['world', 'us-news', 'technology', 'business', 'science', 'environment'].map(s => 'https://www.theguardian.com/' + s + '/rss'),
  'PBS News': ['https://www.pbs.org/newshour/feeds/rss/headlines'],
  'Ars Technica': ['https://feeds.arstechnica.com/arstechnica/index']
};
const CACHE_KEY = 'https://open-shelf.internal/headlines-v1';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => {
  if (n) return NAMED[n.toLowerCase()] ?? m;
  const code = h ? parseInt(h, 16) : +d;
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
function tag(xml, name) {
  const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>'));
  if (!m) return '';
  const body = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decode(decode(body).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
const norm = s => ' ' + (s.toLowerCase().match(/[\p{L}\d]+/gu) || []).join(' ') + ' ';

export function parseFeed(xml, source) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).map(item => {
    const url = tag(item, 'link').replace(/[?&](at_medium|at_campaign|utm_\w+)=[^&]*/g, '');
    return { title: tag(item, 'title'), url, source, date: Date.parse(tag(item, 'pubDate')) || 0, about: norm(tag(item, 'description').slice(0, 300)) };
  }).filter(i => i.title && /^https?:\/\//.test(i.url));
}

async function headlines(ctx) {
  const cache = caches.default;
  const hit = await cache.match(CACHE_KEY);
  if (hit) return hit.json();
  const jobs = Object.entries(FEEDS).flatMap(([source, urls]) => urls.map(async url => {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'OpenShelf/1.0 (+https://free.sbkuehn.com)' },
      signal: AbortSignal.timeout(6000),
      cf: { cacheTtl: 900, cacheEverything: true }
    });
    if (!r.ok) throw new Error(source + ' HTTP ' + r.status);
    return parseFeed(await r.text(), source);
  }));
  const done = await Promise.allSettled(jobs);
  const seen = new Set();
  const items = done.flatMap(d => d.value || []).filter(i => !seen.has(i.url) && seen.add(i.url));
  const data = { items, failed: done.filter(d => d.reason).map(d => String(d.reason.message || d.reason)) };
  // Keep the parsed list for 15 minutes, or only one minute if feeds were down.
  const ttl = items.length && data.failed.length < 5 ? 900 : 60;
  ctx.waitUntil(cache.put(CACHE_KEY, Response.json(data, { headers: { 'Cache-Control': 'public, max-age=' + ttl } })));
  return data;
}

// Short words must match whole. Longer words match from their start, so "rate" finds "rates".
const matcher = w => w.length <= 3 ? ' ' + w + ' ' : ' ' + w.replace(/s$/, '');
export function search(items, q) {
  const words = [...new Set(norm(q).trim().split(' ').filter(Boolean))].slice(0, 8).map(matcher);
  if (!words.length) return [];
  const need = Math.max(Math.min(2, words.length), Math.ceil(words.length / 2));
  return items.map(i => {
    const title = norm(i.title);
    let found = 0, score = 0;
    for (const w of words) {
      if (title.includes(w)) { found++; score += 2; } else if (i.about.includes(w)) { found++; score += 1; }
    }
    return { i, found, score };
  }).filter(x => x.found >= need && x.score > x.found)
    .sort((a, b) => b.score - a.score || b.i.date - a.i.date)
    .slice(0, 6)
    .map(({ i }) => ({ title: i.title, url: i.url, source: i.source, date: i.date }));
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/news') return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    const q = (url.searchParams.get('q') || '').slice(0, 200);
    const { items, failed } = await headlines(ctx);
    const status = items.length ? 200 : 503;
    return Response.json({ results: search(items, q), searched: items.length, failed: failed.length }, {
      status, headers: { 'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store', 'X-Content-Type-Options': 'nosniff' }
    });
  }
};
