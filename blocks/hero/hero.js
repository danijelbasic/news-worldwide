export default function decorate(block) {
  const img = block.querySelector('picture img');
  if (!img) return;

  img.loading = 'eager';
  img.setAttribute('fetchpriority', 'high');
}
