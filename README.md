# News Worldwide
A simple news portal (based on Adobe EDS) that fetches and displays news articles from NewsAPI.org. It uses [proxy](https://github.com/danijelbasic/news-api-proxy) (a Cloudflare Worker) in the background for fetching the news articles.

## Environments
- Preview: https://main--news-worldwide--danijelbasic.aem.page/
- Live: https://main--news-worldwide--danijelbasic.aem.live/
- Content: https://da.live/#/danijelbasic/news-worldwide

## Features
- **Interactive toolbar:** Switch categories (`Technology`, `Business`, `Science`, `Health`, `Sports`, `Entertainment`, `General`) and change page size (`4`, `8`, `12`, `16` articles).
- **Built-in pagination:** Previous/Next navigation with total page and article counts.
- **Responsive optimized images:** Renders `400w`, `600w`, and `800w` WebP `srcset` thumbnails with eager loading for the first row, lazy loading below the fold, and an inline SVG fallback when an article lacks an image.
- **Zero-dependency configuration:** Reads the Worker URL automatically from `http://127.0.0.1:8787` on `localhost` and from `/placeholders.json` (`newsApiEndpoint`) on `.aem.page` / `.aem.live`.

---

## Setup

### 1. Configure `placeholders`
In your EDS content source (Google Drive, SharePoint, or Document Authoring), add `newsApiEndpoint` to your root **`placeholders`** sheet and publish it:

| Key | Text |
| :--- | :--- |
| `newsApiEndpoint` | `https://news-api-worker.newsapi-org-proxy.workers.dev` |

### 2. Authoring the Block
Insert a **`News Feed`** table into any document. All configuration rows are optional:

| News Feed | |
| :--- | :--- |
| **category** | `technology` |
| **categories** | `technology, business, science, sports` |
| **limit** | `8` |
| **endpoint** | *(optional URL override)* |

*(Inserting an empty 1-row `News Feed` table uses the defaults: `technology`, `8` articles per page.)*

---

## Local Development & Linting

```bash
# Install dependencies and turn on the Git hooks
npm install

# Start local EDS dev server (http://localhost:3000)
aem up

# Run ESLint & Stylelint checks before pushing
npm run lint
```

### Git hooks
Changes to `main` go through a pull request. The hooks in `.githooks/` block direct commits and pushes to `main`. `npm install` turns them on; to do it by hand, run:

```bash
git config core.hooksPath .githooks
```

Claude Code has its own hook in `.claude/hooks/`, set up in `.claude/settings.json`. It stops Claude from committing or pushing to `main` and from skipping the Git hooks with `--no-verify`. It needs no setup.
