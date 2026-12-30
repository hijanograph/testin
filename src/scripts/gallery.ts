// Ajusta cada foto de la galería para que al pasar por encima se vea entera. Las medidas se toman de la propia
// imagen ya cargada: en el build no siempre se pueden leer (p. ej. en los AVIF animados).
const ZOOM = 1.04;
const EDGE = 8;

const measure = (item: HTMLElement, img: HTMLImageElement) => {
  const { naturalWidth: width, naturalHeight: height } = img;
  const box = item.getBoundingClientRect();
  if (!width || !height || !box.height) return;
  const fit = width / height / (box.width / box.height);
  item.style.setProperty('--w', String(Math.max(fit, 1)));
  item.style.setProperty('--h', String(Math.max(1 / fit, 1)));
};

// Una foto muy alta se reduce hasta caber bajo el menú y se desplaza lo necesario para quedar dentro de la pantalla
const place = (item: HTMLElement, img: HTMLImageElement) => {
  const top = (document.querySelector<HTMLElement>('.nav')?.offsetHeight ?? 0) + EDGE;
  const box = item.getBoundingClientRect();
  const height = img.offsetHeight;
  const zoom = Math.min(ZOOM, (innerHeight - top - EDGE) / height);
  const half = (height * zoom) / 2;
  const center = box.top + box.height / 2;
  // las que no sobresalen en vertical se quedan en su sitio
  const target = height > box.height + 1 ? Math.min(Math.max(center, top + half), innerHeight - EDGE - half) : center;
  item.style.setProperty('--zoom', String(zoom));
  item.style.setProperty('--dy', `${target - center}px`);
};

export function initGallery() {
  document.querySelectorAll<HTMLElement>('.project-gallery__item').forEach((item) => {
    const img = item.querySelector('img');
    if (!img || item.dataset.ready) return;
    item.dataset.ready = 'true';

    const update = () => measure(item, img);
    img.addEventListener('load', update);
    if (img.complete) update();

    const show = () => {
      update();
      place(item, img);
    };
    item.addEventListener('pointerenter', show);
    item.addEventListener('focus', show);
  });
}
