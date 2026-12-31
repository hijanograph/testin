// Antes de compilar (o de arrancar `dev`), genera `nombre.poster.avif` junto a cada AVIF animado de public/
// con su fotograma central. Media.astro lo muestra con "reducir movimiento".
import { execFile } from 'node:child_process';
import { open, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';

const run = promisify(execFile);
const options = { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 };

// Un AVIF animado declara la marca `avis` en su cabecera.
async function isAnimated(file) {
  const handle = await open(file);
  const { buffer } = await handle.read(Buffer.alloc(64), 0, 64, 0);
  await handle.close();
  return buffer.subarray(0, buffer.readUInt32BE(0)).includes('avis');
}

// El archivo trae varias pistas (imagen fija, secuencia, transparencia): la animación es la primera de las más largas.
async function animation(file) {
  const info = await run(ffmpeg, ['-hide_banner', '-i', file], options).catch((error) => error);
  const streams = [...String(info.stderr).matchAll(/Stream #0:(\d+).*?: Video:/g)].map((match) => match[1]);
  let best = { stream: '0', frames: 0 };
  for (const stream of streams) {
    const { stderr } = await run(ffmpeg, ['-hide_banner', '-i', file, '-map', `0:${stream}`, '-fps_mode', 'passthrough', '-f', 'null', '-'], options);
    const frames = Number([...String(stderr).matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1] ?? 0);
    if (frames > best.frames) best = { stream, frames };
  }
  return best;
}

async function makePoster(file) {
  const { stream, frames } = await animation(file);
  const middle = Math.floor(frames / 2);
  const { stdout } = await run(
    ffmpeg,
    ['-v', 'error', '-i', file, '-map', `0:${stream}`, '-vf', `select=eq(n\\,${middle})`, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'],
    options,
  );
  await sharp(stdout).avif({ quality: 60 }).toFile(file.replace(/\.avif$/i, '.poster.avif'));
  return { frames, middle };
}

export default function posters() {
  return {
    name: 'posters-de-animaciones',
    hooks: {
      'astro:config:setup': async ({ config, logger }) => {
        const root = fileURLToPath(config.publicDir);
        for (const name of await readdir(root, { recursive: true })) {
          if (!/\.avif$/i.test(name) || /\.poster\.avif$/i.test(name)) continue;
          const file = join(root, name);
          if (!(await isAnimated(file))) continue;
          const { frames, middle } = await makePoster(file);
          logger.info(`${name}: portada del fotograma ${middle + 1} de ${frames}`);
        }
      },
    },
  };
}
