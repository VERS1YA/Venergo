import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'logo.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-192x192.png',
          'pwa-maskable-512x512.png',
          'sw-widgets.js',
          'widgets/status-template.json',
          'widgets/timeline-template.json',
        ],
        manifest: {
          id: '/',
          name: 'Venergo — График 6.1',
          short_name: 'Venergo',
          description: 'Графики отключения света в Винницкой области (очередь 6.1) с таймером, интерактивной шкалой и уведомлениями.',
          theme_color: '#141416',
          background_color: '#141416',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png?v=2',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png?v=2',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-192x192.png?v=2',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/pwa-maskable-512x512.png?v=2',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Обзор (6.1)',
              short_name: 'Обзор',
              description: 'Текущий статус света и таймер',
              url: '/?page=overview',
              icons: [{src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'График на сегодня',
              short_name: 'График',
              description: 'Шкала и блоки',
              url: '/?page=schedule',
              icons: [{src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png'}],
            },
            {
              name: 'Мини-виджет',
              short_name: 'Виджет',
              description: 'Компактный виджет состояния света',
              url: '/?embed=1&widget=status',
              icons: [{src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png'}],
            },
          ],
          widgets: [
            {
              name: 'Статус света 6.1',
              short_name: 'Статус 6.1',
              description: 'Показывает наличие света, время до следующего изменения и интервал.',
              tag: 'venergo-status',
              ms_ac_template: '/widgets/status-template.json',
              data: '/api/widget-data',
              type: 'application/json',
              update: 900,
              multiple: false,
              icons: [{src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png'}],
              screenshots: [{src: '/pwa-512x512.png?v=2', sizes: '512x512', type: 'image/png', label: 'Статус света Venergo 6.1'}],
            },
            {
              name: 'График на сегодня 6.1',
              short_name: 'График 6.1',
              description: 'Показывает доступность света и интервалы отключений на сегодня.',
              tag: 'venergo-schedule',
              ms_ac_template: '/widgets/timeline-template.json',
              data: '/api/widget-data',
              type: 'application/json',
              update: 900,
              multiple: false,
              icons: [{src: '/pwa-192x192.png?v=2', sizes: '192x192', type: 'image/png'}],
              screenshots: [{src: '/pwa-512x512.png?v=2', sizes: '512x512', type: 'image/png', label: 'График отключений Venergo 6.1'}],
            },
          ],
        } as Record<string, unknown>,
        workbox: {
          importScripts: ['/sw-widgets.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json}'],
          ignoreURLParametersMatching: [/^v$/],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/widgets\//, /^\/__/],
          runtimeCaching: [
            {
              urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache-v3',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache-v3',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
