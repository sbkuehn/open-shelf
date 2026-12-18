# Open Shelf

A tiny site that finds free, legal versions of articles and research papers. Live at [free.sbkuehn.com](https://free.sbkuehn.com).

**Author:** Shannon Eldridge-Kuehn
**Date:** December 18, 2026

## What you can type

| Input | What comes back |
|---|---|
| A question or topic in plain words | Free articles and open access papers |
| A paper title or DOI | The paper, with a free copy when one is on record |
| A link to a news article | Free coverage of the same topic from other outlets |
| A link to a subscription outlet | The same coverage, plus ways to read the original: library passes, republished copies, and gift links |

Phrases like "recent" or "since 2023" limit results by date. Open Shelf does not bypass paywalls.

## Where results come from

- **News:** public headline feeds from NPR, BBC News, The Guardian, PBS News, and Ars Technica
- **More articles:** links shared on Hacker News, through the Algolia search API
- **Papers:** OpenAlex, filtered to open access

No API keys are needed, and the page does not store what visitors type. Searches do go to the services listed above.

## Files

| File | Purpose |
|---|---|
| `site/index.html` | The whole page: markup, styles, and search logic |
| `site/_worker.js` | The news search at `/api/news`, which reads and caches the headline feeds |
| `site/_routes.json` | Sends only `/api/*` to the function, so page loads stay static |
| `wrangler.toml` | Cloudflare Pages settings |

## Run locally

```bash
npx wrangler pages dev
```

## Deploy to Cloudflare Pages

```bash
npx wrangler login
npx wrangler pages deploy --branch main
```

Deploying with `--branch preview` creates a preview link and leaves the live site alone. If you fork the project, change `name` in `wrangler.toml` and the site address in the `User-Agent` line of `site/_worker.js`.

## Common changes

- **Add or remove a news source:** edit `FEEDS` in `site/_worker.js`, then update the footer in `site/index.html`.
- **Mark an outlet as subscription only:** add the domain to `PAID` in `site/index.html`.

## Good to know

- Headline feeds cover recent stories only. Older topics rely on Hacker News links.
- Paywall detection is a list of domains, not a live check, and some entries will go out of date.
- OpenAlex limits searches without a key to a daily allowance per visitor.
- NPR and other outlets allow feed use for personal, non-commercial purposes. Check each outlet's terms before using the project any other way.
