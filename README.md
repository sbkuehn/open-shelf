# Open Shelf

A small site that finds free, legal versions of articles and research papers. Live at [openshelf.wrongroadsworthtaking.com](https://openshelf.wrongroadsworthtaking.com). The old address, openshelf.sbkuehn.com, redirects there.

**Author:** Shannon Eldridge-Kuehn
**Date:** December 18, 2026

## What you can type

| Input | What comes back |
|---|---|
| A question or topic in plain words | Free articles and open access papers |
| A paper title or DOI | The paper, with a free copy when one is on record |
| A link to a news article | Free coverage of the same topic from other outlets |
| A link to a subscription outlet | The same coverage, plus ways to read the original: library passes, republished copies, and gift links |

Quotes rank an exact phrase higher, and a minus sign leaves a word out. Phrases like "recent" or "since 2023" limit results by date. Filters cover type, date, and sort order, and every search has a link you can bookmark or share. Open Shelf does not bypass paywalls.

## Where results come from

- **Recent news:** headline feeds from 85 outlets that do not usually charge readers
- **News archives:** full archive search at 20 outlets, including ProPublica, KFF Health News, and CalMatters
- **The Guardian:** full archive, with a free key
- **More articles:** links shared on Hacker News
- **Papers:** OpenAlex, Europe PMC, arXiv, the Directory of Open Access Journals, HAL, and CORE (with a free key)

The full outlet list is in `sources.js` and at the bottom of the page. When OpenAlex has no free copy of a paper, the page checks Europe PMC, arXiv, and CORE for the same one.

The site does not save searches. Searches do go to the services listed above.

## Files

| File | Purpose |
|---|---|
| `site/index.html`, `site/style.css` | The page and its styles |
| `site/app.js` | Reads the search, asks every source, then ranks and displays results |
| `site/_headers` | Security headers, including the list of services the page may contact |
| `worker.js` | The API for sources a browser cannot call directly |
| `sources.js` | Every news feed and archive, in groups |
| `worker.test.js` | Automated tests |
| `wrangler.toml` | Cloudflare Workers settings |

## API

| Route | Returns |
|---|---|
| `/api/news?g=0&q=` | Recent headlines from one feed group |
| `/api/archive?g=0&q=&from=` | Archive results from one outlet group |
| `/api/guardian?q=&from=` | Guardian articles |
| `/api/core?q=&from=` | Papers from university repositories |
| `/api/arxiv?q=` | arXiv preprints |
| `/api/sources` | The outlet list shown on the page |
| `/api/health` | Source counts, and whether each key is set |

## Optional keys

The site works without keys. Adding two free ones turns on more sources:

| Secret | Where to get a key |
|---|---|
| `GUARDIAN_API_KEY` | [Guardian Open Platform](https://open-platform.theguardian.com/access/) |
| `CORE_API_KEY` | [CORE API](https://core.ac.uk/services/api) |

In Cloudflare, open the Worker, then **Settings > Variables and Secrets**, and add each one as type **Secret**. Do not use type **Text**: the next deploy erases Text variables that are not in `wrangler.toml`, and that file is public. For local work, put them in a `.dev.vars` file, which git ignores. Never commit a key.

## Run and test locally

```bash
node --test
npx wrangler dev
```

## Deploy

Pushing to `main` runs the tests and publishes the site. A failing test stops the deploy. Other branches run the tests and upload a version without a public preview address. To publish by hand:

```bash
npx wrangler login
npx wrangler deploy
```

If you fork the project, change `name` in `wrangler.toml`, the site address in the `User-Agent` line of `worker.js`, and the addresses in `site/index.html`.

## How the search stays on the free plan

Cloudflare's free plan allows 50 outgoing requests per function call. Feeds and archives are split into groups, and the page calls the groups side by side, so each one gets its own allowance. Answers are cached, and each visitor is limited to 300 API calls a minute.

## Common changes

- **Add or remove a news source:** edit `sources.js`. The page picks up the new list on its own. Keep each feed group under 35 feeds. If you add a group, update the group numbers in `site/app.js`. A test catches a mismatch.
- **Add an archive:** the outlet needs an open WordPress search at `/wp-json/wp/v2/posts`. Check the outlet's `robots.txt` first.
- **Mark an outlet as subscription only:** add the domain to `PAID` in `site/app.js`.

## Good to know

- Paywall detection is a list of domains, not a live check, and some entries will go out of date.
- OpenAlex limits searches without a key to a daily allowance per visitor.
- NPR and other outlets allow feed use for personal, noncommercial purposes. Check each outlet's terms before using the project any other way.

## License

[MIT](LICENSE). The license covers the code in this repo. Articles and papers belong to their publishers and authors.
