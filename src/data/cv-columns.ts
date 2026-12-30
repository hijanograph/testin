import * as cv from './cv.md';

export type CvColumn = { kind: 'exp' | 'edu'; html: string };

export async function getCvColumns(): Promise<CvColumn[]> {
  const html = await cv.compiledContent();

  return html
    .split(/(?=<h2)/)
    .filter((col) => col.trim())
    .map((col) => {
      const kind = /^<h2[^>]*>\s*Educaci/i.test(col) ? 'edu' : 'exp';

      col = col.replace(
        /(<h3[^>]*>[\s\S]*?<\/h3>)\s*<p><em>([\s\S]*?)<\/em><\/p>/g,
        '<em class="cv__date">$2</em>$1',
      );
      if (kind === 'edu') {
        // jerarquía de cada estudio: «academia / fecha», título y habilidades
        col = col.replace(
          /<em class="cv__date">([^<]*)<\/em>\s*<h3([^>]*)>([^<]*?) - ([^<]*?)<\/h3>/g,
          '<em class="cv__date">$4 / $1</em><h3$2>$3</h3>',
        );
      }
      return { kind, html: col };
    });
}

export type CvSummary = {
  experience: { title: string; date: string }[];
  // `meta` es «academia / fecha»
  education: { title: string; meta: string; skills: string[] }[];
};

const text = (html: string) => html.replace(/<[^>]+>/g, '').trim();

// Puestos y estudios (con sus habilidades) del currículum, sin descripciones: sale de cv.md, que sigue siendo la única fuente.
export async function getCvSummary(): Promise<CvSummary> {
  const columns = await getCvColumns();
  const html = (kind: CvColumn['kind']) => columns.find((col) => col.kind === kind)?.html ?? '';

  const entries = (kind: CvColumn['kind']) =>
    [...html(kind).matchAll(/<em class="cv__date">([\s\S]*?)<\/em>\s*<h3[^>]*>([\s\S]*?)<\/h3>(?:\s*<ul>([\s\S]*?)<\/ul>)?/g)].map(
      ([, date, title, list = '']) => ({
        date: text(date),
        title: text(title),
        skills: [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => text(item)),
      }),
    );

  return {
    experience: entries('exp').map(({ title, date }) => ({ title, date })),
    education: entries('edu').map(({ title, date, skills }) => ({ title, meta: date, skills })),
  };
}
