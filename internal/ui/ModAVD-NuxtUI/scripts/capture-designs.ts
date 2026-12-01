import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

interface CspRecord {
  target: string
  viol: string[]
}

const outDir = resolve(process.argv[2] || './screenshots')
mkdirSync(outDir, { recursive: true })

const contentSecurityPolicy =
  "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

const designs = (process.argv[3] || 'v1,v1-glass').split(',').filter(Boolean)
const themes: Array<'light' | 'dark'> = ['light', 'dark']
const views = [
  { key: 'instances', query: 'view=instances' },
  { key: 'create', query: 'view=instances&dialog=create' },
  { key: 'settings', query: 'view=instances&dialog=settings' },
  { key: 'manager-settings', query: 'view=instances&dialog=manager-settings' },
  { key: 'diagnostics', query: 'view=diagnostics' },
  { key: 'activity', query: 'view=activity' },
]

const server = await preview({
  configFile: 'vite.config.ts',
  preview: {
    host: '127.0.0.1',
    port: 0,
    headers: { 'Content-Security-Policy': contentSecurityPolicy },
  },
})

const baseUrl = server.resolvedUrls?.local[0]
if (!baseUrl) throw new Error('Vite preview did not expose a local URL')
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(12000)

const errors: string[] = []
const externalRequests: string[] = []
const cspViolations: CspRecord[] = []

await page.route('**/*', (route) => {
  if (new URL(route.request().url()).origin === new URL(baseUrl).origin) return route.continue()
  externalRequests.push(route.request().url())
  return route.abort()
})
page.on('pageerror', (err) => errors.push(err.message))
await page.addInitScript(() => {
  const win = window as unknown as { __csp: string[] }
  win.__csp = []
  document.addEventListener('securitypolicyviolation', (e) => {
    win.__csp.push(`${e.violatedDirective}: ${e.blockedURI}`)
  })
})

try {
  for (const design of designs) {
    for (const view of views) {
      for (const theme of themes) {
        const target = `${baseUrl}?design=${design}&theme=${theme}&${view.query}&chrome=clean`
        await page.emulateMedia({ colorScheme: theme })
        const res = await page.goto(target, { waitUntil: 'networkidle' })
        if (!res || res.status() !== 200) {
          throw new Error(`Failed to load ${target}: status ${res?.status()}`)
        }
        await page.waitForTimeout(350)
        const viol = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp || [])
        if (viol.length) cspViolations.push({ target, viol })

        const filename = `${design}-${view.key}-${theme}.png`
        await page.screenshot({ path: join(outDir, filename), fullPage: false })
        console.log(`Captured ${filename}`)
      }
    }
  }
} finally {
  await browser.close()
  server.httpServer.close()
}

if (errors.length || externalRequests.length || cspViolations.length) {
  console.error(JSON.stringify({ errors, externalRequests, cspViolations }, null, 2))
  process.exit(1)
}
console.log(`All ${designs.length * views.length * themes.length} screenshots captured cleanly in ${outDir} (0 errors, 0 external requests, 0 CSP violations).`)
