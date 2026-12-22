import createArticleCard from './article-card.js';
import createPagination from './pagination.js';
import createToolbar from './toolbar.js';

const CATEGORIES = [
  'technology',
  'business',
  'science',
  'health',
  'sports',
  'entertainment',
  'general',
];

const DEFAULT_PAGE_SIZE = '8';
const REQUEST_TIMEOUT = 10000;

async function getPlaceholders(prefix = 'default') {
  window.placeholders = window.placeholders || {};
  if (!window.placeholders[prefix]) {
    window.placeholders[prefix] = fetch('/placeholders.json')
      .then((resp) => (resp.ok ? resp.json() : { data: [] }))
      .then((json) => {
        const map = {};
        (json.data || []).forEach(({ Key, Text }) => {
          if (Key) {
            const camelKey = Key.trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
            map[camelKey] = Text;
            map[Key.trim()] = Text;
          }
        });
        return map;
      })
      .catch(() => ({}));
  }
  return window.placeholders[prefix];
}

function readBlockConfig(block) {
  const config = {};
  [...block.children].forEach((row) => {
    const [keyCell, valCell] = row.children;
    if (keyCell && valCell) {
      const key = keyCell.textContent.trim().toLowerCase();
      config[key] = valCell.textContent.trim();
    }
  });
  return config;
}

function createErrorMessage(onRetry) {
  const status = document.createElement('div');
  status.className = 'news-status error';

  const message = document.createElement('p');
  message.textContent = 'Unable to load news right now.';

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'news-page-btn';
  retryBtn.textContent = 'Try again';
  retryBtn.addEventListener('click', onRetry);

  status.append(message, retryBtn);
  return status;
}

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const placeholders = await getPlaceholders();
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const baseUrl = config.endpoint || (isLocal ? 'http://127.0.0.1:8787' : placeholders.newsApiEndpoint);

  if (!baseUrl) {
    block.innerHTML = '<p class="news-status error">Missing newsApiEndpoint placeholder.</p>';
    return;
  }

  const allowedCategories = config.categories
    ? config.categories.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean)
    : CATEGORIES;

  const state = {
    category: (config.category || allowedCategories[0] || 'technology').toLowerCase(),
    limit: String(config.limit || DEFAULT_PAGE_SIZE),
    page: 1,
  };

  const resultsContainer = document.createElement('div');
  resultsContainer.className = 'news-results';
  resultsContainer.tabIndex = -1;
  resultsContainer.setAttribute('role', 'region');
  resultsContainer.setAttribute('aria-label', 'News articles');

  // stays in the DOM while results are replaced, so screen readers announce every change
  const announcer = document.createElement('p');
  announcer.className = 'news-announcer';
  announcer.setAttribute('role', 'status');

  let activeRequest;

  async function loadArticles() {
    // a newer selection replaces any request still in flight
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const timeout = setTimeout(() => request.abort(), REQUEST_TIMEOUT);

    // the focused paging or retry button is about to be replaced, so keep focus in the results
    if (resultsContainer.contains(document.activeElement)) {
      resultsContainer.focus({ preventScroll: true });
    }
    resultsContainer.setAttribute('aria-busy', 'true');
    resultsContainer.innerHTML = '<p class="news-status">Loading headlines...</p>';
    announcer.textContent = 'Loading headlines...';

    try {
      const endpoint = new URL(baseUrl);
      if (state.category) endpoint.searchParams.set('category', state.category);
      if (state.limit) endpoint.searchParams.set('pageSize', state.limit);
      endpoint.searchParams.set('page', String(state.page));

      const response = await fetch(endpoint.toString(), { signal: request.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const {
        articles = [],
        totalResults = articles.length,
        page = state.page,
        totalPages = 1,
      } = await response.json();
      if (activeRequest !== request) return;

      if (!articles.length) {
        resultsContainer.innerHTML = '<p class="news-status">No articles found for this selection.</p>';
        announcer.textContent = 'No articles found for this selection.';
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'news-grid';
      grid.dataset.limit = state.limit;
      articles.forEach((article, idx) => {
        grid.append(createArticleCard(article, idx, state.limit, state.category));
      });

      const pagination = createPagination(page, totalPages, totalResults, (newPage) => {
        state.page = newPage;
        loadArticles();
        block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      resultsContainer.replaceChildren(grid, pagination);
      announcer.textContent = `Page ${page} of ${totalPages} loaded (${totalResults} articles)`;
    } catch {
      // superseded requests are aborted on purpose, so only the latest one reports errors
      if (activeRequest === request) {
        resultsContainer.replaceChildren(createErrorMessage(loadArticles));
        announcer.textContent = 'Unable to load news right now.';
      }
    } finally {
      clearTimeout(timeout);
      if (activeRequest === request) resultsContainer.removeAttribute('aria-busy');
    }
  }

  const toolbar = createToolbar(state, allowedCategories, loadArticles);
  block.replaceChildren(toolbar, announcer, resultsContainer);
  // not awaited: EDS keeps the section hidden until decorate() resolves
  loadArticles();
}
