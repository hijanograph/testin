import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getAreas, getProjects, projectHref } from './projects';

export type ProfileSlide = {
  src: string;
  alt: string;
  title: string;
  href: string;
  areas: string;
};

const SERIES = ['01', '02'];

const exists = (file: string) => existsSync(join(process.cwd(), 'public', file));

// El hero de un vídeo puede venir como `nombre.av1.mp4`; Media espera `nombre.mp4` (y deduce de él el AV1 y el póster).
const normalize = (src: string) => src.replace(/\.av1(\.mp4)$/i, '$1');

// Imágenes seriadas de cada proyecto visible (subproyectos incluidos): su hero y, si existen, `-01` y `-02`
// (mismo prefijo que el hero: `soneto-hero` → `soneto-01`, `soneto-02`). Cada una enlaza a su proyecto o subproyecto.
export async function getProfileSlides(): Promise<ProfileSlide[]> {
  const projects = await getProjects();

  return projects.flatMap((project) => {
    const { heroImg, heroAlt, title, blocks } = project.data;
    if (!heroImg) return [];

    const hero = normalize(heroImg);
    const prefix = /-hero\.[^./]+$/.test(hero) ? hero.replace(/hero\.[^./]+$/, '') : undefined;
    const numbered = prefix ? SERIES.map((n) => `${prefix}${n}.avif`).filter(exists) : [];

    const href = projectHref(project);
    const areas = getAreas(project).map((area) => area.slug).join(' ');

    return [hero, ...numbered].map((src, i) => ({
      src,
      alt: (i === 0 ? heroAlt : blocks.find((block) => block.image === src)?.alt) || title,
      title,
      href,
      areas,
    }));
  });
}
