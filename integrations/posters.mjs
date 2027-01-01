// Antes de compilar (o de arrancar `dev`), genera junto a los archivos de public/:
// - `nombre.poster.avif`: fotograma central de cada AVIF animado y de cada MP4 (portada mientras no se reproduce).
// - `nombre.w800.avif` y `nombre.w1600.avif`: versiones reducidas de las fotos grandes, para móvil.
import { execFile } from 'node:child_process';
import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';

const run = promisify(execFile);
// no se vuelve a generar lo que ya está al día
const fresh = async (out, source) => (await stat(out).catch(() => undefined))?.mtimeMs >= (await stat(source)).mtimeMs;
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

async function makeVideoPoster(file) {
  const info = await run(ffmpeg, ['-hide_banner', '-i', file], options).catch((error) => error);
  const [, h = 0, m = 0, s = 0] = String(info.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/) ?? [];
  const middle = (Number(h) * 3600 + Number(m) * 60 + Number(s)) / 2;
  const { stdout } = await run(
    ffmpeg,
    ['-v', 'error', '-ss', String(middle), '-i', file, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'],
    options,
  );
  await sharp(stdout).avif({ quality: 60 }).toFile(file.replace(/\.mp4$/i, '.poster.avif'));
}

async function makeVariants(file) {
  const { width } = await sharp(file).metadata();
  for (const target of [800, 1600]) {
    // solo si ahorra de verdad
    if (!width || width < target * 1.25) continue;
    const out = file.replace(/\.avif$/i, `.w${target}.avif`);
    if (await fresh(out, file)) continue;
    await sharp(file).resize({ width: target }).avif({ quality: 60 }).toFile(out);
  }
}

export default function posters() {
  return {
    name: 'posters-de-animaciones',
    hooks: {
      'astro:config:setup': async ({ config, logger }) => {
        const root = fileURLToPath(config.publicDir);
        for (const name of await readdir(root, { recursive: true })) {
          if (!/\.(avif|mp4)$/i.test(name) || /\.(poster|w\d+)\.avif$/i.test(name)) continue;
          const file = join(root, name);
          try {
            if (/\.mp4$/i.test(name)) await makeVideoPoster(file);
            else if (await isAnimated(file)) {
              const { frames, middle } = await makePoster(file);
              logger.info(`${name}: portada del fotograma ${middle + 1} de ${frames}`);
            } else if ((await stat(file)).size > 100) await makeVariants(file); // los huecos vacíos se saltan
          } catch (error) {
            logger.warn(`${name}: no se pudo procesar (${error.message.split('\n')[0]})`);
          }
        }
      },
    },
  };
}
