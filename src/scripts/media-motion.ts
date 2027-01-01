// Botón de pausar o reproducir para vídeos y animaciones (`data-motion`).
// Los vídeos arrancan solos salvo con "reducir movimiento"; las animaciones AVIF empiezan quietas.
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
  button.className = 'motion-toggle t-label';
  const name = media.getAttribute('aria-label') || media.getAttribute('alt') || '';
  const label = (playing: boolean) => {
    button.textContent = playing ? 'Pausar' : 'Reproducir';
    button.setAttribute('aria-label', `${button.textContent} animación: ${name}`);
  };

  frame.classList.add('has-motion');
  host.after(button);

  const position = () => {
    // el marco visible: la foto puede ser mayor que su casilla (galería)
    const box = host.getBoundingClientRect();
    const around = frame.getBoundingClientRect();
    button.style.left = `${box.left - around.left + GAP}px`;
    button.style.top = `${box.bottom - around.top - button.offsetHeight - GAP}px`;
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
    let playing = false;
    button.addEventListener('click', () => {
      playing = !playing;
      media.src = playing ? media.dataset.animation! : still;
      label(playing);
    });
  }

  label(false);
  position();
}

export const initMediaMotion = () => document.querySelectorAll<HTMLElement>('[data-motion]').forEach(setup);

document.addEventListener('astro:page-load', initMediaMotion);
