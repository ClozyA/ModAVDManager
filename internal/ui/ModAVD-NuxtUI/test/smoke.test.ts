import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const contentSecurityPolicy =
  "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

test('renders V1 normal and V1 liquid glass with UI/UX interactions offline and zero CSP violations', async (t) => {
  const server = await preview({
    configFile: 'vite.config.ts',
    preview: { host: '127.0.0.1', port: 0, headers: { 'Content-Security-Policy': contentSecurityPolicy } },
  })
  t.after(() => server.close())
  const baseUrl = server.resolvedUrls?.local[0]
  assert.ok(baseUrl, 'Vite preview must expose a local URL')

  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(10000)

  const externalRequests: string[] = []
  const scriptErrors: string[] = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === new URL(baseUrl).origin) return route.continue()
    externalRequests.push(route.request().url())
    return route.abort()
  })
  page.on('pageerror', (error) => scriptErrors.push(error.message))
  await page.addInitScript(() => {
    const win = window as unknown as { cspViolations: string[] }
    win.cspViolations = []
    document.addEventListener('securitypolicyviolation', (event) => {
      win.cspViolations.push(`${event.violatedDirective}: ${event.blockedURI}`)
    })
  })

  for (const design of ['v1', 'v1-glass'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      const response = await page.goto(`${baseUrl}?design=${design}&theme=${theme}&mock=1`)
      assert.ok(response)
      assert.equal(response.status(), 200)
      assert.equal(response.headers()['content-security-policy'], contentSecurityPolicy)
      assert.equal(await page.evaluate(() => document.documentElement.dataset.design), design)
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), theme === 'dark')
    }
  }

  // Verify #315 (G badge), KernelSU badge, #305 (no GLES 3.2 on card), #376 (ADB copy notice), Card/List switch
  await page.goto(`${baseUrl}?design=v1&theme=light&mock=1`)
  assert.ok(await page.locator('[aria-label="已装 Google Play 商店"]').first().isVisible())
  assert.ok(await page.locator('[aria-label="已启用 KernelSU"]').first().isVisible())
  assert.equal(await page.getByText('GLES 3.2').count(), 0)
  await page.locator('[aria-label="复制 ADB 地址 127.0.0.1:20001"]').click()
  await page.getByText('已复制 127.0.0.1:20001').waitFor()
  await page.getByRole('button', { name: '列表' }).click()
  await page.getByRole('button', { name: '卡片' }).click()

  // Verify unified Play Store + KernelSU items in instance dropdown menu
  await page.locator('article button[aria-haspopup="menu"]').first().click()
  await page.getByRole('menuitem', { name: '移除 Google Play 商店…' }).waitFor()
  await page.getByRole('menuitem', { name: '导入 KernelSU 模块…' }).click()
  const ksuModDlg = page.getByRole('dialog', { name: 'KernelSU 模块管理' })
  await ksuModDlg.waitFor()
  await ksuModDlg.getByText('ReZygisk', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await ksuModDlg.waitFor({ state: 'hidden' })

  // Verify create-instance modal (including USelect dropdown inside modal and manual disk GB input)
  await page.getByRole('button', { name: '新建实例' }).first().click()
  const dialog = page.getByRole('dialog', { name: '新建模拟器实例' })
  await dialog.waitFor()
  const memTrigger = page.locator('[role="dialog"] button[role="combobox"]').first()
  await memTrigger.click()
  await page.getByRole('option', { name: '8 GB' }).click()
  assert.match((await memTrigger.textContent()) || '', /8 GB/)
  await dialog.getByRole('button', { name: '固定容量' }).click()
  await dialog.getByText('容量上限 (GB)').waitFor()
  await dialog.getByRole('button', { name: '立即创建实例' }).click()
  await dialog.waitFor({ state: 'hidden' })

  // Verify #381 deep links (?open=check -> diagnostics + unified optional components (Play Store + KernelSU) + #379 fetch modal + #316 collect modal)
  await page.goto(`${baseUrl}?design=v1-glass&theme=light&mock=1&open=check`)
  await page.getByText('问题反馈与电脑检查').waitFor()
  await page.getByText('Google Play 商店服务').waitFor()
  await page.getByText('KernelSU 组件（实验）').waitFor()
  await page.getByRole('button', { name: '补全组件…' }).click()
  const fetchDlg = page.getByRole('dialog', { name: '补全组件' })
  await fetchDlg.waitFor()
  await page.keyboard.press('Escape')
  await fetchDlg.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: '收集问题信息…' }).click()
  const collectDlg = page.getByRole('dialog', { name: '收集问题信息' })
  await collectDlg.waitFor()
  await page.keyboard.press('Escape')
  await collectDlg.waitFor({ state: 'hidden' })

  await page.goto(`${baseUrl}?design=v1&theme=dark&mock=1&open=update`)
  const settingsDlg = page.getByRole('dialog', { name: '设置' })
  await settingsDlg.waitFor()
  // Verify toast notice stays above modal overlay when clicking update check inside an open modal
  await settingsDlg.getByRole('button', { name: '检查' }).click()
  const notice = page.locator('[role="status"]').first()
  await notice.waitFor()
  const noticeZ = await notice.evaluate((el) => Number(getComputedStyle(el).zIndex))
  const dlgZ = await settingsDlg.evaluate((el) => Number(getComputedStyle(el).zIndex))
  assert.ok(noticeZ > dlgZ, `expected toast z-index (${noticeZ}) > dialog z-index (${dlgZ})`)

  assert.deepEqual(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations), [])
  assert.deepEqual(externalRequests, [])
  assert.deepEqual(scriptErrors, [])
})
