import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const contentSecurityPolicy = "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"

test('opens the instance dialog, validates input, cancels and submits offline', async (t) => {
  let url = process.env.MODAVD_UI_TEST_URL
  if (!url) {
    const server = await preview({
      configFile: 'vite.config.js',
      preview: { host: '127.0.0.1', port: 0, headers: { 'Content-Security-Policy': contentSecurityPolicy } },
    })
    t.after(() => server.close())
    url = server.resolvedUrls.local[0]
  }

  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)

  const externalRequests = []
  const scriptErrors = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === new URL(url).origin) return route.continue()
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

  if (process.env.MODAVD_UI_TEST_TOKEN) {
    const login = new URL(url)
    login.searchParams.set('t', process.env.MODAVD_UI_TEST_TOKEN)
    const authenticated = await page.request.get(login.href).catch(() => {
      throw new Error('Could not complete the ModAVD login request.')
    })
    assert.equal(authenticated.status(), 200)
  }

  const response = await page.goto(url)
  assert.equal(response.status(), 200)
  assert.equal(response.headers()['content-security-policy'], contentSecurityPolicy)
  if (process.env.MODAVD_UI_EXPECT_ROOT) {
    const root = page.getByTestId('avd-root')
    await root.waitFor()
    assert.equal(await root.innerText(), process.env.MODAVD_UI_EXPECT_ROOT)
    const instances = page.getByRole('region', { name: '现有实例' }).getByRole('listitem')
    assert.equal(await instances.count(), Number(process.env.MODAVD_UI_EXPECT_INSTANCES))
  }
  const open = page.getByRole('button', { name: '新建实例' })
  const dialog = page.getByRole('dialog', { name: '新建实例' })
  const name = dialog.getByRole('textbox', { name: '实例名称' })
  const submit = dialog.getByRole('button', { name: '提交测试' })

  await open.locator('svg').waitFor()
  assert.notEqual(await open.evaluate((button) => getComputedStyle(button).backgroundColor), 'rgba(0, 0, 0, 0)')
  await open.click()
  await submit.click()
  await dialog.getByText('请输入实例名称', { exact: true }).waitFor()
  await name.fill('取消测试')
  await dialog.getByRole('button', { name: '取消' }).click()
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('status').count(), 0)

  await open.click()
  assert.equal(await name.inputValue(), '')
  await name.fill('测试实例')
  await dialog.getByRole('combobox', { name: '内存' }).click()
  await page.getByRole('option', { name: '8 GB' }).click()
  await submit.click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByRole('status').getByText('已提交测试：测试实例，8 GB 内存。').waitFor()

  assert.deepEqual(await page.evaluate(() => window.cspViolations), [])
  assert.deepEqual(externalRequests, [])
  assert.deepEqual(scriptErrors, [])
})
