import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

interface ManifestEntry {
  file?: string
  css?: string[]
}

const target = process.argv[2]
if (!target) throw new Error('Pass the web directory of the manager build checkout.')

const web = resolve(target)
const entry = join(web, 'index.html')
const bundle = join(import.meta.dirname, 'dist-manager')
const destination = join(web, 'nuxtui-manager')
const manifest = JSON.parse(readFileSync(join(bundle, 'manifest.json'), 'utf8')) as Record<string, ManifestEntry>
const manager = manifest['src/manager.ts']
const html = readFileSync(entry, 'utf8')
if (!manager?.file || !manager.css?.length || !html.includes('src="/js/app.js"') || !html.includes('</head>') || !html.includes('</body>')) {
  throw new Error('The Nuxt bundle or the original manager entry is incomplete.')
}
if (existsSync(destination) || html.includes('id="nuxt-manager-actions"')) {
  throw new Error('Assemble the Nuxt bundle in a fresh build checkout.')
}

cpSync(join(bundle, 'assets'), join(destination, 'assets'), { recursive: true, errorOnExist: true })
const assets = manager.css.map((file) => `<link rel="stylesheet" href="/nuxtui-manager/${file}">`)
assets.push(`<script type="module" src="/nuxtui-manager/${manager.file}"></script>`)
writeFileSync(entry, html
  .replace('<title>ModAVD</title>', '<title>ModAVD-NuxtUI</title>')
  .replace('</head>', `${assets.join('\n')}\n</head>`)
  .replace('</body>', '<div id="nuxt-manager-actions"></div>\n</body>'))
