import fs from 'fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => {
  const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';
  const enablePwa = command === 'build' && !isCapacitorBuild;
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(!isCapacitorBuild
        ? []
        : [
            {
              name: 'strip-android-excluded-assets',
              closeBundle() {
                for (const rel of ['dist/assets/aistudio', 'dist/server.cjs', 'dist/server.cjs.map']) {
                  const target = path.resolve(__dirname, rel);
                  try {
                    if (fs.existsSync(target)) {
                      fs.rmSync(target, { recursive: true, force: true });
                    }
                  } catch {}
                }
              }
            }
          ]),
      ...(!enablePwa
        ? []
        : [
            VitePWA({
              registerType: 'autoUpdate',
              workbox: {
                navigateFallbackDenylist: [/^\/api/, /^\/privacy/, /^\/data-deletion/],
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              },
              manifest: {
                name: 'NoteBook 3',
                short_name: 'NoteBook 3',
                description: 'Aplikacion i avancuar për shënime',
                theme_color: '#123c9d',
                background_color: '#123c9d',
                icons: [
                  {
                    src: 'pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any'
                  },
                  {
                    src: 'pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any'
                  },
                  {
                    src: 'pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable'
                  },
                  {
                    src: 'icon.svg',
                    sizes: '512x512',
                    type: 'image/svg+xml',
                    purpose: 'any'
                  }
                ]
              }
            })
          ])
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
