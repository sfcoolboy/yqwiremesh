import { expect, test, type Page } from '@playwright/test'

const pixelPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=',
  'base64',
)

async function mockPublicApi(page: Page) {
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!path.startsWith('/api/')) {
      await route.fallback()
      return
    }

    if (path === '/api/products/hot-dip-galvanized-steel-wire') {
      await route.fulfill({
        json: {
          id: 1,
          name: 'Hot-dip Galvanized Steel Wire',
          slug: 'hot-dip-galvanized-steel-wire',
          categoryId: 2,
          categorySlug: 'galvanized-steel-wire',
          imageUrl: '/uploads/test.png',
          description: 'High tensile galvanized wire for construction.',
          specs: JSON.stringify({ 1: '1.4 - 4.0', 2: '900 - 2200', 3: '60 - 180' }),
        },
      })
      return
    }

    if (path === '/api/products') {
      await route.fulfill({
        json: [
          {
            id: 1,
            name: 'Hot-dip Galvanized Steel Wire',
            slug: 'hot-dip-galvanized-steel-wire',
            categoryId: 2,
            categorySlug: 'galvanized-steel-wire',
            imageUrl: '/uploads/test.png',
            specs: JSON.stringify({ 1: '1.4 - 4.0' }),
          },
          {
            id: 2,
            name: 'Welded Steel Grating',
            slug: 'welded-steel-grating',
            categoryId: 1,
            categorySlug: 'steel-grating',
            imageUrl: '/uploads/test.png',
            specs: JSON.stringify({ 1: '25 x 25' }),
          },
        ],
      })
      return
    }

    if (path === '/api/categories/tree') {
      await route.fulfill({
        json: [
          { id: 1, nameEn: 'Steel Grating', slug: 'steel-grating', children: [] },
          { id: 2, nameEn: 'Galvanized Steel Wire', slug: 'galvanized-steel-wire', children: [] },
        ],
      })
      return
    }

    if (path === '/api/categories/list/PRODUCT') {
      await route.fulfill({
        json: [
          {
            id: 2,
            nameEn: 'Galvanized Steel Wire',
            slug: 'galvanized-steel-wire',
            specs: JSON.stringify([
              { id: 1, name: 'Wire Diameter', unit: 'mm', enabled: true },
              { id: 2, name: 'Tensile Strength', unit: 'MPa', enabled: true },
            ]),
          },
        ],
      })
      return
    }

    if (path === '/api/categories/list/NEWS') {
      await route.fulfill({
        json: [
          { id: 9, nameEn: 'Company News' },
          { id: 10, nameEn: 'Industry News' },
        ],
      })
      return
    }

    if (path === '/api/settings/public') {
      await route.fulfill({ json: {} })
      return
    }

    if (path === '/api/news') {
      await route.fulfill({
        json: [
          {
            id: 1,
            title: 'Factory update',
            slug: 'factory-update',
            summary: 'Production update',
            category: 'Company News',
            coverImageUrl: '/uploads/test.png',
            publishDate: '2026-11-14T00:00:00',
            viewCount: 10,
          },
          {
            id: 2,
            title: 'Export update',
            slug: 'export-update',
            summary: 'Shipment update',
            category: 'Industry News',
            coverImageUrl: '/uploads/test.png',
            publishDate: '2026-11-13T00:00:00',
            viewCount: 5,
          },
        ],
      })
      return
    }

    if (path === '/api/news/factory-update') {
      await route.fulfill({
        json: {
          id: 1,
          title: 'Factory update',
          slug: 'factory-update',
          category: 'Company News',
          coverImageUrl: '/uploads/test.png',
          publishDate: '2026-11-14T00:00:00',
          content: '<p>Factory update body</p>',
        },
      })
      return
    }

    if (path === '/api/page-heroes' || path.startsWith('/api/page-heroes/')) {
      await route.fulfill({ json: [] })
      return
    }

    await route.fulfill({ json: [] })
  })

  await page.route('**/uploads/test.png', async (route) => {
    await route.fulfill({ body: pixelPng, contentType: 'image/png' })
  })
}

test('home page follows the public design tokens', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/')
  await page.locator('.yq-product-card').first().waitFor()

  const result = await page.evaluate(() => {
    const container = document.querySelector('.yq-container')!.getBoundingClientRect()
    return {
      h1Count: document.querySelectorAll('h1').length,
      containerWidth: Math.round(container.width),
      fontFamily: getComputedStyle(document.body).fontFamily,
      bodyText: getComputedStyle(document.querySelector('.yq-main')!).fontSize,
      stats: document.querySelectorAll('.stat-card').length,
      products: document.querySelectorAll('.yq-product-card').length,
      apps: document.querySelectorAll('.app-card').length,
      footerCols: document.querySelectorAll('.footer-col').length,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    }
  })

  expect(result.h1Count).toBe(1)
  expect(result.containerWidth).toBe(929)
  expect(result.fontFamily).toContain('Montserrat')
  expect(result.bodyText).toBe('18px')
  expect(result.stats).toBe(4)
  expect(result.products).toBe(2)
  expect(result.apps).toBe(3)
  expect(result.footerCols).toBe(4)
  expect(result.scrollWidth).toBe(result.viewportWidth)
})

test('desktop navigation opens a hover dropdown', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()

  const trigger = page.locator('.nav-drop-trigger')
  await trigger.hover()
  await expect(page.locator('.nav-drop')).toBeVisible()
  await expect(page.locator('.nav-drop').getByRole('link', { name: 'Steel Grating' })).toBeVisible()
})

test('product detail uses two columns, grouped specs and related products', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/products/galvanized-steel-wire/hot-dip-galvanized-steel-wire')
  await page.getByRole('heading', { level: 1, name: 'Hot-dip Galvanized Steel Wire' }).waitFor()

  const layout = await page.evaluate(() => {
    const top = document.querySelector('.detail-top') as HTMLElement
    const gallery = document.querySelector('.gallery')!.getBoundingClientRect()
    const info = document.querySelector('.info')!.getBoundingClientRect()
    return {
      columns: getComputedStyle(top).gridTemplateColumns.split(' ').length,
      galleryWidth: Math.round(gallery.width),
      infoWidth: Math.round(info.width),
      groups: [...document.querySelectorAll('.yq-table .group th')].map((el) => el.textContent?.trim()),
      related: document.querySelectorAll('.related .yq-product-card').length,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    }
  })

  expect(layout.columns).toBe(2)
  expect(layout.galleryWidth).toBe(400)
  expect(layout.infoWidth).toBeGreaterThan(layout.galleryWidth)
  expect(layout.groups.length).toBeGreaterThan(0)
  expect(layout.related).toBeGreaterThan(0)
  expect(layout.scrollWidth).toBe(layout.viewportWidth)
})

test('news list is two-column with search and popular posts', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/news')
  await page.locator('.yq-news-card').first().waitFor()

  await expect(page.locator('.news-side')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Popular Posts' })).toBeVisible()
  await page.locator('.yq-search input').fill('factory')
  await expect(page.locator('.yq-news-card')).toHaveCount(1)

  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(scroll).toBeLessThanOrEqual(1)
})

test('mobile has no horizontal scroll and the drawer navigation works', async ({ page }) => {
  await mockPublicApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.burger').click()
  await expect(page.locator('.drawer.open')).toBeVisible()
  await expect(page.locator('.drawer-sub a').first()).toBeVisible()
  await page.locator('.drawer-close').click()
  await expect(page.locator('.drawer.open')).toHaveCount(0)

  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(scroll).toBeLessThanOrEqual(1)
})
