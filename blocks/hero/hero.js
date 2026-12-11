import { createOptimizedPicture } from '../../scripts/aem.js';

export default function decorate(block) {
  const picture = block.querySelector('picture');
  const img = picture?.querySelector('img');
  if (!img) return;

  const optimizedPic = createOptimizedPicture(
    img.src,
    img.alt,
    true,
    [
      { media: '(min-width: 600px)', width: '1600' },
      { width: '600' },
    ],
  );

  const optimizedImg = optimizedPic.querySelector('img');
  if (optimizedImg) {
    optimizedImg.fetchPriority = 'high';
  }

  picture.replaceWith(optimizedPic);
}
