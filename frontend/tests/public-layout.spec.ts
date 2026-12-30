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

    if (path === '/api/public/navigation') {
      await route.fulfill({
        json: [
          { id: 1, label: 'Cable', itemType: 'GROUP', path: '/cable', groupSlug: 'cable', panelNote: 'Cable note', categories: [{ id: 2, name: 'Galvanized Steel Wire', slug: 'galvanized-steel-wire', products: [{ id: 1, name: 'Hot-dip Galvanized Steel Wire', slug: 'hot-dip-galvanized-steel-wire', categorySlug: 'galvanized-steel-wire', imageUrl: '/uploads/test.png' }] }] },
          { id: 2, label: 'Steel Member', itemType: 'GROUP', path: '/steel-member', groupSlug: 'steel-member', categories: [{ id: 1, name: 'Steel Grating', slug: 'steel-grating', products: [{ id: 2, name: 'Welded Steel Grating', slug: 'welded-steel-grating', categorySlug: 'steel-grating', imageUrl: '/uploads/test.png' }] }] },
          { id: 3, label: 'Accessories', itemType: 'GROUP', path: '/accessories', groupSlug: 'accessories', categories: [] },
          { id: 4, label: 'About Us', itemType: 'LINK', path: '/about', children: [{ id: 41, label: 'Company Environment', path: '/factory', icon: 'company' }, { id: 42, label: 'News', path: '/news', icon: 'news' }, { id: 43, label: 'Contact', path: '/contact', icon: 'contact' }] },
        ],
      })
      return
    }

    if (path === '/api/public/nav-groups/cable') {
      await route.fulfill({
        json: {
          group: { id: 1, name: 'Cable', slug: 'cable', description: 'Cable collection', seoTitle: null, seoDescription: null },
          categories: [{ id: 2, name: 'Galvanized Steel Wire', slug: 'galvanized-steel-wire', products: [{ id: 1, name: 'Hot-dip Galvanized Steel Wire', slug: 'hot-dip-galvanized-steel-wire', categorySlug: 'galvanized-steel-wire', imageUrl: '/uploads/test.png' }] }],
        },
      })
      return
    }

    if (path === '/api/factory-images/for-factory' || path === '/api/factory-images/for-home') {
      await route.fulfill({
        json: [
          { id: 51, imageUrl: '/uploads/test.png', caption: 'Factory gallery 1', type: 'factory', showOnFactory: true, showOnHome: true, enabled: true, sort: 1 },
          { id: 52, imageUrl: '/uploads/test.png', caption: 'Factory gallery 2', type: 'factory', showOnFactory: true, showOnHome: true, enabled: true, sort: 2 },
        ],
      })
      return
    }

    if (path === '/api/public/home-news') {
      await route.fulfill({
        json: [
          {
            newsId: 1,
            title: 'Factory update',
            slug: 'factory-update',
            sort: 1,
            images: [
              { id: 11, url: '/uploads/test.png', alt: 'Factory 1', sort: 1 },
              { id: 12, url: '/uploads/test.png', alt: 'Factory 2', sort: 2 },
              { id: 13, url: '/uploads/test.png', alt: 'Factory 3', sort: 3 },
            ],
          },
          {
            newsId: 2,
            title: 'Export update',
            slug: 'export-update',
            sort: 2,
            images: [
              { id: 21, url: '/uploads/test.png', alt: 'Export 1', sort: 1 },
              { id: 22, url: '/uploads/test.png', alt: 'Export 2', sort: 2 },
              { id: 23, url: '/uploads/test.png', alt: 'Export 3', sort: 3 },
              { id: 24, url: '/uploads/test.png', alt: 'Export 4', sort: 4 },
            ],
          },
          {
            newsId: 3,
            title: 'Production update',
            slug: 'yq-new-galvanizing-line',
            sort: 3,
            images: [
              { id: 31, url: '/uploads/test.png', alt: 'Production 1', sort: 1 },
              { id: 32, url: '/uploads/test.png', alt: 'Production 2', sort: 2 },
              { id: 33, url: '/uploads/test.png', alt: 'Production 3', sort: 3 },
            ],
          },
        ],
      })
      return
    }

    if (path === '/api/public/faq') {
      await route.fulfill({
        json: [{ id: 1, name: 'Service & Support', slug: 'service-support', sort: 1, items: [{ id: 1, question: 'How do I request a quote?', answer: '<p>Send your specification through the contact form.</p>', sort: 1 }] }],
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
  await page.locator('.featured-card').first().waitFor()
  await page.locator('.home-news-tabs .tab-button').first().waitFor()

  const result = await page.evaluate(() => {
    const container = document.querySelector('.yq-container')!.getBoundingClientRect()
    return {
      h1Count: document.querySelectorAll('h1').length,
      containerWidth: Math.round(container.width),
      fontFamily: getComputedStyle(document.body).fontFamily,
      bodyText: getComputedStyle(document.querySelector('.yq-main')!).fontSize,
      stats: document.querySelectorAll('.stat-card').length,
      featured: document.querySelectorAll('.featured-card').length,
      apps: document.querySelectorAll('.application-card').length,
      newsTabs: document.querySelectorAll('.home-news-tabs .tab-button').length,
      factoryCards: document.querySelectorAll('.factory-card').length,
      subscribe: document.querySelectorAll('.subscribe-band').length,
      footerCols: document.querySelectorAll('.footer-col').length,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    }
  })

  expect(result.h1Count).toBe(1)
  expect(result.containerWidth).toBe(1464)
  expect(result.fontFamily).toContain('Montserrat')
  expect(result.bodyText).toBe('18px')
  expect(result.stats).toBe(4)
  expect(result.featured).toBe(3)
  expect(result.apps).toBe(5)
  expect(result.newsTabs).toBe(3)
  expect(result.factoryCards).toBeGreaterThanOrEqual(1)
  expect(result.subscribe).toBe(1)
  expect(result.footerCols).toBe(4)
  expect(result.scrollWidth).toBe(result.viewportWidth)
})

test('desktop navigation opens a hover dropdown', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()

  const trigger = page.locator('.nav-item', { hasText: 'Steel Member' }).locator('.nav-link')
  await trigger.hover()
  await expect(page.locator('.mega-panel')).toBeVisible()
  await expect(page.locator('.mega-panel').getByRole('link', { name: 'Welded Steel Grating' })).toBeVisible()
  await expect(page.locator('.main-nav .nav-link')).toHaveCount(4)
  await expect(page.locator('.main-nav .nav-link').first()).toHaveText(/Cable/)
})

test('product detail uses two columns, hidden specs table and related products', async ({ page }) => {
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
      galleryHeight: Math.round(gallery.height),
      mainWidth: Math.round((document.querySelector('.main-img') as HTMLElement).getBoundingClientRect().width),
      mainHeight: Math.round((document.querySelector('.main-img') as HTMLElement).getBoundingClientRect().height),
      thumbs: document.querySelectorAll('.gallery-thumbs button').length,
      infoWidth: Math.round(info.width),
      heroSpecs: document.querySelectorAll('.hero-specs li').length,
      contactButton: document.querySelector('.contact-btn')?.textContent?.trim() || '',
      specSection: document.querySelectorAll('.spec-section').length,
      overviewTitle: document.querySelectorAll('.product-content > h2').length,
      related: document.querySelectorAll('.related .yq-product-card').length,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    }
  })

  expect(layout.columns).toBe(2)
  expect(layout.galleryWidth).toBeGreaterThan(600)
  expect(layout.galleryWidth).toBeLessThan(700)
  expect(Math.abs(layout.mainWidth / layout.mainHeight - 1)).toBeLessThan(0.03)
  expect(layout.thumbs).toBeGreaterThanOrEqual(1)
  expect(layout.infoWidth).toBeGreaterThan(layout.galleryWidth)
  expect(layout.heroSpecs).toBeLessThanOrEqual(5)
  expect(layout.contactButton).toContain('Contact Us')
  expect(layout.specSection).toBe(0)
  expect(layout.overviewTitle).toBe(0)
  expect(layout.related).toBeGreaterThan(0)
  expect(layout.scrollWidth).toBe(layout.viewportWidth)
})

test('news list is two-column with search and popular posts', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/news')
  await page.locator('.news-post-slide').first().waitFor()

  await expect(page.locator('.news-hero-title')).toBeVisible()
  await expect(page.locator('.news-post-right')).toBeVisible()
  await expect(page.locator('.news-post-right .news-post-title')).toHaveText('Popular Posts')
  await page.locator('.news-hero-search input').fill('factory')
  await page.locator('.news-hero-search button').click()
  await expect(page.locator('.news-post-slide')).toHaveCount(1)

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

test('1440 viewport uses the 1200 container and three featured cards', async ({ page }) => {
  await mockPublicApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.featured-card').first().waitFor()

  const layout = await page.evaluate(() => ({
    container: Math.round(document.querySelector('.yq-container')!.getBoundingClientRect().width),
    card: Math.round(document.querySelector('.featured-card')!.getBoundingClientRect().width),
    columns: getComputedStyle(document.querySelector('.featured-grid')!).gridTemplateColumns.split(' ').length,
    scroll: document.documentElement.scrollWidth - innerWidth,
  }))

  expect(layout.container).toBe(1200)
  expect(layout.columns).toBe(3)
  expect(Math.abs(layout.card - 467)).toBeLessThanOrEqual(6)
  expect(layout.scroll).toBe(0)
})

test('contact page renders channels, map block and inquiry form', async ({ page }) => {
  await mockPublicApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/contact')
  await page.locator('.contact-form').waitFor()

  const result = await page.evaluate(() => ({
    h1Count: document.querySelectorAll('h1').length,
    h1: document.querySelector('h1')!.textContent!.trim(),
    fields: document.querySelectorAll('.contact-form .field').length,
    selects: document.querySelectorAll('.contact-form select').length,
    options: document.querySelectorAll('.contact-form select option').length,
    labels: Array.from(document.querySelectorAll('.contact-form label')).map((node) => node.textContent!.trim()),
    mapBlock: document.querySelectorAll('.map-block').length,
    subscribe: document.querySelectorAll('.subscribe-band').length,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    scroll: document.documentElement.scrollWidth - innerWidth,
  }))

  expect(result.h1Count).toBe(1)
  expect(result.h1).toBe('Contact Us')
  expect(result.fields).toBe(6)
  expect(result.selects).toBe(1)
  expect(result.options).toBe(44)
  expect(result.labels).toContain('Phone / WhatsApp / WeChat')
  expect(result.labels).not.toContain('WhatsApp')
  expect(result.labels).not.toContain('WeChat')
  expect(result.labels.join('|')).not.toContain('Interested Product')
  expect(result.mapBlock).toBe(1)
  expect(result.subscribe).toBe(1)
  expect(result.canonical).toContain('/contact')
  expect(result.scroll).toBe(0)
})
test('collection page groups products under the navigation group', async ({ page }) => {
  await mockPublicApi(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/cable')
  await expect(page.getByRole('heading', { level: 1, name: 'Cable' })).toBeVisible()
  await expect(page.locator('.yq-product-card')).toHaveCount(1)
  await expect(page.locator('.group-head h2')).toHaveText('Galvanized Steel Wire')
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(scroll).toBe(0)
})
test('navigation uses one chevron, rotates on hover and animates before navigating', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/')

  const links = page.locator('.main-nav .nav-link')
  await expect(links).toHaveCount(4)
  await expect(page.locator('.main-nav .nav-chevron')).toHaveCount(4)
  await expect(page.locator('.main-nav .chev')).toHaveCount(0)

  const cable = page.locator('.nav-item', { hasText: 'Cable' }).locator('.nav-link')
  const chevron = cable.locator('.nav-chevron')
  const initial = await chevron.evaluate((el) => ({
    transform: getComputedStyle(el).transform,
    color: getComputedStyle(el).color,
  }))
  expect(initial.transform).toBe('none')

  await cable.hover()
  await expect(page.locator('.mega-panel')).toBeVisible()
  await page.waitForTimeout(350)
  const hovered = await chevron.evaluate((el) => ({
    transform: getComputedStyle(el).transform,
    color: getComputedStyle(el).color,
  }))
  expect(hovered.transform).not.toBe('none')
  expect(hovered.color).toBe('rgb(17, 168, 234)')

  await cable.click()
  await page.waitForURL('**/products?group=cable')
})
test('FAQ page groups questions and starts collapsed', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/about/faq')
  await expect(page.getByRole('heading', { level: 1, name: 'FAQ' })).toBeVisible()
  await expect(page.locator('.faq-group h2')).toHaveText('Service & Support')
  const item = page.locator('.faq-item').first()
  await expect(item).not.toHaveAttribute('open', '')
  await item.locator('summary').click()
  await expect(item).toHaveAttribute('open', '')
  await expect(item.locator('.faq-answer')).toBeVisible()
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(scroll).toBe(0)
})

