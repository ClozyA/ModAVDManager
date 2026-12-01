import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const contentSecurityPolicy =
  "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

test('renders V1 normal and V1 liquid glass in light/dark mode offline with zero CSP violations', async (t) => {
  const server = await preview({
    configFile: 'vite.config.js',
    preview: { host: '127.0.0.1', port: 0, headers: { 'Content-Security-Policy': contentSecurityPolicy } },
  })
  t.after(() => server.close())
  const baseUrl = server.resolvedUrls.local[0]

  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(10000)

  const externalRequests = []
  const scriptErrors = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === new URL(baseUrl).origin) return route.continue()
    externalRequests.push(route.request().url())
    return route.abort()
  })
  page.on('pageerror', (error) => scriptErrors.push(error.message))
  await page.addInitScript(() => {
    window.cspViolations = []
    document.addEventListener('securitypolicyviolation', (event) => {
      window.cspViolations.push(`${event.violatedDirective}: ${event.blockedURI}`)
    })
  })

  for (const design of ['v1', 'v1-glass']) {
    for (const theme of ['light', 'dark']) {
      const response = await page.goto(`${baseUrl}?design=${design}&theme=${theme}`)
      assert.equal(response.status(), 200)
      assert.equal(response.headers()['content-security-policy'], contentSecurityPolicy)
      assert.equal(await page.evaluate(() => document.documentElement.dataset.design), design)
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark')
    }
  }

  // Verify create-instance modal flow on V1
  await page.goto(`${baseUrl}?design=v1&theme=light`)
  await page.getByRole('button', { name: '新建实例' }).first().click()
  const dialog = page.getByRole('dialog', { name: '新建模拟器实例' })
  await dialog.waitFor()
  await dialog.getByRole('button', { name: '立即创建实例' }).click()
  await dialog.waitFor({ state: 'hidden' })

  assert.deepEqual(await page.evaluate(() => window.cspViolations), [])
  assert.deepEqual(externalRequests, [])
  assert.deepEqual(scriptErrors, [])
})
