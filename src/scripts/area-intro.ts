const applyAreaIntro = () => {
  const intro = document.querySelector<HTMLElement>('[data-intro-root]');
  const data = document.getElementById('intro-variants');
  if (!intro || !data) return;

  const variants = JSON.parse(data.textContent ?? '{}');
  const area = location.hash.slice(1);
  const { title, lead, body } = variants[area] ?? variants.default;
  const set = (field: string, text: string) => (intro.querySelector(`[data-intro="${field}"]`)!.textContent = text);
  set('title', title);
  set('lead', lead);
  set('body', body);

  const rows = [
    ...document.querySelectorAll<HTMLElement>(
      '[data-areas]:not(.profile-carousel__slide)',
    ),
  ];
  const belongs = (row: HTMLElement) => row.dataset.areas?.split(' ').includes(area);
  const matches = rows.some(belongs);
  rows.forEach((row) => (row.hidden = matches && !belongs(row)));
};

document.addEventListener('astro:page-load', applyAreaIntro);
window.addEventListener('hashchange', applyAreaIntro);
