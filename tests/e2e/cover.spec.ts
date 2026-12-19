import { expect, test } from '@playwright/test'
import { photos } from '../../app/config/photos'

test.use({ serviceWorkers: 'block' })

test('home only credits the decoded cover and has no gallery controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this)
      if (!this.closest('.cover')) return
      this.dataset.decoding = 'yes'
      await new Promise((resolve) => window.addEventListener('release-cover', resolve, { once: true }))
    }
  })
  await page.goto('./')
  const image = page.locator('.cover img[data-decoding]')
  const credit = page.locator('.cover-credit a')
  await expect(image).toHaveCount(1)
  await expect(credit).toBeHidden()
  await expect(page.locator('.home-writing .article-list a').first()).toBeVisible()
  await expect(page.locator('main a[href*="/notes/"]')).toHaveCount(0)
  await expect(page.locator('.site-header nav a[href$="/library"]')).toBeVisible()
  await expect(page.locator('.cover button')).toHaveCount(0)
  const source = await image.evaluate((el: HTMLImageElement) => el.currentSrc)
  const expected = photos.find((item) => source.includes('/photos/' + item.file + '-'))!
  await page.evaluate(() => window.dispatchEvent(new Event('release-cover')))
  await expect(credit).toBeVisible()
  await expect(credit).toHaveAttribute('href', expected.source)
  await expect(image).toHaveAttribute('alt', expected.alt)
  await credit.press('ArrowRight')
  await expect(credit).toHaveText(expected.author)
})

test('photo failure retries once and keeps the last visible credit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let requests = 0
  await page.route('**/photos/tram-*.webp', (route) => {
    requests++
    return route.abort()
  })
  await page.goto('./about')
  const cover = page.locator('.cover')
  const first = cover.getByAltText(photos[0].alt)
  await expect(first).toBeVisible()
  const next = cover.getByRole('button', { name: '下一張照片' })
  await next.press('Enter')
  await expect(cover.getByRole('status')).toBeVisible()
  expect(requests).toBe(2)
  await expect(first).toBeVisible()
  await expect(cover.locator('span a')).toHaveText(photos[0].author)
  await expect(next).toBeFocused()
  await next.press('ArrowLeft')
  const last = cover.getByAltText(photos.at(-1)!.alt)
  await expect(last).toBeVisible()
  await expect(last).toHaveCSS('animation-name', 'none')
  await expect(cover.locator('picture:not(.pending):not([aria-hidden])')).toHaveCSS('animation-name', 'none')
  await expect(cover.getByRole('status')).toHaveCount(0)
})

test('about gallery ignores vertical scroll and cancelled swipes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 })
  await page.goto('./about')
  const frame = page.locator('.cover .frame')
  await expect(frame.getByAltText(photos[0].alt)).toBeVisible()
  await frame.evaluate((node) => {
    const fire = (type: string, x: number, y: number) => {
      const touch = new Touch({ identifier: 1, target: node, clientX: x, clientY: y })
      node.dispatchEvent(new TouchEvent(type, { touches: type === 'touchstart' ? [touch] : [], changedTouches: [touch] }))
    }
    fire('touchstart', 230, 440)
    fire('touchend', 165, 140)
    fire('touchstart', 230, 440)
    fire('touchcancel', 185, 420)
    fire('touchend', 100, 430)
    fire('touchstart', 230, 440)
    fire('touchend', 100, 430)
  })
  await expect(frame.getByAltText(photos[1].alt)).toBeVisible()
  await expect(page.locator('.photo-count')).toContainText('02 /')
})

test('a failed high-density cover requests the smaller image only once', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
  const requests: string[] = []
  await page.route('**/photos/*.webp', (route) => {
    const url = route.request().url()
    requests.push(url)
    return url.endsWith('1600.webp') ? route.abort() : route.continue()
  })
  await page.goto('./')
  await expect(page.locator('.cover-credit a')).toBeVisible()
  await expect(page.locator('.cover img')).toHaveCount(1)
  const current = await page.locator('.cover img').evaluate((img: HTMLImageElement) => img.currentSrc)
  expect(current).toMatch(/-800\.webp$/)
  expect(requests).toEqual([current.replace('-800.webp', '-1600.webp'), current])
  await page.close()
})
