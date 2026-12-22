const PAGE_SIZES = ['4', '8', '12', '16'];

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

export default function createToolbar(state, allowedCategories, onUpdate) {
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
