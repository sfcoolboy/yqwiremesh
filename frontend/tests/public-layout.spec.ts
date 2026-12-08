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
            categoryId: 2,
            categorySlug: 'galvanized-steel-wire',
            imageUrl: '/uploads/test.png',
            specs: JSON.stringify({ 1: '25 x 25' }),
          },
        ],
      })
      return
    }

    if (path === '/api/products/category/2') {
      await route.fulfill({
        json: [
          {
            id: 1,
            name: 'Hot-dip Galvanized Steel Wire',
            slug: 'hot-dip-galvanized-steel-wire',
            categoryId: 2,
            categorySlug: 'galvanized-steel-wire',
            imageUrl: '/uploads/test.png',
          },
          {
            id: 2,
            name: 'Welded Steel Grating',
            slug: 'welded-steel-grating',
            categoryId: 2,
            categorySlug: 'galvanized-steel-wire',
            imageUrl: '/uploads/test.png',
          },
        ],
      })
      return
    }

    if (path === '/api/categories/tree') {
      await route.fulfill({
        json: [
          {
            id: 1,
            nameEn: 'Steel Grating',
            description:
              'We offer a comprehensive range of steel grating solutions for industrial platforms, walkways, drainage covers and architectural facades.',
            children: [],
          },
          {
            id: 2,
            nameEn: 'Galvanized Steel Wire',
            description:
              'We manufacture galvanized steel wire to exacting standards, combining consistent tensile strength with superior corrosion resistance.',
            children: [],
          },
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
            specs: JSON.stringify([
              { id: 1, name: 'Wire Diameter', unit: 'mm', enabled: true },
              { id: 2, name: 'Tensile Strength', unit: 'MPa', enabled: true },
              { id: 3, name: 'Zinc Coating Weight', unit: 'g/m²', enabled: true },
            ]),
          },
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
          },
          {
            id: 2,
            title: 'Export update',
            slug: 'export-update',
            summary: 'Shipment update',
            category: 'Industry News',
            coverImageUrl: '/uploads/test.png',
            publishDate: '2026-11-13T00:00:00',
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
          content: '<p>Factory update</p><img src="/uploads/test.png" alt="Factory update" />',
        },
      })
      return
    }

    await route.fulfill({ json: [] })
  })

  await page.route('**/uploads/test.png', async (route) => {
    await route.fulfill({ body: pixelPng, contentType: 'image/png' })
  })
}

test('homepage alignment and stats spacing', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/')
  await page.locator('.why-card').first().waitFor()

  const card = page.locator('.why-card').first()
  await expect(card.locator('.why-line')).toHaveCount(1)

  const iconAlignment = await card.evaluate((element) => {
    const ring = element.querySelector('.why-icon-wrap')!.getBoundingClientRect()
    const icon = element.querySelector('.why-icon')!.getBoundingClientRect()
    return {
      x: Math.abs(ring.left + ring.width / 2 - (icon.left + icon.width / 2)),
      y: Math.abs(ring.top + ring.height / 2 - (icon.top + icon.height / 2)),
    }
  })
  expect(iconAlignment.x).toBeLessThanOrEqual(1)
  expect(iconAlignment.y).toBeLessThanOrEqual(1)

  const statsPadding = await page.locator('.stats-section').evaluate((element) => {
    const styles = getComputedStyle(element)
    return { top: styles.paddingTop, bottom: styles.paddingBottom }
  })
  expect(statsPadding.top).toBe(statsPadding.bottom)
})

test('product detail uses centered two-column layout and zooming image', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/products/galvanized-steel-wire/hot-dip-galvanized-steel-wire')
  await page.getByRole('heading', { level: 1, name: 'Hot-dip Galvanized Steel Wire' }).waitFor()

  const layout = await page.evaluate(() => {
    const section = document.querySelector('.section')!.getBoundingClientRect()
    const frame = document.querySelector('.detail-media-frame')!
    const frameRect = frame.getBoundingClientRect()
    const frameStyles = getComputedStyle(frame)
    const image = document.querySelector('.detail-img')!.getBoundingClientRect()
    const info = document.querySelector('.detail-info')!.getBoundingClientRect()
    const value = document.querySelector('.spec-value')!
    const button = document.querySelector('.btn-primary')!.getBoundingClientRect()
    const footer = document.querySelector('footer')!.getBoundingClientRect()

    return {
      sectionWidth: section.width,
      sectionLeft: section.left,
      viewportWidth: innerWidth,
      frameWidth: frameRect.width,
      frameBorder: frameStyles.borderTopColor,
      framePadding: frameStyles.paddingTop,
      imageWidth: image.width,
      infoWidth: info.width,
      specWhiteSpace: getComputedStyle(value).whiteSpace,
      buttonBottom: button.bottom,
      footerTop: footer.top,
      scrollWidth: document.documentElement.scrollWidth,
    }
  })

  expect(layout.sectionWidth).toBe(1200)
  expect(layout.sectionLeft).toBe((layout.viewportWidth - layout.sectionWidth) / 2)
  expect(layout.frameWidth).toBe(420)
  expect(layout.imageWidth).toBe(402)
  expect(layout.frameBorder).toBe('rgb(220, 231, 220)')
  expect(layout.framePadding).toBe('8px')
  expect(layout.infoWidth).toBeGreaterThan(layout.imageWidth)
  expect(layout.specWhiteSpace).toBe('nowrap')
  expect(layout.footerTop).toBeGreaterThan(layout.buttonBottom)
  expect(layout.scrollWidth).toBe(layout.viewportWidth)

  const image = page.locator('.detail-img')
  await image.hover()
  await page.waitForTimeout(900)
  const zoom = await image.evaluate((element) => {
    const before = getComputedStyle(element, '::before')
    return {
      transform: before.transform,
      transition: before.transitionDuration,
      scale: new DOMMatrix(before.transform).a,
    }
  })
  expect(zoom.scale).toBeCloseTo(1.2, 2)
  expect(zoom.transition).toBe('0.8s')

  await page.mouse.move(0, 0)
  await page.waitForTimeout(250)
  const reversingScale = await image.evaluate((element) => {
    return new DOMMatrix(getComputedStyle(element, '::before').transform).a
  })
  expect(reversingScale).toBeGreaterThan(1)
  expect(reversingScale).toBeLessThan(1.2)

  await page.waitForTimeout(800)
  const resetScale = await image.evaluate((element) => {
    return new DOMMatrix(getComputedStyle(element, '::before').transform).a
  })
  expect(resetScale).toBeCloseTo(1, 2)
})

test('home news and news detail images use the same reversible zoom', async ({ page }) => {
  await mockPublicApi(page)

  await page.goto('/')
  const homeNewsImage = page.locator('.news-featured-media img')
  await homeNewsImage.waitFor()
  const homeNewsMedia = page.locator('.news-featured-media')
  await homeNewsMedia.hover()
  await page.waitForTimeout(900)
  expect(await homeNewsImage.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a)).toBeCloseTo(1.2, 2)

  await page.mouse.move(0, 0)
  await page.waitForTimeout(850)
  expect(await homeNewsImage.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a)).toBeCloseTo(1, 2)

  await page.goto('/news/factory-update')
  const cover = page.locator('.cover')
  await cover.waitFor()
  await cover.hover()
  await page.waitForTimeout(900)
  expect(
    await cover.evaluate((element) => new DOMMatrix(getComputedStyle(element, '::before').transform).a),
  ).toBeCloseTo(1.2, 2)

  const bodyImage = page.locator('.body img')
  await bodyImage.hover()
  await page.waitForTimeout(900)
  expect(await bodyImage.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a)).toBeCloseTo(1.2, 2)

  await page.mouse.move(0, 0)
  await page.waitForTimeout(850)
  expect(await bodyImage.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a)).toBeCloseTo(1, 2)
})

test('image zoom remains active when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockPublicApi(page)
  await page.goto('/products/galvanized-steel-wire/hot-dip-galvanized-steel-wire')

  const image = page.locator('.detail-img')
  await image.waitFor()
  await image.hover()
  await page.waitForTimeout(900)

  const result = await image.evaluate((element) => {
    const styles = getComputedStyle(element, '::before')
    return {
      matchesReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      scale: new DOMMatrix(styles.transform).a,
      transition: styles.transitionDuration,
    }
  })

  expect(result.matchesReducedMotion).toBe(true)
  expect(result.scale).toBeCloseTo(1.2, 2)
  expect(result.transition).toBe('0.8s')
})

test('product catalog shows full category descriptions and two-column product cards', async ({ page }) => {
  await mockPublicApi(page)
  await page.goto('/products?cat=2')
  await page.locator('.product-item').first().waitFor()

  const catalog = await page.evaluate(() => {
    const descriptions = [...document.querySelectorAll('.cat-desc')] as HTMLElement[]
    const productList = document.querySelector('.product-list')!
    const firstImage = document.querySelector('.p-img')!.getBoundingClientRect()
    const info = document.querySelector('.p-info')!
    return {
      descriptionCount: descriptions.length,
      descriptionsVisible: descriptions.every(
        (item) => item.offsetHeight > 0 && item.textContent!.trim().length > 0,
      ),
      columns: getComputedStyle(productList).gridTemplateColumns.split(' ').length,
      imageWidth: firstImage.width,
      dividerWidth: getComputedStyle(info).borderTopWidth,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    }
  })

  expect(catalog.descriptionCount).toBe(2)
  expect(catalog.descriptionsVisible).toBe(true)
  expect(catalog.columns).toBe(2)
  expect(catalog.imageWidth).toBeGreaterThan(300)
  expect(catalog.dividerWidth).toBe('1px')
  expect(catalog.scrollWidth).toBe(catalog.viewportWidth)
})
