import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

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

  const file = path.replace(/^\/+/, '');
  if (!cache.has(file)) cache.set(file, readSize(file));
  return cache.get(file)!;
}

// Portada generada por integrations/posters.mjs, solo para las animaciones.
export async function posterFor(path: string): Promise<string | undefined> {
  const poster = path.replace(/\.avif$/i, '.poster.avif');
  return (await isAnimated(path)) && existsSync(join(process.cwd(), 'public', poster)) ? poster : undefined;
}
