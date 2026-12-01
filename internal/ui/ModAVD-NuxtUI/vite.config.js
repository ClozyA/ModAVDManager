import { fileURLToPath } from 'node:url'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: mode === 'manager' ? '/nuxtui-manager/' : '/dev/nuxtui/',
  plugins: [
    vue(),
    ui({
      router: false,
      colorMode: false,
      icon: {
        mode: 'svg',
        clientBundle: { scan: true, icons: ['lucide:plus', 'lucide:x', 'lucide:check', 'lucide:chevron-down', 'lucide:trash-2', 'lucide:sliders-horizontal', 'lucide:activity'] },
      },
    }),
  ],
  resolve: {
    alias: [{
      // Nuxt UI 4.13.1 inserts its palette as inline styles. Go only serves same-origin stylesheets.
      find: /^.*[\\/]@nuxt[\\/]ui[\\/]dist[\\/]runtime[\\/]plugins[\\/]colors\.js$/,
      replacement: fileURLToPath(new URL('./src/static-theme.js', import.meta.url)),
    }],
  },
  build: {
    ...(mode === 'manager' ? {
      outDir: 'dist-manager',
      manifest: 'manifest.json',
      rolldownOptions: { input: fileURLToPath(new URL('./src/manager.js', import.meta.url)) },
    } : {
      outDir: fileURLToPath(new URL('../web/dev/nuxtui/', import.meta.url)),
    }),
    emptyOutDir: true,
  },
}))
