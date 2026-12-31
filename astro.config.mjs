import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import posters from './integrations/posters.mjs';

export default defineConfig({
  site: 'https://rafaelhijano.work',
  integrations: [
    posters(),
    // Las páginas privadas (noindex) no deben aparecer en el sitemap.
    sitemap({ filter: (page) => !/\/(servicios|mecontratas)\/?$/.test(page) }),
  ],
});
