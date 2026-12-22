import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE || '/';
  const scope = base.endsWith('/') ? base : `${base}/`;

  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      preact(),
      VitePWA({
        // La actualización se avisa y el técnico decide cuándo aplicarla.
        registerType: 'prompt',
        injectRegister: null,
        // Los iconos ya entran por globPatterns; evita entradas duplicadas en el precache.
        includeManifestIcons: false,
        manifest: {
          id: './',
          name: 'Voltio — Soporte técnico ISP',
          short_name: 'Voltio',
          description:
            'Tickets, materiales e historial para técnicos de campo. Funciona sin conexión.',
          lang: 'es-CO',
          dir: 'ltr',
          start_url: './',
          scope: './',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          background_color: '#f7f7f4',
          theme_color: '#f7f7f4',
          categories: ['business', 'productivity', 'utilities'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Nuevo ticket',
              short_name: 'Nuevo',
              description: 'Capturar un reporte de campo',
              url: './#inicio',
              icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Historial',
              short_name: 'Historial',
              description: 'Consultar tickets guardados',
              url: './#historial',
              icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Materiales',
              short_name: 'Materiales',
              description: 'Ver consumo por período',
              url: './#materiales',
              icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          share_target: {
            action: './',
            method: 'GET',
            enctype: 'application/x-www-form-urlencoded',
            params: { title: 'title', text: 'text', url: 'url' },
          },
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}'],
          cleanupOutdatedCaches: true,
          navigateFallback: `${scope}index.html`,
        },
      }),
    ],
    build: {
      target: 'es2020',
      cssCodeSplit: false,
    },
  };
});
