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
