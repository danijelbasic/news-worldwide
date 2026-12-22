export default function createPagination(page, totalPages, totalResults, onPageChange) {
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
