// Open Shelf search functions.
// /api/news?g=0..4&q=  matches headlines from public feeds. Only titles, sources, and links are returned.
// /api/arxiv?q=        searches arXiv, which browsers cannot call directly.
//
// The free Cloudflare plan allows 50 outgoing requests per call. Feeds are split into groups that the
// page calls side by side, so each group gets its own allowance. Keep every group under 35 feeds.
const bbc = s => 'https://feeds.bbci.co.uk/news/' + s + 'rss.xml';
const guardian = s => 'https://www.theguardian.com/' + s + '/rss';
const npr = n => 'https://feeds.npr.org/' + n + '/rss.xml';
export const GROUPS = [
  { // World
    'BBC News': [bbc(''), bbc('world/'), bbc('technology/'), bbc('business/'), bbc('science_and_environment/'), bbc('health/')],
    'The Guardian': [guardian('world'), guardian('us-news'), guardian('technology'), guardian('business'), guardian('science')],
    'Al Jazeera': 'https://www.aljazeera.com/xml/rss/all.xml',
    'DW': 'https://rss.dw.com/rdf/rss-en-all',
    'France 24': 'https://www.france24.com/en/rss',
    'Euronews': 'https://www.euronews.com/rss',
    'Sky News': 'https://feeds.skynews.com/feeds/rss/world.xml',
    'The Independent': 'https://www.independent.co.uk/news/world/rss',
    'RTE': 'https://www.rte.ie/feeds/rss/?index=/news/',
    'ABC Australia': 'https://www.abc.net.au/news/feed/51120/rss.xml',
    'RNZ': 'https://www.rnz.co.nz/rss/national.xml',
    'CNA': 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml',
    'Japan Today': 'https://japantoday.com/feed',
    'Middle East Eye': 'https://www.middleeasteye.net/rss',
    'Kyiv Independent': 'https://kyivindependent.com/news-archive/rss/',
    'RFE/RL': 'https://www.rferl.org/api/',
    'Global News': 'https://globalnews.ca/feed/',
    'UN News': 'https://news.un.org/feed/subscribe/en/news/all/rss.xml'
  },
  { // United States
    'NPR': [npr(1001), npr(1019), npr(1006), npr(1007), npr(1128)],
    'PBS News': 'https://www.pbs.org/newshour/feeds/rss/headlines',
    'CBS News': 'https://www.cbsnews.com/latest/rss/main',
    'ABC News': 'https://abcnews.go.com/abcnews/topstories',
    'NBC News': 'https://feeds.nbcnews.com/nbcnews/public/news',
    'Fox News': 'https://moxie.foxnews.com/google-publisher/latest.xml',
    'CNBC': 'https://www.cnbc.com/id/100003114/device/rss/rss.html',
    'Axios': 'https://api.axios.com/feed/',
    'The Hill': 'https://thehill.com/news/feed/',
    'Roll Call': 'https://rollcall.com/feed/',
    'Washington Examiner': 'https://www.washingtonexaminer.com/feed/',
    'Reason': 'https://reason.com/latest/feed/',
    'Mother Jones': 'https://www.motherjones.com/feed/',
    'Texas Tribune': 'https://www.texastribune.org/feeds/main/',
    'CalMatters': 'https://calmatters.org/feed/',
    'Chalkbeat': 'https://www.chalkbeat.org/arc/outboundfeeds/rss/'
  },
  { // Investigations, health, climate, and analysis
    'ProPublica': 'https://www.propublica.org/feeds/propublica/main',
    'The Conversation': 'https://theconversation.com/us/articles.atom',
    'The Marshall Project': 'https://www.themarshallproject.org/rss/recent.rss',
    'The 19th': 'https://19thnews.org/feed/',
    'KFF Health News': 'https://kffhealthnews.org/feed/',
    'Inside Climate News': 'https://insideclimatenews.org/feed/',
    'Grist': 'https://grist.org/feed/',
    'Carbon Brief': 'https://www.carbonbrief.org/feed/',
    'Yale E360': 'https://e360.yale.edu/feed.xml',
    'Canary Media': 'https://www.canarymedia.com/rss.rss',
    'Electrek': 'https://electrek.co/feed/',
    'Mongabay': 'https://news.mongabay.com/feed/',
    'Undark': 'https://undark.org/feed/',
    'Global Voices': 'https://globalvoices.org/feed/',
    'Rest of World': 'https://restofworld.org/feed/latest/',
    'The New Humanitarian': 'https://www.thenewhumanitarian.org/rss/all.xml',
    'Big Think': 'https://bigthink.com/feed/'
  },
  { // Technology, cloud, and security
    'Ars Technica': 'https://feeds.arstechnica.com/arstechnica/index',
    'The Register': 'https://www.theregister.com/headlines.atom',
    'TechCrunch': 'https://techcrunch.com/feed/',
    'Engadget': 'https://www.engadget.com/rss.xml',
    'ZDNET': 'https://www.zdnet.com/news/rss.xml',
    'TechRadar': 'https://www.techradar.com/feeds.xml',
    "Tom's Hardware": 'https://www.tomshardware.com/feeds/all',
    '9to5Mac': 'https://9to5mac.com/feed/',
    'InfoQ': 'https://feed.infoq.com/',
    'The New Stack': 'https://thenewstack.io/feed/',
    'Data Center Knowledge': 'https://www.datacenterknowledge.com/rss.xml',
    'AWS News Blog': 'https://aws.amazon.com/blogs/aws/feed/',
    'Azure Blog': 'https://azure.microsoft.com/en-us/blog/feed/',
    'Google Cloud Blog': 'https://cloudblog.withgoogle.com/rss/',
    'CyberScoop': 'https://cyberscoop.com/feed/',
    'Krebs on Security': 'https://krebsonsecurity.com/feed/',
    'Dark Reading': 'https://www.darkreading.com/rss.xml',
    'SecurityWeek': 'https://www.securityweek.com/feed/',
    'The Hacker News': 'https://feeds.feedburner.com/TheHackersNews',
    'The Record': 'https://therecord.media/feed',
    'Help Net Security': 'https://www.helpnetsecurity.com/feed/'
  },
  { // Science
    'ScienceDaily': 'https://www.sciencedaily.com/rss/all.xml',
    'Phys.org': 'https://phys.org/rss-feed/',
    'Tech Xplore': 'https://techxplore.com/rss-feed/',
    'Medical Xpress': 'https://medicalxpress.com/rss-feed/',
    'Science News': 'https://www.sciencenews.org/feed',
    'Live Science': 'https://www.livescience.com/feeds/all',
    'Space.com': 'https://www.space.com/feeds/all',
    'NASA': 'https://www.nasa.gov/feed/',
    'Eos': 'https://eos.org/feed',
    'Quanta Magazine': 'https://api.quantamagazine.org/feed/',
    'Knowable Magazine': 'https://knowablemagazine.org/rss',
    'IEEE Spectrum': 'https://spectrum.ieee.org/feeds/feed.rss',
    'MIT News': 'https://news.mit.edu/rss/feed'
  }
];
const AGENT = { 'User-Agent': 'OpenShelf/1.1 (+https://free.sbkuehn.com)' };
const PER_FEED = 30;
const MAX_BYTES = 150000;

// ---------- feed parsing: plain string searches, since some feeds carry full articles ----------
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => {
  if (n) return NAMED[n.toLowerCase()] ?? m;
  const code = h ? parseInt(h, 16) : +d;
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
const isTag = (s, at, len) => /[\s>\/]/.test(s[at + len] || '');
function field(item, name, max = 600) {
  const start = item.indexOf('<' + name);
  if (start < 0 || !isTag(item, start, name.length + 1)) return '';
  const from = item.indexOf('>', start) + 1;
  const to = item.indexOf('</' + name, from);
  if (!from || to < 0) return '';
  const text = item.slice(from, Math.min(to, from + max)).replace('<![CDATA[', '').replace(']]>', '');
  return decode(decode(text).replace(/<[^>]*(>|$)/g, ' ')).replace(/\s+/g, ' ').trim();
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
const norm = s => ' ' + (s.toLowerCase().match(/[\p{L}\d]+/gu) || []).join(' ') + ' ';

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

// Each story is cached as one line: title words, summary words, title, link, source, date.
async function stories(g, ctx) {
  const cache = caches.default;
  const key = 'https://open-shelf.internal/stories-v3-' + g;
  const hit = await cache.match(key);
  if (hit) return hit.text();
  const down = [];
  const jobs = Object.entries(GROUPS[g]).flatMap(([source, urls]) => [urls].flat().map(async url => {
    try {
      const r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 900, cacheEverything: true } });
      const items = r.ok ? parseFeed(await readStart(r), source) : [];
      if (!items.length) down.push(source);
      return items;
    } catch { down.push(source); return []; }
  }));
  const seen = new Set();
  const lines = (await Promise.all(jobs)).flat().filter(i => !seen.has(i.url) && seen.add(i.url))
    .map(i => [norm(i.title), i.about, i.title, i.url, i.source, i.date].map(v => String(v).replace(/[\t\n\r]/g, ' ')).join('\t'));
  const text = [down.join(', '), ...lines].join('\n');
  // Keep the list for 15 minutes, or only one minute if many feeds were down.
  const ttl = lines.length && down.length < jobs.length / 3 ? 900 : 60;
  ctx.waitUntil(cache.put(key, new Response(text, { headers: { 'Cache-Control': 'public, max-age=' + ttl } })));
  return text;
}

// Short words must match whole. Longer words match from their start, so "rate" finds "rates".
const matcher = w => w.length <= 3 ? ' ' + w + ' ' : ' ' + w.replace(/s$/, '');
const wordsOf = q => [...new Set(norm(q).trim().split(' ').filter(Boolean))].slice(0, 8);
export function search(text, q) {
  const [down, ...lines] = text.split('\n');
  const words = wordsOf(q).map(matcher);
  const need = Math.max(Math.min(2, words.length), Math.ceil(words.length / 2));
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
    if (hits < need || score === hits) continue;
    const [title, url, source, date] = line.slice(b + 1).split('\t');
    found.push({ title, url, source, date: +date, score });
  }
  const perSource = {};
  return {
    results: found.sort((x, y) => y.score - x.score || y.date - x.date)
      .filter(r => (perSource[r.source] = (perSource[r.source] || 0) + 1) <= 3).slice(0, 12),
    searched: lines.length, down
  };
}

// With exact=1 the words must appear together as a title. Otherwise every word must appear in the abstract.
async function arxiv(q, exact) {
  const words = exact ? norm(q).trim().split(' ').slice(0, 30) : wordsOf(q);
  if (!words[0]) return [];
  const query = exact ? 'ti:"' + words.join(' ') + '"' : words.map(w => 'abs:' + w).join(' AND ');
  const r = await fetch('https://export.arxiv.org/api/query?' + new URLSearchParams({ search_query: query, max_results: 6, sortBy: 'relevance' }), {
    headers: AGENT, signal: AbortSignal.timeout(10000), cf: { cacheTtl: 86400, cacheEverything: true }
  });
  if (!r.ok) throw new Error('arXiv HTTP ' + r.status);
  return parseFeed(await r.text(), 'arXiv', 6).map(i => ({
    title: i.title, year: i.date ? new Date(i.date).getUTCFullYear() : '', url: i.url.replace(/^http:/, 'https:').replace('/abs/', '/pdf/')
  }));
}

const reply = (data, status = 200, maxAge = 300) => Response.json(data, {
  status, headers: { 'Cache-Control': status === 200 ? 'public, max-age=' + maxAge : 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    const q = (url.searchParams.get('q') || '').slice(0, 300);
    if (url.pathname === '/api/news') {
      const g = url.searchParams.get('g') || '0';
      if (!/^\d$/.test(g) || !GROUPS[g]) return reply({ error: 'Unknown group' }, 404);
      const data = search(await stories(g, ctx), q);
      return reply(data, data.searched ? 200 : 503);
    }
    if (url.pathname === '/api/arxiv') {
      try { return reply({ results: await arxiv(q, url.searchParams.get('exact') === '1') }, 200, 3600); }
      catch { return reply({ results: [] }, 502); }
    }
    return reply({ error: 'Not found' }, 404);
  }
};
