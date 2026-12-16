import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  alias: { $lib: 'src/lib' },
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'Perch',
    description:
      'Your bookmarks as a desktop on every new tab: spaces, collections like a reading queue, widgets and windows.',
    homepage_url: 'https://github.com/tobiasSviderski/perch',
    // Why each one is needed: see docs/permissions.md.
    permissions: ['bookmarks', 'storage', 'tabs', 'tabGroups'],
    // Asked for only when you open the History tab.
    optional_permissions: ['history'],
    browser_specific_settings: {
      gecko: {
        // Fixed forever once uploaded: updates and saved data are tied to it.
        id: 'perch@tobiassviderski',
        // 140 is the first Firefox that shows the data declaration below by itself.
        strict_min_version: '140.0',
        // Perch sends nothing anywhere: everything stays in the browser.
        data_collection_permissions: { required: ['none'] },
      },
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});