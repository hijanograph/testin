import { prefersReducedMotion } from './motion';

const AUTOPLAY_MS = 5000;

const shuffle = <T>(items: T[]) => {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export function initProfileCarousel() {
  const root = document.querySelector<HTMLElement>('.profile-carousel');
  if (!root || root.dataset.ready) return;

  const track = root.querySelector<HTMLElement>('.profile-carousel__track')!;
  const slides = [...track.querySelectorAll<HTMLElement>('.profile-carousel__slide')];
  const prev = root.querySelector<HTMLButtonElement>('[data-carousel-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-carousel-next]')!;
  const reducedMotion = prefersReducedMotion();

  let timer: number | undefined;
  const visible = () => slides.filter((slide) => !slide.hidden);
  const index = () => Math.round(track.scrollLeft / track.clientWidth) || 0;

  const goTo = (target: number, smooth = true) => {
    const count = visible().length;
    if (!count) return;
    const wrapped = (target + count) % count;
    track.scrollTo({ left: wrapped * track.clientWidth, behavior: smooth && !reducedMotion ? 'smooth' : 'auto' });
  };

  const stop = () => window.clearInterval(timer);
  const start = () => {
    stop();
    if (reducedMotion || visible().length < 2) return;
    timer = window.setInterval(() => goTo(index() + 1), AUTOPLAY_MS);
  };

  // Las dos primeras de cada mezcla se cargan ya; el resto, cuando el navegador las necesite.
  const preload = () =>
    visible()
      .slice(0, 2)
      .forEach((slide) => {
        const img = slide.querySelector('img');
        if (img) img.loading = 'eager';
      });

  // Sin hash: todas las imágenes. Con #categoria: solo las de los proyectos de esa categoría (si hay).
  const apply = () => {
    const area = location.hash.slice(1);
    const matches = slides.filter((slide) => slide.dataset.areas?.split(' ').includes(area));
    slides.forEach((slide) => (slide.hidden = matches.length > 0 && !matches.includes(slide)));
    prev.hidden = next.hidden = visible().length < 2;
    track.scrollTo({ left: 0 });
    preload();
    start();
  };

  shuffle(slides).forEach((slide) => track.append(slide));

  prev.addEventListener('click', () => goTo(index() - 1));
  next.addEventListener('click', () => goTo(index() + 1));
  for (const type of ['pointerenter', 'focusin', 'touchstart']) root.addEventListener(type, stop, { passive: true });
  for (const type of ['pointerleave', 'focusout', 'touchend']) root.addEventListener(type, start, { passive: true });

  apply();
  root.dataset.ready = 'true';

  window.addEventListener('hashchange', apply);
  document.addEventListener(
    'astro:before-swap',
    () => {
      stop();
      window.removeEventListener('hashchange', apply);
    },
    { once: true },
  );
}
