// Columna fija al hacer scroll, como el texto del hero de un proyecto. Si la columna es más alta que la pantalla,
// se queda fija por su borde inferior (en vez de quedar cortada), para que se pueda leer entera.
const GAP = 24;

let cleanup: (() => void) | undefined;

export function initStickyFit() {
  cleanup?.();
  const el = document.querySelector<HTMLElement>('[data-sticky-fit]');
  if (!el) return;

  const update = () => {
    el.style.removeProperty('--sticky-top');
    if (getComputedStyle(el).position !== 'sticky') return;

    const natural = parseFloat(getComputedStyle(el).top) || 0;
    const fits = window.innerHeight - el.offsetHeight - GAP;
    if (fits < natural) el.style.setProperty('--sticky-top', `${fits}px`);
  };

  const observer = new ResizeObserver(update);
  observer.observe(el);
  window.addEventListener('resize', update, { passive: true });
  update();

  cleanup = () => {
    observer.disconnect();
    window.removeEventListener('resize', update);
    cleanup = undefined;
  };
  document.addEventListener('astro:before-swap', () => cleanup?.(), { once: true });
}
