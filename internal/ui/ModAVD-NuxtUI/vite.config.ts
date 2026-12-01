import { fileURLToPath } from 'node:url'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const icons: string[] = [
  'lucide:plus', 'lucide:x', 'lucide:check', 'lucide:check-circle-2', 'lucide:chevron-down',
  'lucide:chevron-right', 'lucide:chevron-left', 'lucide:trash-2', 'lucide:sliders-horizontal',
  'lucide:activity', 'lucide:play', 'lucide:square', 'lucide:rotate-cw', 'lucide:power',
  'lucide:monitor', 'lucide:monitor-play', 'lucide:cpu', 'lucide:memory-stick', 'lucide:hard-drive',
  'lucide:shield-check', 'lucide:shield-alert', 'lucide:alert-triangle', 'lucide:alert-circle',
  'lucide:folder-open', 'lucide:sun', 'lucide:moon', 'lucide:laptop', 'lucide:layout-grid',
  'lucide:list', 'lucide:search', 'lucide:sparkles', 'lucide:terminal', 'lucide:globe',
  'lucide:network', 'lucide:package', 'lucide:download', 'lucide:copy', 'lucide:more-horizontal',
  'lucide:more-vertical', 'lucide:settings', 'lucide:volume-2', 'lucide:volume-x',
  'lucide:smartphone', 'lucide:tablet', 'lucide:layers', 'lucide:zap', 'lucide:gauge',
  'lucide:clock', 'lucide:file-text', 'lucide:refresh-cw', 'lucide:external-link',
  'lucide:eye', 'lucide:wrench', 'lucide:palette', 'lucide:command', 'lucide:info',
  'lucide:store', 'lucide:boxes', 'lucide:wifi', 'lucide:wifi-off', 'lucide:radio',
  'lucide:server', 'lucide:database', 'lucide:flame', 'lucide:rocket', 'lucide:compass',
  'lucide:maximize-2', 'lucide:camera', 'lucide:upload', 'lucide:filter', 'lucide:check-check',
  'lucide:circle-dot', 'lucide:loader-2', 'lucide:x-circle', 'lucide:arrow-up-right',
  'lucide:minus', 'lucide:life-buoy', 'lucide:bug', 'lucide:clipboard-copy', 'lucide:chevron-up',
]

export default defineConfig(({ mode }) => ({
  base: mode === 'standalone' ? '/' : mode === 'manager' ? '/nuxtui-manager/' : '/dev/nuxtui/',
  plugins: [
    vue(),
    ui({
      router: false,
      colorMode: false,
      icon: {
        mode: 'svg',
        clientBundle: { scan: true, icons },
      },
    }),
  ],
  resolve: {
    alias: [{
      // Nuxt UI 4.13.1 inserts its palette as inline styles. Go only serves same-origin stylesheets.
      find: /^.*[\\/]@nuxt[\\/]ui[\\/]dist[\\/]runtime[\\/]plugins[\\/]colors\.js$/,
      replacement: fileURLToPath(new URL('./src/static-theme.ts', import.meta.url)),
    }],
  },
  build: {
    ...(mode === 'standalone' ? {
      outDir: 'dist-standalone',
    } : mode === 'manager' ? {
      outDir: 'dist-manager',
      manifest: 'manifest.json',
      rolldownOptions: { input: fileURLToPath(new URL('./src/manager.ts', import.meta.url)) },
    } : {
      outDir: fileURLToPath(new URL('../web/dev/nuxtui/', import.meta.url)),
    }),
    emptyOutDir: true,
  },
}))
