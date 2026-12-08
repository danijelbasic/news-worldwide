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

export default async function decorate(block) {
  const config = readBlockConfig(block);
  const placeholders = await getPlaceholders();
  const baseUrl = config.endpoint || placeholders.newsApiEndpoint;

  if (!baseUrl) {
    block.innerHTML = '<p class="news-status error">Missing newsApiEndpoint placeholder.</p>';
    return;
  }

  const endpoint = new URL(baseUrl);
  if (config.q) endpoint.searchParams.set('q', config.q);
  if (config.country) endpoint.searchParams.set('country', config.country);
  if (config.category) endpoint.searchParams.set('category', config.category);
  if (config.limit) endpoint.searchParams.set('pageSize', config.limit);

  block.innerHTML = '<p class="news-status">Loading headlines...</p>';

  try {
    const response = await fetch(endpoint.toString());
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const { articles = [] } = await response.json();
    if (!articles.length) {
      block.innerHTML = '<p class="news-status">No articles found.</p>';
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'news-grid';
    articles.forEach((article) => grid.append(createArticleCard(article)));

    block.replaceChildren(grid);
  } catch {
    block.innerHTML = '<p class="news-status error">Unable to load news right now.</p>';
  }
}
