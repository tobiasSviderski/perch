import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// Used by editor tooling (Svelte language server); WXT builds use wxt.config.ts.
export default defineConfig({ plugins: [svelte(), tailwindcss()] });
