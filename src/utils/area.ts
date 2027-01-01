// Áreas válidas para enlazar /mecontratas y /servicios. Enlaces para copiar:
//   #branding  #editorial  #motion-graphics  #ux-ui  #ilustracion
export const PROFILE_AREAS = ['branding', 'editorial', 'motion-graphics', 'ux-ui', 'ilustracion'];

export const AREA_LABELS: Record<string, string> = {
  branding: 'Branding',
  editorial: 'Editorial',
  packaging: 'Packaging',
  'motion-graphics': 'Motion graphics',
  'ux-ui': 'UX/UI',
  ilustracion: 'Ilustración',
};

const ALIASES: Record<string, string> = {
  marca: 'branding',
  identidad: 'branding',
  motion: 'motion-graphics',
  motiongraphics: 'motion-graphics',
  ux: 'ux-ui',
  ui: 'ux-ui',
  uxui: 'ux-ui',
  web: 'ux-ui',
  illustration: 'ilustracion',
};

// Además de las áreas de perfil, vale cualquier categoría presente en la página (data-areas de proyectos,
// diapositivas y servicios): una categoría nueva en un proyecto funciona como #hash sin tocar esta lista.
export function knownAreas() {
  const found = [...document.querySelectorAll<HTMLElement>('[data-areas]')].flatMap((el) => el.dataset.areas!.split(' '));
  return [...new Set([...PROFILE_AREAS, ...found])].filter(Boolean);
}

// Área general de un alias (motion → motion-graphics): sus textos sirven si la categoría no tiene propios.
export const parentArea = (area: string) => ALIASES[area] ?? '';

// Devuelve el área que pide la URL (sin distinguir mayúsculas ni tildes), o '' si no es ninguna de `known`.
export function areaFromHash(hash: string, known: string[] = knownAreas()) {
  let text = hash.replace(/^#/, '');
  try {
    text = decodeURIComponent(text);
  } catch {}
  const slug = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (known.includes(slug)) return slug;
  const alias = ALIASES[slug];
  return alias && known.includes(alias) ? alias : '';
}

// Anclas de la propia página (#contenido, #contacto…): no deben quitar la personalización.
export function isPageAnchor(hash: string, known: string[] = knownAreas()) {
  const id = hash.replace(/^#/, '');
  return !!id && !areaFromHash(hash, known) && !!document.getElementById(id);
}
