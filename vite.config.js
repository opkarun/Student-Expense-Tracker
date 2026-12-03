import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const pages = ['index', 'expenses', 'analytics', 'goals', 'login', 'onboarding', 'guest-loading'];
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: Object.fromEntries(pages.map(page => [
    page, fileURLToPath(new URL(`./${page}.html`, import.meta.url))
  ])) } }
});
