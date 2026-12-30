// Textos de la introducción (marcada con data-intro-root o .page-intro) (y, si los hay, apartados con data-areas) según la categoría de la URL (#slug).
// Los textos salen de <script type="application/json" id="intro-variants">; sin hash o con uno
// desconocido se usa la variante "default".
import { AREA_LABELS, areaFromHash, isPageAnchor } from '../utils/area';

const applyAreaIntro = () => {
  const intro = document.querySelector<HTMLElement>('[data-intro-root], .page-intro');
  const data = document.getElementById('intro-variants');
  if (!intro || !data) return;

  const variants = JSON.parse(data.textContent ?? '{}');
  const area = areaFromHash(location.hash);
  const { title, lead, body } = variants[area] ?? variants.default;
  // Cada texto se localiza por data-intro (me contratas) o, si no lo lleva, por su clase (servicios).
  const set = (field: string, fallback: string, text: string) =>
    (intro.querySelector(`[data-intro="${field}"]`) ?? intro.querySelector(fallback))!.textContent = text;
  set('title', '.page-title', title);
  set('lead', '.t-lead', lead);
  set('body', '.t-body', body);

  // Filas de servicios con data-areas: solo la de la categoría; si ninguna coincide, todas.
  // (Las tarjetas y el carrusel también llevan data-areas, pero los filtran sus propios scripts.)
  const rows = [...document.querySelectorAll<HTMLElement>('.split[data-areas]')];
  const belongs = (row: HTMLElement) => row.dataset.areas?.split(' ').includes(area);
  const matches = rows.some(belongs);
  rows.forEach((row) => (row.hidden = matches && !belongs(row)));

  // Aviso de vista filtrada. El de los servicios (data-scope="rows") solo sale si de verdad se ha ocultado alguno.
  document.querySelectorAll<HTMLElement>('.area-notice').forEach((notice) => {
    notice.hidden = !area || (notice.dataset.scope === 'rows' && !matches);
    notice.querySelector('[data-area-name]')!.textContent = AREA_LABELS[area] ?? '';
  });
};

document.addEventListener('astro:page-load', applyAreaIntro);
window.addEventListener('hashchange', () => {
  if (!isPageAnchor(location.hash)) applyAreaIntro();
});

// "Ver todo": quita el área de la URL y avisa a la introducción, el carrusel y los proyectos.
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('[data-area-clear]');
  if (!button) return;
  const section = button.closest<HTMLElement>('section');
  history.replaceState(history.state, '', location.pathname + location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  section?.setAttribute('tabindex', '-1');
  section?.focus({ preventScroll: true });
});
