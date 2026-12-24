import { expect, test } from '@playwright/test'

test('public homepage renders', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle(/Anping Yuanquan Metals/)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /Professional Metal Grating & Wire Mesh Solutions/i,
    }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /products/i }).first()).toBeVisible()
})

test('admin login page renders', async ({ page }) => {
  await page.goto('/admin/login')

  await expect(page.getByRole('heading', { name: '管理后台' })).toBeVisible()
  await expect(page.getByPlaceholder('请输入用户名')).toBeVisible()
  await expect(page.getByPlaceholder('请输入密码')).toBeVisible()
  await expect(page.getByRole('button', { name: '登录' })).toBeVisible()
})

test('primary navigation opens the about page', async ({ page }) => {
  await page.goto('/')

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'About Us' })
    .click()

  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1, name: /About YQ Wire Mesh/i })).toBeVisible()
})

test('desktop and mobile screenshots render', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.locator('#app')).toBeVisible()
  await page.locator('.featured-card').first().waitFor()
  await page.waitForTimeout(500)

  const desktop = await page.screenshot({ fullPage: true })
  expect(desktop.byteLength).toBeGreaterThan(10_000)
  await testInfo.attach('homepage-desktop.png', {
    body: desktop,
    contentType: 'image/png',
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator('#app')).toBeVisible()
  await page.locator('.featured-card').first().waitFor()
  await page.waitForTimeout(500)

  const mobile = await page.screenshot({ fullPage: true })
  expect(mobile.byteLength).toBeGreaterThan(5_000)
  await testInfo.attach('homepage-mobile.png', {
    body: mobile,
    contentType: 'image/png',
  })
})
