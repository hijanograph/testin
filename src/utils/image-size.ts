import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { withBase } from '../site';

export type ImageSize = { width: number; height: number };

const cache = new Map<string, Promise<ImageSize | undefined>>();

const readSize = async (file: string): Promise<ImageSize | undefined> => {
  try {
    const buffer = await readFile(join(process.cwd(), 'public', file));
    const { width, height, pageHeight } = await sharp(buffer, { animated: true }).metadata();
    const frameHeight = pageHeight ?? height;
    return width && frameHeight ? { width, height: frameHeight } : undefined;
  } catch {
    return undefined;
  }
};

// Un AVIF animado declara la marca `avis` en su cabecera (caja `ftyp`).
export async function isAnimated(path?: string): Promise<boolean> {
  if (!path || !/\.avif$/i.test(path)) return false;
  try {
    const buffer = await readFile(join(process.cwd(), 'public', path.replace(/^\/+/, '')));
    return buffer.subarray(0, buffer.readUInt32BE(0)).includes('avis');
  } catch {
    return false;
  }
}

export function imageSize(path?: string): Promise<ImageSize | undefined> {
  if (!path) return Promise.resolve(undefined);

  // de un vídeo se usan las medidas de su portada
  const file = path.replace(/^\/+/, '').replace(/\.mp4$/i, '.poster.avif');
  if (!cache.has(file)) cache.set(file, readSize(file));
  return cache.get(file)!;
}

// Portada generada por integrations/posters.mjs para vídeos y animaciones.
export async function posterFor(path: string): Promise<string | undefined> {
  const moving = /\.mp4$/i.test(path) || (await isAnimated(path));
  const poster = path.replace(/\.(avif|mp4)$/i, '.poster.avif');
  return moving && existsSync(join(process.cwd(), 'public', poster)) ? poster : undefined;
}

// Versiones reducidas (`nombre.w800.avif`…) generadas por integrations/posters.mjs, más el original.
export async function srcsetFor(path: string): Promise<string | undefined> {
  const variants = [800, 1600]
    .map((width) => ({ width, file: path.replace(/\.avif$/i, `.w${width}.avif`) }))
    .filter(({ file }) => file !== path && existsSync(join(process.cwd(), 'public', file)));
  const full = variants.length ? await imageSize(path) : undefined;
  if (!full) return undefined;
  return [...variants, { width: full.width, file: path }].map((v) => `${encodeURI(withBase(v.file))} ${v.width}w`).join(', ');
}
