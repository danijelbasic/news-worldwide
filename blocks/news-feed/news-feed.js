const CATEGORIES = [
  'technology',
  'business',
  'science',
  'health',
  'sports',
  'entertainment',
  'general',
];

const COUNTRY_CODES = [
  'ae', 'ar', 'at', 'au', 'be', 'bg', 'br', 'ca', 'ch', 'cn',
  'co', 'cu', 'cz', 'de', 'eg', 'fr', 'gb', 'gr', 'hk', 'hu',
  'id', 'ie', 'il', 'in', 'it', 'jp', 'kr', 'lt', 'lv', 'ma',
  'mx', 'my', 'ng', 'nl', 'no', 'nz', 'ph', 'pl', 'pt', 'ro',
  'rs', 'ru', 'sa', 'se', 'sg', 'si', 'sk', 'th', 'tr', 'tw',
  'ua', 'us', 've', 'za',
];

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

const COUNTRIES = COUNTRY_CODES
.map((code) => ({
  code,
  label: regionNames.of(code.toUpperCase()) || code.toUpperCase(),
}))
.sort((a, b) => a.label.localeCompare(b.label));

const PAGE_SIZES = ['4', '8', '12', '16'];
const DEFAULT_PAGE_SIZE = '8';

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

function createArticleCard(article) {
  const card = document.createElement('article');
  card.className = 'news-card';

  if (article.image) {
    const img = document.createElement('img');
    img.src = article.image;
    img.alt = article.title || '';
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    card.append(img);
  }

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
  nav.setAttribute('role', 'tablist');

  allowedCategories.forEach((category) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'news-filter-btn';
    btn.dataset.category = category;
    btn.textContent = category.charAt(0).toUpperCase() + category.slice(1);
    const isActive = category === state.category;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));

    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      nav.querySelectorAll('.news-filter-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      state.category = category;
      state.page = 1;
      onUpdate();
    });

    nav.append(btn);
  });

  const controls = document.createElement('div');
  controls.className = 'news-controls';

  const countryOptions = COUNTRIES.map((c) => ({ value: c.code, label: c.label }));
  if (!countryOptions.some((c) => c.value === state.country)) {
    countryOptions.unshift({ value: state.country, label: state.country.toUpperCase() });
  }

  const sizeOptions = PAGE_SIZES.map((s) => ({ value: s, label: `${s} articles` }));
  if (!sizeOptions.some((s) => s.value === state.limit)) {
    sizeOptions.unshift({ value: state.limit, label: `${state.limit} articles` });
  }

  const countrySelect = createSelectControl(
    `news-country-${crypto.randomUUID()}`,
    'Country',
    countryOptions,
    state.country,
    (newCountry) => {
      state.country = newCountry;
      state.page = 1;
      onUpdate();
    },
  );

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

  controls.append(countrySelect, sizeSelect);
  toolbar.append(nav, controls);
  return toolbar;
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
    country: (config.country || 'us').toLowerCase(),
    limit: String(config.limit || DEFAULT_PAGE_SIZE),
    page: 1,
  };

  const resultsContainer = document.createElement('div');
  resultsContainer.className = 'news-results';

  async function loadArticles() {
    const endpoint = new URL(baseUrl);
    if (config.q) endpoint.searchParams.set('q', config.q);
    if (state.country) endpoint.searchParams.set('country', state.country);
    if (state.category) endpoint.searchParams.set('category', state.category);
    if (state.limit) endpoint.searchParams.set('pageSize', state.limit);
    endpoint.searchParams.set('page', String(state.page));

    resultsContainer.innerHTML = '<p class="news-status">Loading headlines...</p>';

    try {
      const response = await fetch(endpoint.toString());
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const {
        articles = [],
        totalResults = articles.length,
        page = state.page,
        totalPages = 1,
      } = await response.json();

      if (!articles.length) {
        resultsContainer.innerHTML = '<p class="news-status">No articles found for this selection.</p>';
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'news-grid';
      articles.forEach((article) => grid.append(createArticleCard(article)));

      const pagination = createPagination(page, totalPages, totalResults, (newPage) => {
        state.page = newPage;
        loadArticles();
        block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      resultsContainer.replaceChildren(grid, pagination);
    } catch {
      resultsContainer.innerHTML = '<p class="news-status error">Unable to load news right now.</p>';
    }
  }

  const toolbar = createToolbar(state, allowedCategories, loadArticles);
  block.replaceChildren(toolbar, resultsContainer);
  await loadArticles();
}
