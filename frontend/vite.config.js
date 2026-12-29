import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  plugins: [
    react({
      // Enable fast refresh
      fastRefresh: true,
      // Babel optimizations
      babel: {
        plugins: [
          ['babel-plugin-transform-react-remove-prop-types', { removeImport: true }],
        ],
      },
    }),
    // Bundle analyzer - only in production builds
    mode === 'production' && visualizer({
      filename: 'dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
    // PWA for offline caching and performance
    mode === 'production' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'logo.png', 'college-bg.jpg'],
      manifest: {
        name: 'ASM Polytechnic ERP',
        short_name: 'ASM ERP',
        description: 'ASM Polytechnic Enterprise Resource Planning System',
        theme_color: '#1e3a8a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/logo.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        importScripts: ['/push-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5MB
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.qrserver\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'qr-codes',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
            },
          },
        ],
      },
    }),
  ],

  resolve: {
    alias: {
      '@': '/src',
      '@components': '/src/components',
      '@context': '/src/context',
      '@utils': '/src/utils',
      '@api': '/src/api',
    },
  },

  // Development server configuration
  server: {
    port: 5174,
    strictPort: true, // Will try next port if 5174 is busy
    headers: {
      'Cache-Control': 'no-cache',
    },
  },

  // Experimental features for better performance
  experimental: {
    // Enable rendering of built-in components as HTML for faster initial paint
    renderBuiltUrl: (fileName, { hostType }) => {
      if (hostType === 'js') return { js: fileName };
      if (hostType === 'css') return { css: fileName };
    },
  },

  // CSS optimization
  css: {
    devSourcemap: true,
    // Enable CSS modules if needed
    // modules: {},
  },

  // Preview server for production build testing
  preview: {
    port: 4174,
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  },
}));
