// Vídeos sin sonido y animaciones (`data-motion`): se reproducen solos, en bucle, al entrar en pantalla.
// El botón de pausa aparece arriba a la izquierda al pasar el ratón o al llegar con el teclado (en táctil,
// siempre). Con «reducir movimiento» empiezan quietos.
import { prefersReducedMotion } from './motion';

const GAP = 8;

function setup(media: HTMLElement) {
  if (media.dataset.motionReady) return;
  media.dataset.motionReady = 'true';

  // un botón no puede ir dentro de un enlace ni de otro botón: va justo después
  const host = media.closest('a, button') ?? media;
  const frame = host.parentElement;
  if (!frame) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'motion-toggle';
  button.innerHTML = '<span class="motion-toggle__icon" aria-hidden="true"></span>';
  const name = media.getAttribute('aria-label') || media.getAttribute('alt') || '';
  const label = (playing: boolean) => {
    button.dataset.playing = String(playing);
    button.setAttribute('aria-label', `${playing ? 'Pausar' : 'Reproducir'} animación: ${name}`);
  };

  frame.classList.add('has-motion');
  host.after(button);

  const position = () => {
    // el marco visible: la foto puede ser mayor que su casilla (galería)
    const box = host.getBoundingClientRect();
    const around = frame.getBoundingClientRect();
    // si la animación empieza debajo del menú (heros a sangre), el botón baja para quedar a la vista
    const nav = document.querySelector<HTMLElement>('.nav')?.offsetHeight ?? 0;
    const top = Math.max(GAP, nav - (box.top + scrollY));
    button.style.left = `${box.left - around.left + GAP}px`;
    button.style.top = `${box.top - around.top + top}px`;
  };
  const resize = new ResizeObserver(position);
  resize.observe(host);
  resize.observe(media);
  resize.observe(frame);

  if (media instanceof HTMLVideoElement) {
    media.muted = true;
    let wanted = !prefersReducedMotion();
    let visible = false;
    const sync = () => {
      if (wanted && visible) media.play().catch(() => label(false));
      else media.pause();
    };
    media.addEventListener('play', () => label(true));
    media.addEventListener('pause', () => label(false));
    button.addEventListener('click', () => {
      wanted = media.paused;
      visible = true;
      sync();
    });
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(media);
  } else if (media instanceof HTMLImageElement) {
    const still = media.getAttribute('src')!;
    let wanted = !prefersReducedMotion();
    let visible = false;
    let playing = false;
    // la animación se descarga al entrar en pantalla; en pausa se muestra su portada
    const sync = () => {
      const play = wanted && (visible || playing);
      if (play === playing) return;
      playing = play;
      media.src = play ? media.dataset.animation! : still;
      label(play);
    };
    button.addEventListener('click', () => {
      wanted = !playing;
      visible = true;
      sync();
    });
    label(false);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(media);
  }

  if (!button.dataset.playing) label(false);
  position();
}

export const initMediaMotion = () => document.querySelectorAll<HTMLElement>('[data-motion]').forEach(setup);

document.addEventListener('astro:page-load', initMediaMotion);
