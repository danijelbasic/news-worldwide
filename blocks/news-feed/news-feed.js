const CATEGORIES = [
  'technology',
  'business',
  'science',
  'health',
  'sports',
  'entertainment',
  'general',
];

const COUNTRIES = [
  { code: 'us', label: 'United States' },
  { code: 'gb', label: 'United Kingdom' },
  { code: 'de', label: 'Germany' },
  { code: 'fr', label: 'France' },
  { code: 'ca', label: 'Canada' },
  { code: 'au', label: 'Australia' },
  { code: 'rs', label: 'Serbia' },
];

const PAGE_SIZES = ['3', '6', '9', '12'];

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

  // Category pills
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
      onUpdate();
    });

    nav.append(btn);
  });

  // Country & Page Size dropdowns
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
      onUpdate();
    },
  );

  controls.append(countrySelect, sizeSelect);
  toolbar.append(nav, controls);
  return toolbar;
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
    limit: String(config.limit || '6'),
  };

  const resultsContainer = document.createElement('div');
  resultsContainer.className = 'news-results';

  async function loadArticles() {
    const endpoint = new URL(baseUrl);
    if (config.q) endpoint.searchParams.set('q', config.q);
    if (state.country) endpoint.searchParams.set('country', state.country);
    if (state.category) endpoint.searchParams.set('category', state.category);
    if (state.limit) endpoint.searchParams.set('pageSize', state.limit);

    resultsContainer.innerHTML = '<p class="news-status">Loading headlines...</p>';

    try {
      const response = await fetch(endpoint.toString());
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const { articles = [] } = await response.json();
      if (!articles.length) {
        resultsContainer.innerHTML = '<p class="news-status">No articles found for this selection.</p>';
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'news-grid';
      articles.forEach((article) => grid.append(createArticleCard(article)));
      resultsContainer.replaceChildren(grid);
    } catch {
      resultsContainer.innerHTML = '<p class="news-status error">Unable to load news right now.</p>';
    }
  }

  const toolbar = createToolbar(state, allowedCategories, loadArticles);
  block.replaceChildren(toolbar, resultsContainer);
  await loadArticles();
}
