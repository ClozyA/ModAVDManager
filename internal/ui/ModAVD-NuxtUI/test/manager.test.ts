import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium, type Locator } from 'playwright-core'

test('Nuxt UI controls drive the original manager against its development mock', async (t) => {
  const managerUrl = process.env.MODAVD_MANAGER_URL
  assert.ok(managerUrl, 'MODAVD_MANAGER_URL must be set')
  const url = new URL(managerUrl)
  assert.equal(url.hostname, '127.0.0.1')
  url.searchParams.set('mock', 'normal')

  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(12000)
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.addInitScript(() => {
    const win = window as unknown as { cspViolations: string[] }
    win.cspViolations = []
    addEventListener('securitypolicyviolation', (event) => win.cspViolations.push(event.violatedDirective))
  })

  const response = await page.goto(url.href)
  assert.ok(response)
  assert.equal(response.status(), 200)
  assert.equal(await page.title(), 'ModAVD-NuxtUI')
  const cards = page.locator('#grid article.card:not(.skel)')
  await cards.first().waitFor()
  assert.ok(await cards.count())

  const toolbarButtons = ['updChip', 'actBtn', 'deleteManyBtn', 'createBtn']
  async function checkPalette(): Promise<string[][]> {
    const palette = await page.waitForFunction((ids: string[]) => {
      const paint = (button: Element | null) => {
        if (!button) return ['', '', '']
        const style = getComputedStyle(button)
        return [style.backgroundColor, style.color, style.borderTopColor]
      }
      const expected = ids.map((id) => paint(document.getElementById(id)))
      const actual = ids.map((id) => paint(document.querySelector(`[data-nuxt-action="${id}"]`)))
      return JSON.stringify(expected) === JSON.stringify(actual) ? actual : false
    }, toolbarButtons)
    return (await palette.jsonValue()) as string[][]
  }

  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.locator('#themeSeg [data-v="light"]').click()
  const lightPalette = await checkPalette()
  await page.locator('#themeSeg [data-v="dark"]').click()
  const darkPalette = await checkPalette()
  assert.notDeepEqual(lightPalette, darkPalette)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.locator('#themeSeg [data-v="system"]').click()
  assert.deepEqual(await checkPalette(), darkPalette)
  await page.emulateMedia({ colorScheme: 'light' })
  assert.deepEqual(await checkPalette(), lightPalette)

  await page.getByRole('radio', { name: '列表', exact: true }).click()
  await page.locator('#grid.is-list').waitFor()
  await page.getByRole('radio', { name: '卡片', exact: true }).click()
  await page.locator('#grid:not(.is-list)').waitFor()

  const close = async (dialog: Locator): Promise<void> => {
    await dialog.locator('.dlg-x').click()
    await dialog.waitFor({ state: 'hidden' })
  }

  await page.locator('#checkChip').click()
  await close(page.getByRole('dialog', { name: '电脑检查' }))
  await page.locator('[data-nuxt-action="updChip"]').click()
  await close(page.getByRole('dialog', { name: '设置', exact: true }))
  await page.locator('[data-nuxt-action="actBtn"]').click()
  await close(page.getByRole('dialog', { name: '活动', exact: true }))
  await page.locator('[data-nuxt-action="deleteManyBtn"]').click()
  await close(page.getByRole('alertdialog', { name: '批量删除实例' }))

  const create = page.locator('[data-nuxt-action="createBtn"]')
  await create.locator('svg').waitFor()
  await create.click()
  const creation = page.getByRole('dialog', { name: '新建实例' })
  await creation.getByLabel('名称', { exact: true }).fill('Nuxt UI 测试实例')
  await creation.getByRole('button', { name: '新建', exact: true }).click()
  const card = cards.filter({ hasText: 'Nuxt UI 测试实例' })
  await card.waitFor()
  await creation.waitFor({ state: 'hidden' })

  const openCardMenu = () => card.locator('.act-more').click()
  await openCardMenu()
  await page.getByRole('menuitem', { name: /^设置/ }).click()
  const settings = page.getByRole('dialog', { name: '设置', exact: true })
  await settings.locator('#s-title').fill('Nuxt UI 已保存')
  await settings.locator('.dlg-foot button[type="submit"]').click()
  await settings.waitFor({ state: 'hidden' })

  const renamed = cards.filter({ hasText: 'Nuxt UI 已保存' })
  await renamed.getByRole('button', { name: '开机', exact: true }).click()
  await renamed.getByRole('button', { name: '关机', exact: true }).click()
  await renamed.getByRole('button', { name: '开机', exact: true }).waitFor()
  await renamed.locator('.act-more').click()
  await page.getByRole('menuitem', { name: /^删除/ }).click()
  const deletion = page.getByRole('alertdialog', { name: '删除实例？' })
  const confirmDelete = deletion.locator('button[type="submit"]')
  assert.equal(await confirmDelete.isDisabled(), true)
  await deletion.getByRole('checkbox').check()
  await confirmDelete.click()
  await renamed.waitFor({ state: 'hidden' })

  assert.deepEqual(pageErrors, [])
  assert.deepEqual(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations), [])
})
