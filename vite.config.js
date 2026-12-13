import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const LIVE_PROXY = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/uploads': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/agmarknet-api': {
    target: 'https://api.agmarknet.gov.in',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/agmarknet-api/, ''),
    headers: {
      Origin: 'https://www.agmarknet.gov.in',
      Referer: 'https://www.agmarknet.gov.in/',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
  },
  '/news-rss': {
    target: 'https://news.google.com',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/news-rss/, ''),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
  },
  '/ddg-api': {
    target: 'https://api.duckduckgo.com',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/ddg-api/, ''),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
  },
};

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['Assets/logo.png'],
      manifest: {
        name: 'AgriConnect - Smart Farming Community',
        short_name: 'AgriConnect',
        description:
          'Smart farming marketplace, live APMC mandi prices, weather advisories, government schemes & rural farming community.',
        theme_color: '#1F5132',
        background_color: '#F4F6F0',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'Assets/logo.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'Assets/logo.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,webp,svg}'],
        maximumFileSizeToCacheInBytes: 3_000_000,
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/weather') ||
              url.pathname.startsWith('/api/external/') ||
              url.pathname.startsWith('/api/marketplace/bootstrap') ||
              url.pathname.startsWith('/api/community/posts') ||
              url.pathname.startsWith('/api/community/groups'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'agriconnect-api-cache',
              networkTimeoutSeconds: 4,
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: LIVE_PROXY,
  },
  preview: {
    proxy: LIVE_PROXY,
  },
  build: {
    assetsDir: 'static',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/,
            },
            {
              name: 'charts-vendor',
              test: /[\\/]node_modules[\\/](recharts|d3-.*)[\\/]/,
            },
            {
              name: 'network-vendor',
              test: /[\\/]node_modules[\\/](axios|socket\.io-client|engine\.io-client)[\\/]/,
            },
            {
              name: 'i18n-vendor',
              test: /[\\/]node_modules[\\/](i18next|react-i18next)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}', 'tests/**/*.test.{js,mjs}'],
  },
});
