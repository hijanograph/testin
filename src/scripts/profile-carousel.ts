import { prefersReducedMotion } from './motion';

const AUTOPLAY_MS = 5000;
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

function randomOrder(slides: HTMLElement[], anchor?: HTMLElement, anchorFirst = true) {
  const clash = (list: HTMLElement[]) => {
    const line = anchor ? (anchorFirst ? [anchor, ...list] : [...list, anchor]) : list;
    return line.some((slide, i) => i > 0 && project(slide) === project(line[i - 1]));
  };

  let best = shuffle(slides);
  for (let i = 0; i < TRIES && clash(best); i++) best = shuffle(slides);
  return best;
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

  let timer: number | undefined;
  const visible = () => [...track.querySelectorAll<HTMLElement>('.profile-carousel__slide')].filter((slide) => !slide.hidden);
  const index = () => Math.round(track.scrollLeft / track.clientWidth) || 0;
  const scrollTo = (i: number, smooth: boolean) =>
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? behavior() : 'auto' });

  const stop = () => window.clearInterval(timer);
  const start = () => {
    stop();
    if (reducedMotion || visible().length < 2) return;
    timer = window.setInterval(() => step(1), AUTOPLAY_MS);
  };

  const preload = () =>
    visible()
      .slice(0, 2)
      .forEach((slide) => {
        const img = slide.querySelector('img');
        if (img) img.loading = 'eager';
      });

  const place = (order: HTMLElement[]) => order.forEach((slide) => track.append(slide));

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

  const apply = () => {
    const area = location.hash.slice(1);
    const matches = slides.filter((slide) => slide.dataset.areas?.split(' ').includes(area));
    slides.forEach((slide) => (slide.hidden = matches.length > 0 && !matches.includes(slide)));
    prev.hidden = next.hidden = visible().length < 2;
    place(randomOrder(visible()));
    scrollTo(0, false);
    preload();
    start();
  };

  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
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
