// Open Shelf: finds free, legal versions of articles and papers.
const $ = id => document.getElementById(id);
const out = $('out');
// Earlier versions saved an email here. Nothing is saved now.
try { localStorage.removeItem('email'); } catch {}

// ---------- small DOM helpers (text only, never innerHTML) ----------
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function link(text, href) {
  const a = el('a', text);
  if (/^https?:\/\//i.test(href)) a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
// Titles sometimes carry HTML tags or entities, so reduce them to plain text.
const plain = t => new DOMParser().parseFromString(t || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
const norm = t => plain(t).toLowerCase().match(/[\p{L}\d]+/gu)?.join(' ') || '';

// ---------- work out what was pasted ----------
function findDoi(s) {
  let t = s;
  try { t = decodeURIComponent(s); } catch {}
  const m = t.match(/10\.\d{4,9}\/[^\s"<>?#&]+/);
  if (m) {
    let d = m[0].replace(/\/(full|pdf|epdf|abstract|meta|html)$/i, '').replace(/\.pdf$/i, '').replace(/[.,;:]+$/, '');
    // Drop a trailing ")" only when the DOI has no matching "(".
    while (d.endsWith(')') && d.split(')').length > d.split('(').length) d = d.slice(0, -1);
    return d;
  }
  const nature = t.match(/nature\.com\/articles\/([a-z0-9-]+)/i);
  if (nature && !/^d41586/i.test(nature[1])) return '10.1038/' + nature[1];
  const arxiv = t.match(/arxiv\.org\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5})/i);
  if (arxiv) return '10.48550/arXiv.' + arxiv[1];
  return null;
}
function asUrl(s) {
  if (/\s/.test(s)) return null;
  try { return new URL(/^https?:\/\//i.test(s) ? s : /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/|$)/i.test(s) ? 'https://' + s : 'x'); }
  catch { return null; }
}
// Turn the wordiest part of a URL path into search words.
function slugWords(url) {
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch {}
  const best = path.split('/')
    .map(p => p.replace(/\.\w{2,5}$/, '').split(/[-_+]+/).filter(w => /^[\p{L}\d]+$/u.test(w) && !/^(?=.*\d)([a-z\d]{6,}|(?=.*[a-f])[a-f\d]{4,})$/i.test(w)))
    .sort((a, b) => b.length - a.length)[0] || [];
  return best.length >= 3 ? best.slice(0, 12).join(' ') : '';
}

// ---------- turn a sentence into search words ----------
const FILLER = new Set(('a an the and or of to in on for with about by from at as is are was were be been being do does did can could should would will may might ' +
  'how what why when where which who whom whose that these those this it its i im me my we our us you your they their he she ' +
  'find show give get search look looking need want help tell explain please let know learn read reading write written ' +
  'paper papers article articles news story stories research study studies coverage report reports post posts blog blogs ' +
  'something anything some any best good free there has have had into than then also way ways thing things really just more most').split(' '));
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
function parsePrompt(raw) {
  let s = raw.toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[\u201c\u201d]/g, '"');
  let from = '';
  s = s.replace(/\b(since|after|from)\s+((?:19|20)\d\d)\b/, (_, w, y) => { from = (+y + (w === 'after' ? 1 : 0)) + '-01-01'; return ' '; });
  s = s.replace(/\b(today|this week|past week|last week)\b/g, () => { from = from || daysAgo(7); return ' '; });
  s = s.replace(/\b(this month|past month|last month)\b/g, () => { from = from || daysAgo(31); return ' '; });
  s = s.replace(/\b(recent|recently|latest|newest|this year|past year|last year)\b/g, () => { from = from || daysAgo(365); return ' '; });
  // "exact phrases" rank higher, and -word leaves a word out.
  const phrases = [...s.matchAll(/"([^"]+)"/g)].map(m => (m[1].match(/[\p{L}\d]+/gu) || []).join(' ')).filter(Boolean);
  const without = [...s.matchAll(/(?:^|\s)-([\p{L}\d]{2,})/gu)].map(m => m[1]);
  s = s.replace(/(^|\s)-[\p{L}\d]{2,}/gu, ' ');
  const all = s.match(/[\p{L}\d]+[+#]*/gu) || [];
  const kept = all.filter(w => !FILLER.has(w));
  return {
    words: [...new Set(kept.length ? kept : all)].slice(0, 8), phrases, without, from,
    papersFirst: /\b(papers?|stud(y|ies)|research|journals?)\b/i.test(raw) && !/\b(articles?|news|stor(y|ies))\b/i.test(raw)
  };
}
const isPrompt = s => /\?\s*$/.test(s) ||
  /^(find|show|give|get|search|look|i|im|i'm|what|how|why|when|where|who|which|are|is|do|does|can|should|please|tell|explain|recent|latest|papers?|articles?|news|stories|research)\b/i.test(s);

// ---------- ranking ----------
function matcher(w) {
  if (w.length <= 3) return ' ' + w + ' ';
  const stem = w.replace(/(?:ies|ing|es|ed|s)$/, '');
  return ' ' + (stem.length >= 4 ? stem : w.replace(/s$/, ''));
}
// Mostly how well the title matches, then a nudge for newer work and for a source's own top results.
function score(item, query, at) {
  const t = ' ' + norm(item.title) + ' ';
  const hits = query.words.filter(w => t.includes(matcher(w))).length;
  const phrase = query.phrases.some(p => t.includes(' ' + p + ' ')) || (query.words.length > 1 && t.includes(' ' + query.words.join(' ') + ' '));
  const years = item.time ? Math.max(0, (Date.now() - item.time) / 31536e6) : 5;
  return { hits, value: hits / query.words.length * 10 + (phrase ? 3 : 0) + 2 / (1 + years) + 1 / (1 + at) };
}
function rank(items, query, sort) {
  const seen = new Set();
  let list = items.filter(i => i.title && /^https?:\/\//i.test(i.url))
    .filter(i => { const t = ' ' + norm(i.title) + ' '; return !query.without.some(w => t.includes(' ' + w)); })
    .filter(i => !query.from || !i.time || i.time >= Date.parse(query.from))
    .map(i => ({ i, ...score(i, query, i.at) }))
    .sort((a, b) => b.value - a.value)
    .filter(({ i }) => {
      const keys = [norm(i.title), i.url.split(/[?#]/)[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), i.doi].filter(Boolean);
      if (keys.some(k => seen.has(k))) return false;
      keys.forEach(k => seen.add(k));
      return true;
    });
  // Some databases match on full text. Drop results whose title shares no search words, unless little else turned up.
  const strong = list.filter(x => x.hits);
  if (strong.length >= 5) list = strong;
  if (sort !== 'match') {
    // Newest first is the default. Keep titles that match most of the words, so a new but unrelated story never leads.
    const most = Math.max(Math.min(2, query.words.length), Math.ceil(query.words.length / 2));
    const close = list.filter(x => x.hits >= most);
    if (close.length >= 5) list = close;
    const when = x => Math.min(x.i.time || 0, Date.now());
    list.sort((a, b) => when(b) - when(a));
  }
  return list.map(x => x.i);
}

// ---------- sources ----------
async function getJson(url, timeout = 15000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 429 ? 'limit' : 'HTTP ' + r.status);
  return r.json();
}
const api = (name, params) => getJson('/api/' + name + '?' + new URLSearchParams(params)).then(j => j?.results || []);
const ofYear = y => y ? Date.UTC(+y, 6, 1) : 0;
const FIELDS = 'doi,display_name,publication_year,publication_date,best_oa_location,primary_location';
const openAlex = (path, params) => getJson('https://api.openalex.org/works' + path + '?' + new URLSearchParams({ select: FIELDS, ...params }));
const bareDoi = d => (d || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').toLowerCase();

function fromWork(w) {
  const best = w.best_oa_location;
  return {
    title: plain(w.display_name), year: w.publication_year, time: Date.parse(w.publication_date) || ofYear(w.publication_year), doi: bareDoi(w.doi),
    source: plain((best || w.primary_location)?.source?.display_name),
    url: best?.pdf_url || best?.landing_page_url || '',
    version: { acceptedVersion: 'accepted manuscript', submittedVersion: 'preprint' }[best?.version] || ''
  };
}
async function europePmc(query, from) {
  const free = '(OPEN_ACCESS:y OR HAS_FREE_FULLTEXT:y)' + (from ? ' AND FIRST_PDATE:[' + from + ' TO 2100-01-01]' : '');
  const j = await getJson('https://www.ebi.ac.uk/europepmc/webservices/rest/search?' + new URLSearchParams({ query: query + ' AND ' + free, format: 'json', pageSize: 15, resultType: 'lite' }));
  return (j?.resultList?.result || []).filter(x => x.pmcid || x.source === 'PPR').map(x => {
    const page = x.pmcid ? 'https://europepmc.org/articles/' + x.pmcid : 'https://europepmc.org/article/PPR/' + x.id;
    return {
      title: plain(x.title).replace(/\.$/, ''), year: x.pubYear, time: Date.parse(x.firstPublicationDate) || ofYear(x.pubYear), doi: bareDoi(x.doi),
      source: x.journalTitle || 'Europe PMC', url: x.pmcid && x.hasPDF === 'Y' ? page + '?pdf=render' : page, version: x.source === 'PPR' ? 'preprint' : ''
    };
  });
}
const arxiv = (q, exact) => api('arxiv', { q, ...(exact ? { exact: 1 } : {}) }).then(list => list.map(x => ({ ...x, time: ofYear(x.year), source: 'arXiv', version: 'preprint' })));

// Each source returns a list of { title, url, source, time }. The page fills in as they answer.
const ARTICLE_SOURCES = [
  ...[0, 1, 2, 3, 4].map(g => q => api('news', { g, q: q.text })),
  ...[0, 1].map(g => q => api('archive', { g, q: q.text, from: q.from })),
  q => api('guardian', { q: q.text, from: q.from }),
  q => hackerNews(q)
];
const PAPER_SOURCES = [
  async q => {
    const filter = 'is_oa:true,is_retracted:false,type:article|preprint|review|conference-paper|book-chapter' + (q.from ? ',from_publication_date:' + q.from : '');
    return ((await openAlex('', { search: q.text, filter, per_page: 25 }))?.results || []).map(fromWork);
  },
  q => europePmc('TITLE_ABS:(' + q.words.map(w => w.replace(/[+#]/g, '')).join(' AND ') + ')', q.from),
  q => arxiv(q.text),
  async q => ((await getJson('https://doaj.org/api/search/articles/' + encodeURIComponent('bibjson.title:(' + q.words.map(w => w.replace(/[+#]/g, '')).join(' AND ') + ')') + '?pageSize=15'))?.results || [])
    .map(x => x.bibjson).filter(b => b.link?.[0]?.url)
    .map(b => ({ title: plain(b.title), year: b.year, time: ofYear(b.year), doi: bareDoi(b.identifier?.find(i => i.type === 'doi')?.id), source: plain(b.journal?.title), url: b.link[0].url })),
  async q => ((await getJson('https://api.archives-ouvertes.fr/search/?' + new URLSearchParams({ q: 'title_t:(' + q.words.map(w => w.replace(/[+#]/g, '')).join(' AND ') + ')', fl: 'title_s,fileMain_s,producedDateY_i,doiId_s', fq: 'submitType_s:file', rows: 10, wt: 'json' })))?.response?.docs || [])
    .filter(d => d.fileMain_s).map(d => ({ title: plain(d.title_s?.[0]), year: d.producedDateY_i, time: ofYear(d.producedDateY_i), doi: bareDoi(d.doiId_s), source: 'HAL', url: d.fileMain_s })),
  q => api('core', { q: q.text, from: q.from }).then(list => list.map(x => ({ ...x, doi: bareDoi(x.doi), time: ofYear(x.year) })))
];

// Outlets that usually ask for a subscription, with the length of a typical library pass where one is common.
const PAID = {
  'nytimes.com': ['The New York Times', '24 to 72 hours'], 'wsj.com': ['The Wall Street Journal', '3 days'], 'washingtonpost.com': ['The Washington Post', '7 days'],
  'bloomberg.com': ['Bloomberg'], 'ft.com': ['Financial Times'], 'economist.com': ['The Economist'], 'newyorker.com': ['The New Yorker'],
  'theatlantic.com': ['The Atlantic'], 'wired.com': ['Wired'], 'businessinsider.com': ['Business Insider'], 'telegraph.co.uk': ['The Telegraph'],
  'thetimes.com': ['The Times'], 'thetimes.co.uk': ['The Times'], 'latimes.com': ['Los Angeles Times'], 'bostonglobe.com': ['The Boston Globe'],
  'chicagotribune.com': ['Chicago Tribune'], 'sfchronicle.com': ['San Francisco Chronicle'], 'seattletimes.com': ['The Seattle Times'],
  'theinformation.com': ['The Information'], 'hbr.org': ['Harvard Business Review'], 'foreignpolicy.com': ['Foreign Policy'],
  'foreignaffairs.com': ['Foreign Affairs'], 'barrons.com': ["Barron's"], 'seekingalpha.com': ['Seeking Alpha'], 'nikkei.com': ['Nikkei'],
  'scmp.com': ['South China Morning Post'], 'technologyreview.com': ['MIT Technology Review'], 'newscientist.com': ['New Scientist'],
  'scientificamerican.com': ['Scientific American'], 'reuters.com': ['Reuters'], 'fortune.com': ['Fortune'], 'forbes.com': ['Forbes'],
  'medium.com': ['Medium'], 'stratechery.com': ['Stratechery'], 'vanityfair.com': ['Vanity Fair'], 'nymag.com': ['New York Magazine'],
  'vulture.com': ['Vulture'], 'haaretz.com': ['Haaretz'], 'spiegel.de': ['Der Spiegel'], 'lemonde.fr': ['Le Monde'],
  'startribune.com': ['The Minnesota Star Tribune'], 'inquirer.com': ['The Philadelphia Inquirer'], 'dallasnews.com': ['The Dallas Morning News'],
  'houstonchronicle.com': ['Houston Chronicle'], 'denverpost.com': ['The Denver Post'], 'mercurynews.com': ['The Mercury News'], 'ajc.com': ['The Atlanta Journal-Constitution'],
  'theathletic.com': ['The Athletic'], 'statnews.com': ['STAT'], 'nationalgeographic.com': ['National Geographic'], 'newsweek.com': ['Newsweek'], 'fastcompany.com': ['Fast Company'],
  'nature.com': ['Nature'], 'science.org': ['Science'], 'jamanetwork.com': ['JAMA'], 'nejm.org': ['The New England Journal of Medicine']
};
// Not articles.
const OTHER = 'github.com youtube.com youtu.be twitter.com x.com reddit.com archive.is archive.ph archive.today'.split(' ');
const within = (host, d) => host === d || host.endsWith('.' + d);
const paidOutlet = host => PAID[Object.keys(PAID).find(d => within(host, d))];
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
async function hackerNews(q) {
  const base = { tags: 'story', hitsPerPage: 40, restrictSearchableAttributes: 'title' };
  if (q.from) base.numericFilters = 'created_at_i>' + Date.parse(q.from) / 1000;
  const ask = async extra => (await getJson('https://hn.algolia.com/api/v1/search?' + new URLSearchParams({ query: q.text, ...base, ...extra })))?.hits || [];
  const usable = hits => hits.filter(h => h.url && !/^(show|ask|tell|launch) hn\b/i.test(h.title));
  let hits = usable(await ask({}));
  // Long prompts rarely match word for word, so loosen the match and keep titles that share at least two words.
  if (hits.length < 4) {
    hits = hits.concat(usable(await ask({ optionalWords: q.text })).filter(h => {
      const t = ' ' + norm(h.title) + ' ';
      return q.words.filter(w => t.includes(matcher(w))).length >= Math.min(2, q.words.length);
    }));
  }
  return hits.map(h => ({ title: h.title, url: h.url, source: hostOf(h.url), date: Date.parse(h.created_at) }));
}

// When OpenAlex has no free copy, check the other databases for the same paper.
async function freeCopy(paper) {
  if (paper.url) return paper;
  const t = norm(paper.title);
  const sets = await Promise.allSettled([
    paper.doi ? europePmc('DOI:"' + paper.doi.replace(/"/g, '') + '"') : [],
    t ? arxiv(t, true).then(list => list.filter(x => norm(x.title) === t)) : [],
    t ? api('core', { q: t }).then(list => list.filter(x => norm(x.title) === t)) : []
  ]);
  const copy = sets.flatMap(x => x.value || [])[0];
  return copy ? { ...copy, ...paper, title: paper.title || copy.title, url: copy.url, version: copy.version, source: copy.source } : paper;
}
async function exactTitle(title) {
  const t = norm(title);
  const found = (await openAlex('', { filter: 'title.search:' + t, per_page: 5 }))?.results || [];
  const work = found.find(w => norm(w.display_name) === t);
  return work ? freeCopy(fromWork(work)) : null;
}

// ---------- results ----------
function paperCard(p) {
  const c = el('div', '', 'card');
  c.append(el('div', p.title || p.doi, 'title'));
  const meta = [p.source, p.year].filter(Boolean).join(', ');
  if (meta) c.append(el('p', meta, 'soft'));
  const line = el('p');
  if (p.url) {
    const isPdf = /\.pdf\b|\/pdf\b|pdf=|\/document$/i.test(p.url);
    line.append(el('span', 'Free copy: ', 'free'), link(isPdf ? 'open the PDF' : 'open the page', p.url));
    if (p.version) line.append(' (' + p.version + ')');
  } else {
    line.append('No free copy found in the databases checked. ');
    if (p.doi) line.append(link('Publisher page', 'https://doi.org/' + encodeURI(p.doi)));
  }
  c.append(line);
  return c;
}
function articleCard(a) {
  const c = el('div', '', 'card');
  const t = el('div', '', 'title');
  t.append(link(a.title, a.url));
  const when = a.time ? new Date(a.time).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
  c.append(t, el('p', [a.source, when].filter(Boolean).join(', '), 'soft'));
  return c;
}
// For a pasted link to a subscription outlet: ways to read that exact article.
function readThisArticle(url, [name, pass], words) {
  const google = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
  const c = el('div', '', 'card');
  const ul = el('ul');
  const item = (...parts) => { const li = el('li'); li.append(...parts); ul.append(li); };
  c.append(el('div', name + ' usually needs a subscription', 'title'));
  item('With a library card: ', link('find a library near you that offers ' + name, google('public library card free digital access "' + name + '" near me')),
    pass ? '. Passes often last ' + pass + ' and can be renewed.' : '. Availability varies by library.');
  if (words) item('Republished elsewhere: ', link('look for this story on Yahoo or MSN', google(words + ' (site:yahoo.com OR site:msn.com)')), ', which carry some partner stories for free.');
  item('From a subscriber: some outlets let subscribers send a gift link that opens the full article.');
  item('Have access already? ', link('Open the original', url.href));
  c.append(ul);
  out.append(el('h2', 'Read this article'), c);
}
function moreLinks(q, papers) {
  const e = encodeURIComponent(q);
  const ul = el('ul');
  const items = [
    ['AP News', 'https://apnews.com/search?q=' + e],
    ['NPR', 'https://www.npr.org/search/?query=' + e],
    ['BBC', 'https://www.bbc.co.uk/search?q=' + e],
    ['Google News', 'https://news.google.com/search?q=' + e, 'includes some paywalled outlets'],
    ...(papers ? [['Google Scholar', 'https://scholar.google.com/scholar?q=' + e, 'check "All versions" under a result'],
      ['Semantic Scholar', 'https://www.semanticscholar.org/search?q=' + e],
      ['CORE', 'https://core.ac.uk/search?q=' + e, 'university repositories']] : []),
    ['PressReader', 'https://www.pressreader.com/search?query=' + e, 'newspapers, free with many library cards']
  ];
  for (const [text, href, note] of items) {
    const li = el('li');
    li.append(link(text, href));
    if (note) li.append(' ', el('span', note, 'soft'));
    ul.append(li);
  }
  out.append(el('h2', 'Keep looking'), ul);
}

// A section asks its sources side by side and redraws as each one answers.
const PAGE = 10;
function section(heading, sources, query, card, sort, onProgress, hide = () => false) {
  const box = el('section');
  const body = el('div');
  const items = [];
  let shown = PAGE, done = 0, failed = 0, limited = false;
  box.append(el('h2', heading), body);
  const draw = () => {
    const list = rank(items, query, sort).filter(i => !hide(i));
    const focused = body.contains(document.activeElement) ? document.activeElement.href : null;
    body.replaceChildren(...list.slice(0, shown).map(card));
    if (list.length > shown) {
      const more = el('button', 'Show ' + Math.min(PAGE, list.length - shown) + ' more', 'quiet');
      more.type = 'button';
      more.addEventListener('click', () => {
        const next = shown;
        shown += PAGE;
        draw();
        body.children[next]?.querySelector('a')?.focus();
      });
      body.append(more);
    }
    if (focused) [...body.querySelectorAll('a')].find(a => a.href === focused)?.focus();
    if (!list.length) {
      body.append(el('p', done < sources.length ? 'Looking...'
        : limited ? 'You have reached a search limit for now. Try again later.'
        : failed === sources.length ? 'The search did not respond. Try again in a minute.'
        : 'Nothing free matched. Try fewer or simpler words' + (query.from ? ', or a longer time range.' : '.'), 'soft'));
    }
  };
  draw();
  const all = sources.map(source => source(query).then(list => {
    items.push(...list.map((x, at) => ({ ...x, title: plain(x.title), time: x.time || x.date || 0, at })));
  }, e => { failed++; limited = limited || e.message === 'limit'; }).finally(() => { if (box.isConnected) { done++; draw(); onProgress(); } }));
  return { box, finished: Promise.all(all), redraw: draw };
}

// ---------- main flow ----------
let run = 0;
const say = text => { $('status').textContent = text; };
async function search(raw) {
  const mine = ++run;
  const current = () => mine === run;
  const show = $('show').value, sort = $('sort').value;
  out.replaceChildren();
  say('');

  const doi = findDoi(raw);
  if (doi) {
    say('Looking up the paper...');
    const id = doi.match(/^10\.48550\/arxiv\.(.+)/i)?.[1];
    let card;
    try {
      const work = id ? null : await openAlex('/doi:' + encodeURIComponent(doi), {});
      card = paperCard(id ? { title: 'arXiv ' + id, source: 'arXiv', url: 'https://arxiv.org/pdf/' + id, version: 'preprint' }
        : await freeCopy({ ...(work ? fromWork(work) : {}), doi: doi.toLowerCase() }));
    } catch { card = el('p', 'The lookup did not respond. Try again in a minute.'); }
    if (!current()) return;
    out.append(el('h2', 'Paper'), card);
    say('');
    return;
  }

  const url = asUrl(raw);
  const slug = url && slugWords(url);
  const paid = url && paidOutlet(hostOf(url.href));
  if (paid) readThisArticle(url, paid, slug);
  if (url && !slug) {
    out.append(el('h2', 'That link has no readable title'), el('p', 'Paste the headline to find free coverage of the same story.'));
    return;
  }
  const query = parsePrompt(slug || raw);
  const pick = +$('when').value;
  if (pick) query.from = daysAgo(pick);
  query.text = query.words.join(' ');
  if (!query.text) { out.append(el('p', 'Add a few words to search for.')); return; }

  const wantArticles = show !== 'papers', wantPapers = !url && show !== 'articles';
  const total = (wantArticles ? ARTICLE_SOURCES.length : 0) + (wantPapers ? PAPER_SOURCES.length : 0);
  let answered = 0;
  const about = 'Searching for: ' + query.text + (query.without.length ? ', without ' + query.without.join(', ') : '') + (query.from ? ', since ' + query.from : '');
  const summary = el('p', about, 'soft');
  out.append(summary);
  const progress = () => { if (current()) say(++answered < total ? 'Checked ' + answered + ' of ' + total + ' sources' : 'Done. Checked ' + total + ' sources.'); };
  say('Checking ' + total + ' sources');

  let match = null;
  const same = p => match && (norm(p.title) === norm(match.title) || (p.doi && p.doi === match.doi));
  const isUsable = a => { const h = hostOf(a.url); return paidOutlet(h) || OTHER.some(d => within(h, d)) || (url && a.url.split(/[?#]/)[0] === url.href.split(/[?#]/)[0]); };
  const articles = wantArticles && section(url ? 'Free coverage of the same topic' : 'Articles', ARTICLE_SOURCES, query, articleCard, sort, progress, isUsable);
  const papers = wantPapers && section('Papers', PAPER_SOURCES, query, paperCard, sort, progress, same);
  const boxes = [articles, papers].filter(Boolean);
  if (query.papersFirst) boxes.reverse();
  out.append(...boxes.map(b => b.box));

  if (wantPapers && !isPrompt(raw) && raw.split(/\s+/).length >= 3) {
    exactTitle(raw).then(p => {
      if (!p || !current()) return;
      match = p;
      summary.after(el('h2', 'Exact title match'), paperCard(p));
      papers.redraw();
    }, () => {});
  }
  await Promise.all(boxes.map(b => b.finished));
  if (current()) moreLinks(query.text, wantPapers);
}

// ---------- page wiring ----------
// The search lives after the # in the address, which browsers never send to a server.
const FILTERS = ['show', 'when', 'sort'];
function toHash() {
  const p = new URLSearchParams({ q: $('q').value.trim() });
  for (const f of FILTERS) if ($(f).selectedIndex) p.set(f, $(f).value);
  return '#' + p;
}
function fromHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  $('q').value = p.get('q') || '';
  for (const f of FILTERS) { $(f).value = p.get(f) || ''; if ($(f).selectedIndex < 0) $(f).selectedIndex = 0; }
  if ($('q').value) search($('q').value.trim());
  else { run++; out.replaceChildren(); say(''); }
}
function submit() {
  const raw = $('q').value.trim();
  if (!raw) return;
  const hash = toHash();
  if (hash !== location.hash) history.pushState(null, '', hash);
  search(raw);
}
$('form').addEventListener('submit', ev => { ev.preventDefault(); submit(); });
for (const f of FILTERS) $(f).addEventListener('change', submit);
// Enter searches, Shift+Enter adds a line.
$('q').addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); $('form').requestSubmit(); }
});
addEventListener('popstate', fromHash);

// The outlet list comes from the same file the search uses, so the two never disagree.
$('sources').addEventListener('toggle', async () => {
  const box = $('source-list');
  if (!$('sources').open || box.dataset.ready) return;
  try {
    const s = await getJson('/api/sources');
    const line = (name, list) => { const p = el('p'); p.append(el('strong', name + ': '), list.join(', ')); return p; };
    box.replaceChildren(...s.recent.map(g => line(g.name, g.outlets)), line('Full archives', s.archives), line('Papers', s.papers));
    box.dataset.ready = '1';
  } catch { box.textContent = 'The list did not load. Close and open this section to try again.'; }
});

// A link shared from an Android share menu arrives as ?url= or ?text=. Move it into the search box.
const shared = new URLSearchParams(location.search);
const given = shared.get('url') || shared.get('text')?.match(/https?:\/\/\S+/)?.[0] || shared.get('text') || shared.get('title');
if (given) history.replaceState(null, '', '/#' + new URLSearchParams({ q: given }));
fromHash();
