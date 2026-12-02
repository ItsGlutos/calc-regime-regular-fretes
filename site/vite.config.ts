import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const siteUrl = process.env.VITE_SITE_URL || 'https://itsglutos.github.io/frete-liquido/';

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    {
      name: 'site-url-tokens',
      transformIndexHtml(html) {
        return html.replaceAll('__SITE_URL__', siteUrl);
      }
    }
  ],
  base: command === 'serve' ? '/' : process.env.VITE_BASE || '/frete-liquido/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048
  }
}));
