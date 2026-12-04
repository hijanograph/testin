import * as cv from './cv.md';

export type CvColumn = { kind: 'exp' | 'edu' | 'skills'; html: string };

export async function getCvColumns(): Promise<CvColumn[]> {
  const html = await cv.compiledContent();

  return html
    .split(/(?=<h2)/)
    .filter((col) => col.trim())
    .map((col) => {
      const kind = /^<h2[^>]*>\s*Habilidades/i.test(col)
        ? 'skills'
        : /^<h2[^>]*>\s*Educaci/i.test(col)
          ? 'edu'
          : 'exp';

      if (kind !== 'skills') {
        col = col.replace(
          /(<h3[^>]*>[\s\S]*?<\/h3>)\s*<p><em>([\s\S]*?)<\/em><\/p>/g,
          '<em class="cv__date">$2</em>$1',
        );
      }
      if (kind === 'edu') {
        col = col.replace(/<h3([^>]*)>([^<]*?) - ([^<]*?)<\/h3>/g, '<h3$1>$2</h3><p>$3</p>');
      }
      return { kind, html: col };
    });
}

export type CvSummary = {
  experience: { title: string; date: string }[];
  education: { title: string; school: string; date: string }[];
  skills: string[];
};

const text = (html: string) => html.replace(/<[^>]+>/g, '').trim();

// Puestos, estudios y habilidades del currículum, sin descripciones: sale de cv.md, que sigue siendo la única fuente.
export async function getCvSummary(): Promise<CvSummary> {
  const columns = await getCvColumns();
  const html = (kind: CvColumn['kind']) => columns.find((col) => col.kind === kind)?.html ?? '';

  const entries = (kind: 'exp' | 'edu') =>
    [...html(kind).matchAll(/<em class="cv__date">([\s\S]*?)<\/em>\s*<h3[^>]*>([\s\S]*?)<\/h3>(?:\s*<p>([\s\S]*?)<\/p>)?/g)].map(
      ([, date, title, school]) => ({ date: text(date), title: text(title), school: school ? text(school) : '' }),
    );

  return {
    experience: entries('exp').map(({ title, date }) => ({ title, date })),
    education: entries('edu'),
    skills: [...html('skills').matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) => text(item)),
  };
}
