const CATEGORY_THEMES = {
  technology: ['#0f172a', '#1e3a8a'],
  business: ['#111827', '#1f2937'],
  science: ['#042f2e', '#115e59'],
  health: ['#064e3b', '#047857'],
  sports: ['#451a03', '#9a3412'],
  entertainment: ['#3b0764', '#6b21a8'],
  general: ['#1e293b', '#334155'],
};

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

export default function createArticleCard(article, index = 0, limit = '8', category = 'general') {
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
