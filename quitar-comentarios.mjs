// Elimina los comentarios de src/.
//   node quitar-comentarios.mjs            simulación: solo lista lo que cambiaría
//   node quitar-comentarios.mjs --write    modifica los archivos
// Ejecutar desde la raíz del proyecto (usa el paquete "typescript" ya instalado).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, extname, resolve } from 'node:path';

const ts = createRequire(resolve('package.json'))('typescript');
const write = process.argv.includes('--write');

// Quita rangos [inicio, fin]. Si el comentario ocupaba líneas enteras, quita también las líneas.
function cut(text, ranges) {
  for (const [start, end] of ranges.sort((a, b) => b[0] - a[0])) {
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;
    const next = text.indexOf('\n', end);
    const lineEnd = next === -1 ? text.length : next;
    const alone = !text.slice(lineStart, start).trim() && !text.slice(end, lineEnd).trim();
    if (alone) text = text.slice(0, lineStart) + text.slice(lineEnd + 1);
    else if (!text.slice(end, lineEnd).trim()) text = text.slice(0, start).replace(/[ \t]+$/, '') + text.slice(end);
    else text = text.slice(0, start) + ' ' + text.slice(end);
  }
  return text;
}

// TypeScript: usa el analizador real, así no confunde "https://", cadenas ni expresiones regulares.
function stripTs(code) {
  const source = ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true);
  const found = new Map();
  const add = (list) => list?.forEach((r) => {
    if (!code.startsWith('///', r.pos)) found.set(r.pos, [r.pos, r.end]);
  });
  const visit = (node) => {
    const children = node.getChildren(source);
    if (children.length) return children.forEach(visit);
    add(ts.getLeadingCommentRanges(code, node.pos));
    add(ts.getTrailingCommentRanges(code, node.end));
  };
  visit(source);
  return cut(code, [...found.values()]);
}

// Busca comentarios saltándose las cadenas entre comillas.
function stripPattern(text, pattern) {
  const ranges = [];
  for (const m of text.matchAll(pattern)) if (m.groups.c) ranges.push([m.index, m.index + m[0].length]);
  return cut(text, ranges);
}
const stripCss = (css) => stripPattern(css, /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|(?<c>\/\*[\s\S]*?\*\/)/g);
const stripHtml = (html) => stripPattern(html, /(?<c>\{\s*\/\*(?:(?!\*\/)[\s\S])*\*\/\s*\}|<!--[\s\S]*?-->)/g);

function stripAstro(text) {
  const front = text.match(/^---\r?\n([\s\S]*?)^---/m);
  let head = '';
  let body = text;
  if (front && front.index === 0) {
    head = `---\n${stripTs(front[1])}---`;
    body = text.slice(front[0].length);
  }
  const parts = body.split(/(<(?:script|style)\b[^>]*(?<!\/)>[\s\S]*?<\/(?:script|style)>)/);
  return head + parts.map((part) => {
    const block = part.match(/^(<(script|style)\b[^>]*>)([\s\S]*)(<\/\2>)$/);
    if (!block) return stripHtml(part);
    const [, open, tag, content, close] = block;
    return open + (tag === 'style' ? stripCss(content) : stripTs(content)) + close;
  }).join('');
}

function stripMarkdown(text) {
  const front = text.match(/^---\r?\n[\s\S]*?\r?\n---/);
  const head = front ? front[0].replace(/^[ \t]*#.*\r?\n/gm, '') : '';
  return head + stripHtml(text.slice(front ? front[0].length : 0));
}

const handlers = { '.ts': stripTs, '.js': stripTs, '.mjs': stripTs, '.css': stripCss, '.astro': stripAstro, '.md': stripMarkdown };

let total = 0;
for (const entry of readdirSync('src', { recursive: true, withFileTypes: true })) {
  const strip = handlers[extname(entry.name)];
  if (!entry.isFile() || !strip) continue;
  const file = join(entry.parentPath, entry.name);
  const before = readFileSync(file, 'utf8');
  const after = strip(before);
  if (after === before) continue;
  total++;
  console.log(file);
  if (write) writeFileSync(file, after);
}
console.log(`${total} archivo(s) ${write ? 'modificados' : 'con comentarios (usa --write para aplicar)'}`);
