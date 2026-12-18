// Run with: node --test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { parseFeed, search, matcher } from './worker.js';
import { FEED_GROUPS, FEED_GROUP_NAMES, ARCHIVE_GROUPS } from './sources.js';

const RSS = '<rss><channel><title>C</title><item><title><![CDATA[Fed holds interest rates &amp; waits]]></title><link>https://a.org/1?utm_source=x</link><pubDate>Thu, 17 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;The Federal Reserve met&lt;/p&gt;</description></item><item><title>Bad</title><link>javascript:alert(1)</link></item></channel></rss>';
const ATOM = '<feed><entry><title type="html">Tom &#39;n&#39; Jerry</title><link rel="edit" href="https://no"/><link rel="alternate" href="https://b.org/2?a=1&amp;b=2"/><published>2026-12-18T01:00:00Z</published></entry></feed>';

let store, calls, upstream;
beforeEach(() => {
  store = new Map(); calls = [];
  upstream = () => new Response(RSS);
  globalThis.caches = { default: { match: async k => store.get(String(k))?.clone(), put: async (k, r) => void store.set(String(k), r) } };
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return upstream(String(url), init); };
});
const waits = [];
const get = async (path, env = {}, init = {}) => {
  const r = await worker.fetch(new Request('https://x.dev' + path, init), { ASSETS: { fetch: async () => new Response('page') }, ...env }, { waitUntil: p => waits.push(p) });
  await Promise.all(waits.splice(0));
  const text = await r.text();
  return { status: r.status, headers: r.headers, text, json: text.startsWith('{') ? JSON.parse(text) : null };
};

test('reads RSS, drops unsafe links and tracking', () => {
  const items = parseFeed(RSS, 'S');
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Fed holds interest rates & waits');
  assert.equal(items[0].url, 'https://a.org/1');
});
test('reads Atom and picks the right link', () => {
  const [item] = parseFeed(ATOM, 'S');
  assert.equal(item.title, "Tom 'n' Jerry");
  assert.equal(item.url, 'https://b.org/2?a=1&b=2');
});
test('short words match whole and longer words match by stem', () => {
  assert.equal(matcher('ai'), ' ai ');
  assert.ok(' interest rating '.includes(matcher('rates').slice(0, 4)));
  assert.equal(matcher('taxes'), ' taxe');
});
test('search needs a title match and reports sources that are down', () => {
  const line = [' fed holds rates ', ' reserve bank ', 'Fed holds rates', 'https://a.org', 'S', '5'].join('\t');
  assert.equal(search('X, Y\n' + line, 'fed rates').results.length, 1);
  assert.equal(search('\n' + line, 'reserve bank').results.length, 0);
  assert.deepEqual(search('X, Y\n' + line, 'zzz').down, ['X', 'Y']);
});
test('groups stay under the free plan limit and names line up', () => {
  assert.equal(FEED_GROUPS.length, FEED_GROUP_NAMES.length);
  for (const g of FEED_GROUPS) assert.ok(Object.values(g).flat().length < 35);
  for (const g of ARCHIVE_GROUPS) assert.ok(Object.keys(g).length < 20);
  for (const u of FEED_GROUPS.flatMap(g => Object.values(g).flat())) assert.match(u, /^https:\/\//);
});
test('the page asks for every group', () => {
  const app = readFileSync(new URL('./site/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes('...[' + FEED_GROUPS.map((_, i) => i).join(', ') + '].map(g => q => api(\'news\''));
  assert.ok(app.includes('...[' + ARCHIVE_GROUPS.map((_, i) => i).join(', ') + '].map(g => q => api(\'archive\''));
});
test('news answers, then uses its cache', async () => {
  const first = await get('/api/news?g=4&q=interest+rates');
  assert.equal(first.status, 200);
  assert.equal(first.json.results.length, 1);
  const n = calls.length;
  await get('/api/news?g=4&q=federal+rates');
  assert.equal(calls.length, n);
});
test('news returns 503 when every feed is down', async () => {
  upstream = () => new Response('', { status: 500 });
  assert.equal((await get('/api/news?g=0&q=x')).status, 503);
});
test('archive filters weak titles, passes the date, and survives a failing outlet', async () => {
  upstream = url => url.includes('propublica') ? new Response('', { status: 500 })
    : Response.json([{ title: { rendered: 'Drinking water &#8216;crisis&#8217;' }, link: 'https://o.org/1', date_gmt: '2024-01-02T03:04:05' }, { title: { rendered: 'Unrelated' }, link: 'https://o.org/2', date_gmt: '2024-01-02T03:04:05' }]);
  const r = await get('/api/archive?g=0&q=drinking+water&from=2024-01-01');
  assert.equal(r.json.results.length, Object.keys(ARCHIVE_GROUPS[0]).length - 1);
  assert.equal(r.json.results[0].title, 'Drinking water \u2018crisis\u2019');
  assert.deepEqual(r.json.down, ['ProPublica']);
  assert.ok(calls[0].url.includes('after=2024-01-01'));
  assert.equal(store.size, 0, 'partial answers are not kept');
});
test('keyed sources stay quiet without a key and never expose one', async () => {
  assert.equal((await get('/api/guardian?q=water')).json.off, true);
  assert.equal((await get('/api/core?q=water')).json.off, true);
  assert.equal(calls.length, 0);
  const env = { GUARDIAN_API_KEY: 'sekret-g', CORE_API_KEY: 'sekret-c' };
  upstream = url => url.includes('guardianapis') ? Response.json({ response: { results: [{ type: 'article', webTitle: 'Water', webUrl: 'https://www.theguardian.com/1', webPublicationDate: '2001-05-05T00:00:00Z' }] } })
    : Response.json({ results: [{ title: 'Water', downloadUrl: 'https://core.ac.uk/download/1.pdf', yearPublished: 2020 }, { title: 'No link' }] });
  const g = await get('/api/guardian?q=water', env), c = await get('/api/core?q=water', env);
  assert.equal(g.json.results.length, 1);
  assert.equal(c.json.results.length, 1);
  assert.equal(calls.find(x => x.url.includes('core.ac.uk')).init.headers.Authorization, 'Bearer sekret-c');
  const health = await get('/api/health', env);
  assert.ok(health.json.guardian && health.json.core);
  for (const r of [g, c, health, await get('/api/sources', env)]) assert.ok(!r.text.includes('sekret'));
});
test('a failing source returns a clean error', async () => {
  upstream = () => { throw new Error('https://content.guardianapis.com/?api-key=sekret'); };
  const log = console.error; console.error = () => {};
  const r = await get('/api/arxiv?q=water');
  console.error = log;
  assert.equal(r.status, 502);
  assert.ok(!r.text.includes('sekret'));
});
test('bad requests are turned away', async () => {
  assert.equal((await get('/api/news?g=9&q=x')).status, 404);
  assert.equal((await get('/api/archive?g=constructor&q=x')).status, 404);
  assert.equal((await get('/api/nope')).status, 404);
  assert.equal((await get('/api/news?q=x', {}, { method: 'POST' })).status, 405);
  assert.equal((await get('/api/news?q=x', { LIMITER: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal((await get('/')).text, 'page');
});
