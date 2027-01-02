import { prefersReducedMotion } from './motion';

import { areaFromHash, isPageAnchor } from '../utils/area';

const TRIES = 60;

const shuffle = <T>(items: T[]) => {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

const project = (slide: HTMLElement) => slide.dataset.project;

// Orden aleatorio en el que nunca hay dos imágenes seguidas del mismo proyecto (ni con la que ya se está viendo,
// que va delante o detrás según `anchor`).
function randomOrder(slides: HTMLElement[], anchor?: HTMLElement, anchorFirst = true) {
  const clash = (list: HTMLElement[]) => {
    const line = anchor ? (anchorFirst ? [anchor, ...list] : [...list, anchor]) : list;
    return line.some((slide, i) => i > 0 && project(slide) === project(line[i - 1]));
  };

  let best = shuffle(slides);
  for (let i = 0; i < TRIES && clash(best); i++) best = shuffle(slides);
  return best;
}

// Mira el trozo de imagen que queda detrás de un texto (con object-fit: cover centrado) y marca si es claro.
// `box` es el marco respecto al que se coloca el texto: su diapositiva o, para las flechas, el carrusel.
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 1;
const context = canvas.getContext('2d', { willReadFrequently: true });

function setTone(text: HTMLElement, box: HTMLElement, img: HTMLImageElement) {
  const { naturalWidth: w, naturalHeight: h, clientWidth: cw, clientHeight: ch } = img;
  if (!context || !img.complete || !w || !cw) return;
  const rect = text.getBoundingClientRect();
  const frame = box.getBoundingClientRect();
  const scale = Math.max(cw / w, ch / h);
  const x = (rect.left - frame.left - (cw - w * scale) / 2) / scale;
  const y = (rect.top - frame.top - (ch - h * scale) / 2) / scale;
  context.clearRect(0, 0, 1, 1);
  context.drawImage(img, x, y, rect.width / scale, rect.height / scale, 0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  text.classList.toggle('is-on-light', 0.299 * r + 0.587 * g + 0.114 * b > 140);
}

export function initProfileCarousel() {
  const root = document.querySelector<HTMLElement>('.profile-carousel');
  if (!root || root.dataset.ready) return;

  const track = root.querySelector<HTMLElement>('.profile-carousel__track')!;
  const slides = [...track.querySelectorAll<HTMLElement>('.profile-carousel__slide')];
  const prev = root.querySelector<HTMLButtonElement>('[data-carousel-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-carousel-next]')!;
  const reducedMotion = prefersReducedMotion();
  const behavior = (): ScrollBehavior => (reducedMotion ? 'auto' : 'smooth');

  const status = root.querySelector<HTMLElement>('[data-carousel-status]')!;

  // Contador «2 / 8». La posición se lleva aparte porque el orden se vuelve a mezclar al llegar a un extremo.
  let position = 0;
  let seen: HTMLElement | undefined;
  const count = () => {
    const list = visible();
    const slide = list[index()];
    if (!slide) return;
    const moved = !!seen && slide !== seen;
    if (moved) position = (((position + index() - list.indexOf(seen!)) % list.length) + list.length) % list.length;
    seen = slide;

    const counter = slide.querySelector<HTMLElement>('.profile-carousel__count')!;
    counter.textContent = list.length > 1 ? `${position + 1} / ${list.length}` : '';
    if (moved) status.textContent = `${slide.querySelector('a')!.getAttribute('aria-label')}, ${position + 1} de ${list.length}`;
  };

  // en el orden en que están ahora en pantalla (se mezclan al vuelo)
  const visible = () => [...track.querySelectorAll<HTMLElement>('.profile-carousel__slide')].filter((slide) => !slide.hidden);
  const index = () => Math.round(track.scrollLeft / track.clientWidth) || 0;
  const scrollTo = (i: number, smooth: boolean) =>
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? behavior() : 'auto' });

  // Las dos primeras de cada mezcla se cargan ya; el resto, cuando el navegador las necesite.
  const preload = () =>
    visible()
      .slice(0, 2)
      .forEach((slide) => {
        const img = slide.querySelector('img');
        if (img) img.loading = 'eager';
      });

  const place = (order: HTMLElement[]) => order.forEach((slide) => track.append(slide));

  // Avanza o retrocede una imagen. Al llegar a un extremo no se rebobina: se vuelve a mezclar el resto, dejando
  // la imagen que se está viendo en su sitio (sin que se note), y se sigue en la misma dirección con otro orden.
  function step(direction: 1 | -1) {
    const list = visible();
    if (list.length < 2) return;

    const i = index();
    const target = i + direction;
    if (target >= 0 && target < list.length) return scrollTo(target, true);

    const current = list[i];
    const rest = list.filter((slide) => slide !== current);
    const forward = direction === 1;
    const order = randomOrder(rest, current, forward);

    place(forward ? [current, ...order] : [...order, current]);
    preload();
    scrollTo(forward ? 0 : list.length - 1, false);
    requestAnimationFrame(() => scrollTo(forward ? 1 : list.length - 2, true));
  }

  // Sin hash: todas las imágenes. Con #categoria: solo las de los proyectos de esa categoría (si hay).
  const apply = () => {
    const area = areaFromHash(location.hash);
    const matches = slides.filter((slide) => slide.dataset.areas?.split(' ').includes(area));
    slides.forEach((slide) => (slide.hidden = matches.length > 0 && !matches.includes(slide)));
    prev.hidden = next.hidden = visible().length < 2;
    place(randomOrder(visible()));
    scrollTo(0, false);
    preload();
    position = 0;
    seen = undefined;
  };

  const updateTone = () => {
    // solo la imagen que se está viendo recibe el foco y la lee el lector de pantalla
    count();
    const current = visible()[index()];
    slides.forEach((slide) => (slide.inert = slide !== current));
    visible().forEach((slide) => {
      const name = slide.querySelector<HTMLElement>('.profile-carousel__name');
      const img = slide.querySelector('img');
      if (name && img) setTone(name, slide, img);
    });
    const img = visible()[index()]?.querySelector('img');
    if (img) [prev, next].forEach((button) => setTone(button, root, img));
  };
  slides.forEach((slide) => slide.querySelector('img')?.addEventListener('load', updateTone));
  track.addEventListener('scroll', () => requestAnimationFrame(updateTone), { passive: true });
  const resize = new ResizeObserver(updateTone);
  resize.observe(root);

  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  apply();
  updateTone();
  root.dataset.ready = 'true';

  const onHashChange = () => {
    if (isPageAnchor(location.hash)) return;
    apply();
    updateTone();
  };
  window.addEventListener('hashchange', onHashChange);
  document.addEventListener(
    'astro:before-swap',
    () => {
      resize.disconnect();
      window.removeEventListener('hashchange', onHashChange);
    },
    { once: true },
  );
}
