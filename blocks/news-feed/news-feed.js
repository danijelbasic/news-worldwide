const CATEGORIES = [
  'technology',
  'business',
  'science',
  'health',
  'sports',
  'entertainment',
  'general',
];

const CATEGORY_THEMES = {
  technology: ['#0f172a', '#1e3a8a'],
  business: ['#111827', '#1f2937'],
  science: ['#042f2e', '#115e59'],
  health: ['#064e3b', '#047857'],
  sports: ['#451a03', '#9a3412'],
  entertainment: ['#3b0764', '#6b21a8'],
  general: ['#1e293b', '#334155'],
};

const PAGE_SIZES = ['4', '8', '12', '16'];
const DEFAULT_PAGE_SIZE = '8';
const REQUEST_TIMEOUT = 10000;

function createFallbackCover(source = 'Top Story', category = 'general') {
  const [startColor, endColor] = CATEGORY_THEMES[category] || CATEGORY_THEMES.general;
  const label = (source || 'Top Story')
    .toUpperCase()
    .slice(0, 26)
    .replace(/[<>&"']/g, '');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" fill="none">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="800" y2="450" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${startColor}"/>
        <stop offset="100%" stop-color="${endColor}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#bg)"/>
    <circle cx="720" cy="70" r="180" fill="#ffffff" fill-opacity="0.04"/>
    <circle cx="90" cy="400" r="140" fill="#ffffff" fill-opacity="0.04"/>
    <rect x="364" y="138" width="72" height="58" rx="8" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3"/>
    <line x1="378" y1="156" x2="422" y2="156" stroke="#ffffff" stroke-opacity="0.65" stroke-width="3" stroke-linecap="round"/>
    <line x1="378" y1="168" x2="412" y2="168" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
    <line x1="378" y1="180" x2="402" y2="180" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>
    <text x="400" y="246" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="26" font-weight="700" letter-spacing="2">${label}</text>
    <text x="400" y="280" text-anchor="middle" fill="#ffffff" fill-opacity="0.65" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="500" letter-spacing="3">${category.toUpperCase()}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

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

function getImageSizes(limit) {
  /* 80 px = EDS section margin 2*24px and news-card margin 2*16px
  For mobile devices, Lighthouse uses 412px viewport width and DPR= 1.75.
  Without bringing EDS margins into the calculation: (412 - 32)*1.75 = 665px
  It means that Lighthouse will load the bigger image - 800px wide.
   */
  if (Number(limit) <= 4) {
    return '(max-width: 600px) calc(100vw - 80px), (max-width: 1200px) 48vw, 580px';
  }
  return '(max-width: 600px) calc(100vw - 80px), (max-width: 900px) 48vw, 285px';
}

function createArticleCard(article, index = 0, limit = '8', category = 'general') {
  const card = document.createElement('article');
  card.className = 'news-card';

  const fallbackUrl = createFallbackCover(article.source, category);
  const img = document.createElement('img');
  img.src = article.image || fallbackUrl;
  if (article.srcset) {
    img.srcset = article.srcset;
    img.sizes = getImageSizes(limit);
  }
  img.alt = article.title || 'News article thumbnail';
  /*
  Zero layout shift (CLS): Explicit width="800" and height="450" reserve
  the 16 / 9 box immediately before the image finishes downloading.
   */
  img.width = 800;
  img.height = 450;
  img.decoding = 'async';
  /*
   Browser-Level Loading Hint: the first row of visible cards loads eagerly,
   while below-the-fold cards decode asynchronously
  */
  img.loading = index < 4 ? 'eager' : 'lazy'; // load

  img.onerror = () => {
    img.onerror = null;
    /*
    Remove srcset, otherwise the browser keeps trying to load the broken
    srcset candidate even after swapping img.src to FALLBACK_IMAGE.
    */
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
    img.src = fallbackUrl;
    img.classList.add('is-fallback');
  };

  if (!article.image) {
    img.classList.add('is-fallback');
  }
  card.append(img);

  const meta = document.createElement('p');
  meta.className = 'news-meta';
  const date = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString()
    : '';
  meta.textContent = [article.source, date].filter(Boolean).join(' • ');

  const heading = document.createElement('h3');
  const link = document.createElement('a');
  link.href = article.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = article.title;
  link.title = article.title;
  heading.append(link);

  const summary = document.createElement('p');
  summary.className = 'news-summary';
  summary.textContent = article.description || '';

  card.append(meta, heading, summary);
  return card;
}

function createSelectControl(id, labelText, options, selectedValue, onChange) {
  const wrapper = document.createElement('label');
  wrapper.className = 'news-select-group';
  wrapper.htmlFor = id;

  const span = document.createElement('span');
  span.textContent = labelText;

  const select = document.createElement('select');
  select.id = id;
  select.className = 'news-select';

  options.forEach(({ value, label }) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    opt.selected = value === selectedValue;
    select.append(opt);
  });

  select.addEventListener('change', (e) => onChange(e.target.value));
  wrapper.append(span, select);
  return wrapper;
}

function createToolbar(state, allowedCategories, onUpdate) {
  const toolbar = document.createElement('div');
  toolbar.className = 'news-toolbar';

  const nav = document.createElement('div');
  nav.className = 'news-filters';
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'News categories');

  allowedCategories.forEach((category) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'news-filter-btn';
    btn.dataset.category = category;
    btn.textContent = category.charAt(0).toUpperCase() + category.slice(1);
    const isActive = category === state.category;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));

    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      nav.querySelectorAll('.news-filter-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      state.category = category;
      state.page = 1;
      onUpdate();
    });

    nav.append(btn);
  });

  const controls = document.createElement('div');
  controls.className = 'news-controls';

  const sizeOptions = PAGE_SIZES.map((s) => ({ value: s, label: `${s} articles` }));
  if (!sizeOptions.some((s) => s.value === state.limit)) {
    sizeOptions.unshift({ value: state.limit, label: `${state.limit} articles` });
  }

  const sizeSelect = createSelectControl(
    `news-limit-${crypto.randomUUID()}`,
    'Show',
    sizeOptions,
    state.limit,
    (newLimit) => {
      state.limit = newLimit;
      state.page = 1;
      onUpdate();
    },
  );

  controls.append(sizeSelect);
  toolbar.append(nav, controls);
  return toolbar;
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

function createPagination(page, totalPages, totalResults, onPageChange) {
  const nav = document.createElement('nav');
  nav.className = 'news-pagination';
  nav.setAttribute('aria-label', 'News pagination');

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'news-page-btn';
  prevBtn.textContent = '← Previous';
  prevBtn.disabled = page <= 1;
  prevBtn.addEventListener('click', () => onPageChange(page - 1));

  const info = document.createElement('span');
  info.className = 'news-page-info';
  info.textContent = `Page ${page} of ${totalPages} (${totalResults} articles)`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'news-page-btn';
  nextBtn.textContent = 'Next →';
  nextBtn.disabled = page >= totalPages;
  nextBtn.addEventListener('click', () => onPageChange(page + 1));

  nav.append(prevBtn, info, nextBtn);
  return nav;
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
