// Open Shelf API. Returns titles, sources, dates, and links only, never article text.
//   /api/news?g=&q=     recent headlines from public feeds
//   /api/archive?g=&q=  full archives of outlets with a public search API
//   /api/guardian?q=    The Guardian's archive (needs GUARDIAN_API_KEY)
//   /api/core?q=        papers in university repositories (needs CORE_API_KEY)
//   /api/arxiv?q=       arXiv
//   /api/sources        the list of outlets, for the page footer
//   /api/health         a quick status check
import { FEED_GROUPS, FEED_GROUP_NAMES, ARCHIVE_GROUPS } from './sources.js';

const AGENT = { 'User-Agent': 'OpenShelf/2.0 (+https://openshelf.wrongroadsworthtaking.com)' };
const PER_FEED = 30;
const MAX_BYTES = 150000;
const MINUTE = 60, HOUR = 3600, DAY = 86400;

// ---------- text helpers ----------
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', ndash: '\u2013', hellip: '\u2026' };
const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => {
  if (n) return NAMED[n.toLowerCase()] ?? m;
  const code = h ? parseInt(h, 16) : +d;
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
const clean = s => decode(decode(String(s || '')).replace(/<[^>]*(>|$)/g, ' ')).replace(/\s+/g, ' ').trim();
const norm = s => ' ' + (s.toLowerCase().match(/[\p{L}\d]+/gu) || []).join(' ') + ' ';
const wordsOf = q => [...new Set(norm(q).trim().split(' ').filter(Boolean))].slice(0, 8);
// Short words must match whole. Longer words match from a simple stem, so "rates" and "rating" find "rate".
export function matcher(w) {
  if (w.length <= 3) return ' ' + w + ' ';
  const stem = w.replace(/(?:ies|ing|es|ed|s)$/, '');
  return ' ' + (stem.length >= 4 ? stem : w.replace(/s$/, ''));
}
const needed = n => Math.max(Math.min(2, n), Math.ceil(n / 2));

// ---------- feed parsing: plain string searches, since some feeds carry full articles ----------
const isTag = (s, at, len) => /[\s>\/]/.test(s[at + len] || '');
function field(item, name, max = 600) {
  const start = item.indexOf('<' + name);
  if (start < 0 || !isTag(item, start, name.length + 1)) return '';
  const from = item.indexOf('>', start) + 1;
  const to = item.indexOf('</' + name, from);
  if (!from || to < 0) return '';
  return clean(item.slice(from, Math.min(to, from + max)).replace('<![CDATA[', '').replace(']]>', ''));
}
function linkOf(item) {
  const plain = field(item, 'link');
  if (plain) return plain;
  for (let at = item.indexOf('<link'); at >= 0; at = item.indexOf('<link', at + 5)) {
    const tag = item.slice(at, item.indexOf('>', at));
    const href = tag.match(/href="([^"]+)"/);
    if (href && !/rel="(?!alternate)/.test(tag)) return decode(href[1]);
  }
  return '';
}
export function parseFeed(xml, source, max = PER_FEED) {
  const out = [];
  const name = xml.includes('<entry') ? 'entry' : 'item';
  for (let at = xml.indexOf('<' + name); at >= 0 && out.length < max; at = xml.indexOf('<' + name, at + 1)) {
    if (!isTag(xml, at, name.length + 1)) continue;
    const end = xml.indexOf('</' + name + '>', at);
    if (end < 0) break;
    const item = xml.slice(at, end);
    at = end;
    const title = field(item, 'title');
    const url = linkOf(item).replace(/[?&](at_medium|at_campaign|utm_\w+)=[^&#]*/g, '');
    if (!title || !/^https?:\/\//.test(url)) continue;
    const date = Date.parse(field(item, 'pubDate') || field(item, 'published') || field(item, 'dc:date') || field(item, 'updated')) || 0;
    out.push({ title, url, source, date, about: norm((field(item, 'description') || field(item, 'summary')).slice(0, 250)) });
  }
  return out;
}
// Newest stories come first, so the start of a very large feed is enough.
async function readStart(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '', size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel();
  return text;
}

// ---------- recent headlines ----------
// Each story is cached as one line: title words, summary words, title, link, source, date.
async function stories(g, ctx) {
  const key = 'https://open-shelf.internal/stories-v4-' + g;
  const hit = await caches.default.match(key);
  if (hit) return hit.text();
  const down = [];
  const jobs = Object.entries(FEED_GROUPS[g]).flatMap(([source, urls]) => [urls].flat().map(async url => {
    try {
      const r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 15 * MINUTE, cacheEverything: true } });
      const items = r.ok ? parseFeed(await readStart(r), source) : [];
      if (!items.length) down.push(source);
      return items;
    } catch { down.push(source); return []; }
  }));
  const seen = new Set();
  const lines = (await Promise.all(jobs)).flat().filter(i => !seen.has(i.url) && seen.add(i.url))
    .map(i => [norm(i.title), i.about, i.title, i.url, i.source, i.date].map(v => String(v).replace(/[\t\n\r]/g, ' ')).join('\t'));
  const text = [down.join(', '), ...lines].join('\n');
  if (down.length) console.warn(JSON.stringify({ event: 'feeds_down', group: g, down }));
  // Keep the list for 15 minutes, or only one minute if many feeds were down.
  const ttl = lines.length && down.length < jobs.length / 3 ? 15 * MINUTE : MINUTE;
  ctx.waitUntil(caches.default.put(key, new Response(text, { headers: { 'Cache-Control': 'public, max-age=' + ttl } })));
  return text;
}
export function search(text, q) {
  const [down, ...lines] = text.split('\n');
  const words = wordsOf(q).map(matcher);
  const found = [];
  if (words.length) for (const line of lines) {
    const a = line.indexOf('\t'), b = line.indexOf('\t', a + 1);
    let hits = 0, score = 0;
    for (const w of words) {
      const at = line.indexOf(w);
      if (at < 0 || at >= b) continue;
      hits++;
      score += at < a ? 2 : 1;
    }
    if (hits < needed(words.length) || score === hits) continue;
    const [title, url, source, date] = line.slice(b + 1).split('\t');
    found.push({ title, url, source, date: +date, score });
  }
  const perSource = {};
  return {
    results: found.sort((x, y) => y.score - x.score || y.date - x.date)
      .filter(r => (perSource[r.source] = (perSource[r.source] || 0) + 1) <= 4).slice(0, 25)
      .map(({ score, ...r }) => r),
    searched: lines.length, down: down ? down.split(', ') : []
  };
}

// ---------- archives and databases ----------
async function getJson(url, { headers = {}, ttl = 6 * HOUR, timeout = 8000 } = {}) {
  const r = await fetch(url, { headers: { ...AGENT, ...headers }, signal: AbortSignal.timeout(timeout), cf: { cacheTtlByStatus: { '200-299': ttl, '300-599': 0 }, cacheEverything: true } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function archive(g, q, from) {
  const words = wordsOf(q).map(matcher);
  if (!words.length) return { results: [], down: [] };
  const down = [];
  const sets = await Promise.all(Object.entries(ARCHIVE_GROUPS[g]).map(async ([source, host]) => {
    const params = new URLSearchParams({ search: wordsOf(q).join(' '), per_page: 6, orderby: 'relevance', _fields: 'title,link,date_gmt' });
    if (from) params.set('after', from + 'T00:00:00');
    try {
      const posts = await getJson('https://' + host + '/wp-json/wp/v2/posts?' + params);
      return posts.map(p => ({ title: clean(p.title?.rendered), url: p.link, source, date: Date.parse(p.date_gmt + 'Z') || 0 }))
        .filter(p => p.title && /^https:\/\//.test(p.url))
        .filter(p => { const t = norm(p.title); return words.filter(w => t.includes(w)).length >= Math.min(2, words.length); });
    } catch { down.push(source); return []; }
  }));
  if (down.length) console.warn(JSON.stringify({ event: 'archives_down', group: g, down }));
  return { results: sets.flat(), down };
}
async function guardian(q, from, env) {
  if (!env.GUARDIAN_API_KEY) return { results: [], off: true };
  const params = new URLSearchParams({ q: wordsOf(q).join(' AND '), 'page-size': 15, 'order-by': 'relevance', 'query-fields': 'headline,standfirst', 'api-key': env.GUARDIAN_API_KEY });
  if (from) params.set('from-date', from);
  const j = await getJson('https://content.guardianapis.com/search?' + params);
  return { results: (j.response?.results || []).filter(r => r.type === 'article').map(r => ({ title: clean(r.webTitle), url: r.webUrl, source: 'The Guardian', date: Date.parse(r.webPublicationDate) || 0 })) };
}
async function core(q, from, env) {
  if (!env.CORE_API_KEY) return { results: [], off: true };
  const words = wordsOf(q);
  const query = 'title:(' + words.join(' AND ') + ')' + (from ? ' AND yearPublished>=' + from.slice(0, 4) : '');
  const j = await getJson('https://api.core.ac.uk/v3/search/works?' + new URLSearchParams({ q: query, limit: 10 }), { headers: { Authorization: 'Bearer ' + env.CORE_API_KEY }, ttl: DAY, timeout: 12000 });
  return { results: (j.results || []).filter(r => r.title && /^https?:\/\//.test(r.downloadUrl || '')).map(r => ({ title: clean(r.title), year: r.yearPublished || '', doi: r.doi || null, url: r.downloadUrl.replace(/^http:\/\/arxiv/, 'https://arxiv'), source: clean(r.publisher) || 'CORE' })) };
}
// With exact=1 the words must appear together as a title. Otherwise every word must appear in the abstract.
async function arxiv(q, exact) {
  const words = exact ? norm(q).trim().split(' ').slice(0, 30) : wordsOf(q);
  if (!words[0]) return { results: [] };
  const query = exact ? 'ti:"' + words.join(' ') + '"' : words.map(w => 'abs:' + w).join(' AND ');
  const r = await fetch('https://export.arxiv.org/api/query?' + new URLSearchParams({ search_query: query, max_results: 10, sortBy: 'relevance' }), {
    headers: AGENT, signal: AbortSignal.timeout(10000), cf: { cacheTtl: DAY, cacheEverything: true }
  });
  if (!r.ok) throw new Error('arXiv HTTP ' + r.status);
  return { results: parseFeed(await r.text(), 'arXiv', 10).map(i => ({
    title: i.title, year: i.date ? new Date(i.date).getUTCFullYear() : '', url: i.url.replace(/^http:/, 'https:').replace('/abs/', '/pdf/')
  })) };
}

// ---------- routing ----------
const reply = (data, status = 200, maxAge = 0) => Response.json(data, {
  status, headers: { 'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' }
});
// Answers to the same question are reused instead of asking every source again. Failures are never kept.
async function remember(key, ttl, ctx, work) {
  const id = 'https://open-shelf.internal/answer-v1/' + encodeURIComponent(key);
  const hit = await caches.default.match(id);
  if (hit) return reply(await hit.json(), 200, 5 * MINUTE);
  const data = await work();
  if (!data.off && !data.down?.length) ctx.waitUntil(caches.default.put(id, Response.json(data, { headers: { 'Cache-Control': 'public, max-age=' + ttl } })));
  return reply(data, 200, data.off ? 0 : 5 * MINUTE);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return reply({ error: 'Method not allowed' }, 405);
    // Keep other websites from using this API as their own backend.
    if (request.headers.get('Sec-Fetch-Site') === 'cross-site' && request.headers.get('Sec-Fetch-Mode') !== 'navigate') return reply({ error: 'Not allowed' }, 403);
    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
      if (!success) return reply({ error: 'Too many searches. Wait a minute.' }, 429);
    }
    const q = (url.searchParams.get('q') || '').slice(0, 300);
    const g = url.searchParams.get('g') || '0';
    const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : '';
    const words = wordsOf(q).join(' ');
    try {
      switch (path) {
        case '/api/news': {
          if (!/^\d$/.test(g) || !FEED_GROUPS[g]) return reply({ error: 'Unknown group' }, 404);
          const data = search(await stories(g, ctx), q);
          return reply(data, data.searched ? 200 : 503, data.searched ? 5 * MINUTE : 0);
        }
        case '/api/archive':
          if (!/^\d$/.test(g) || !ARCHIVE_GROUPS[g]) return reply({ error: 'Unknown group' }, 404);
          return await remember(['archive', g, from, words].join('|'), 6 * HOUR, ctx, () => archive(g, q, from));
        case '/api/guardian':
          return await remember(['guardian', from, words].join('|'), 6 * HOUR, ctx, () => guardian(q, from, env));
        case '/api/core':
          return await remember(['core', from, words].join('|'), DAY, ctx, () => core(q, from, env));
        case '/api/arxiv': {
          const exact = url.searchParams.get('exact') === '1';
          return await remember(['arxiv', exact, exact ? norm(q).trim() : words].join('|'), DAY, ctx, () => arxiv(q, exact));
        }
        case '/api/sources':
          return reply({
            recent: FEED_GROUPS.map((group, i) => ({ name: FEED_GROUP_NAMES[i], outlets: Object.keys(group) })),
            archives: [...ARCHIVE_GROUPS.flatMap(group => Object.keys(group)), ...(env.GUARDIAN_API_KEY ? ['The Guardian'] : [])],
            papers: ['OpenAlex', 'Europe PMC', 'arXiv', 'Directory of Open Access Journals', 'HAL', ...(env.CORE_API_KEY ? ['CORE'] : [])]
          }, 200, HOUR);
        case '/api/health':
          return reply({ ok: true, feeds: FEED_GROUPS.length, archives: ARCHIVE_GROUPS.length, guardian: !!env.GUARDIAN_API_KEY, core: !!env.CORE_API_KEY });
        default:
          return reply({ error: 'Not found' }, 404);
      }
    } catch (e) {
      // Never log the request URL of a source: it can hold a key.
      console.error(JSON.stringify({ event: 'source_failed', path, message: String(e.message || e).slice(0, 120) }));
      return reply({ results: [], error: 'Source unavailable' }, 502);
    }
  }
};
