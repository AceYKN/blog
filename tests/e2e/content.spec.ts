import { expect, test } from '@playwright/test'
import catalogue from '../../app/data/content-catalogue.json' with { type: 'json' }

const notePath = 'notes/code/vue/01-js-from-zero'

test.describe('published content and reading', () => {
  test.use({ serviceWorkers: 'block' })

  test('every catalogue URL returns its own static article', async ({ request }) => {
    for (let offset = 0; offset < catalogue.documents.length; offset += 8) {
      await Promise.all(
        catalogue.documents.slice(offset, offset + 8).map(async (entry) => {
          const response = await request.get(`.${entry.url}`)
          expect(response.status(), entry.url).toBe(200)
          const html = await response.text()
          expect(html, entry.url).toContain(`data-content-path="${entry.url.replaceAll('&', '&amp;')}"`)
          expect(html, entry.url).toMatch(/class="[^"]*\bprose\b/)
          expect(html, entry.url).not.toMatch(/找不到這篇|FetchError|H3Error/)
        })
      )
    }
  })

  test('Chinese, uppercase and index URLs render without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
    const page = await context.newPage()
    for (const path of ['notes/cs/os/HW/chap2-hw', 'notes/cs/db/tutorial/01-数据库基础与关系模型', 'notes/cs/os/index']) {
      await page.goto(`./${path}`)
      await expect(page.locator('.prose')).not.toBeEmpty()
      await expect(page.locator('h1')).toHaveCount(1)
    }
    await page.goto('./tags/DeepSeek')
    await expect(page.locator('h1')).toHaveText('#DeepSeek')
    await expect(page.locator('.content-list a').first()).toBeVisible()
    await context.close()
  })

  test('course navigation survives hydration and follows numeric chapter order', async ({ page }) => {
    await page.goto('./notes/cs/os/note/chap2')
    await expect(page.locator('.course-jump')).toBeVisible()
    const next = page.locator('.course-pagination').first().getByRole('link').last()
    await expect(next).toHaveAttribute('href', /\/notes\/cs\/os\/note\/chap3$/)
    await next.click()
    await expect(page.locator('article[data-content-path]')).toHaveAttribute('data-content-path', '/notes/cs/os/note/chap3')
  })

  test('hosted trailing slashes preserve article hydration and canonical reading history', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (/hydration.*mismatch/i.test(message.text())) errors.push(message.text())
    })
    const paths = [
      '/notes/math/ode/3-2&4-1 HW',
      '/notes/cs/os/index',
      ...catalogue.documents.filter((entry) => entry.kind !== 'notes').map((entry) => entry.url)
    ]
    for (const path of paths) {
      await page.goto(`.${path}/`)
      // Reading history is written only after the article has mounted. This
      // catches SSR content that disappears into a 404 during hydration.
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blog:reading-progress-v1') || '{}').url)).toBe(path)
      await expect(page.locator('article[data-content-path]')).toHaveAttribute('data-content-path', path)
      await expect(page.locator('.prose')).not.toBeEmpty()
    }
    expect(errors).toEqual([])
  })

  test('search scrolls internally, contains focus, closes from a result and restores the trigger', async ({ page }) => {
    await page.goto('./')
    const trigger = page.locator('.search-trigger')
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: '搜尋筆記' })
    const input = dialog.getByRole('searchbox')
    await expect(input).toBeFocused()
    await input.fill('Vue')
    await expect.poll(() => dialog.locator('.search-result').count()).toBeGreaterThan(8)
    await expect.poll(() => dialog.locator('.search-results').evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
    await input.press('Shift+Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
    const backgroundY = await page.evaluate(() => scrollY)
    const last = dialog.locator('.search-result').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    expect(await page.evaluate(() => scrollY)).toBe(backgroundY)
    await last.focus()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })

  test('Enter after replacing a search opens the new first result, never the previous one', async ({ page }) => {
    await page.goto('./')
    await page.locator('.search-trigger').click()
    const dialog = page.getByRole('dialog', { name: '搜尋筆記' })
    const input = dialog.getByRole('searchbox')
    await input.fill('Vue')
    await expect(dialog.locator('.search-result mark').first()).toHaveText(/vue/i)
    await expect(dialog.getByRole('status')).toHaveCount(0)
    // Keep input and Enter in one turn so the debounce cannot finish early on a slow runner.
    await input.evaluate((field: HTMLInputElement) => {
      field.value = '数据库基础与关系模型'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(page.locator('article[data-content-path]')).toHaveAttribute(
      'data-content-path',
      '/notes/cs/db/tutorial/01-数据库基础与关系模型'
    )
  })

  test('failed search indexes report a retryable error', async ({ page }) => {
    await page.route('**/search-*.json', (route) => route.abort())
    await page.goto('./')
    await page.locator('.search-trigger').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('searchbox').fill('Vue')
    await expect(dialog.getByRole('status')).toContainText('搜尋暫時用不了。')
    await page.unroute('**/search-*.json')
    await dialog.getByRole('button', { name: '重新載入' }).click()
    await expect(dialog.locator('.search-result').first()).toBeVisible()
    await expect(dialog.getByRole('status')).toHaveCount(0)
  })

  test('pagehide flushes the last scroll once, not a later layout shift', async ({ page }) => {
    const url = `/${notePath}`
    await page.goto(`.${url}`)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blog:reading-progress-v1') || '{}').url)).toBe(url)
    const snapshots = await page.evaluate((url) => {
      const read = () => [`blog:reading-position:${url}`, 'blog:reading-progress-v1'].map((key) => JSON.parse(localStorage.getItem(key)!).y)
      // Keep two scroll events and the layout change in one task, before the save frame.
      for (const top of [1600, 1900]) {
        window.scrollTo({ top, behavior: 'instant' })
        window.dispatchEvent(new Event('scroll'))
      }
      window.scrollTo({ top: 1928, behavior: 'instant' })
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
      const flushed = read()
      window.scrollTo({ top: 1956, behavior: 'instant' })
      window.dispatchEvent(new PageTransitionEvent('pagehide'))
      return [flushed, read()]
    }, url)
    expect(snapshots).toEqual([
      [1900, 1900],
      [1900, 1900]
    ])
  })

  test('restores a saved reading position, saves subsequent scrolling and honors anchors', async ({ page }) => {
    await page.addInitScript((url) => {
      if (!localStorage.getItem('test:position-seeded')) {
        localStorage.setItem('blog:reading-progress-v1', JSON.stringify({ url, y: 2200, progress: 5, updatedAt: Date.now() }))
        localStorage.setItem('test:position-seeded', 'yes')
      }
    }, `/${notePath}`)
    await page.goto(`./${notePath}`)
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(2200)
    await page.evaluate(() => scrollTo(0, 3100))
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blog:reading-progress-v1') || '{}').y)).toBe(3100)
    await page.goto('./library')
    await page.locator('.continue-reading').click()
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(3100)
    const heading = page.locator('.prose h2[id]').first()
    const id = await heading.getAttribute('id')
    await page.goto(`./${notePath}#${encodeURIComponent(id!)}`)
    await expect.poll(() => heading.evaluate((element) => Math.abs(element.getBoundingClientRect().top))).toBeLessThan(250)
  })

  for (const width of [320, 390, 1280]) {
    test(`article navigation follows long jumps and keeps keyboard focus at ${width}px`, async ({ page }) => {
      const mobile = width <= 900
      await page.setViewportSize({ width, height: 820 })
      await page.emulateMedia({ reducedMotion: width === 390 ? 'reduce' : 'no-preference' })
      await page.goto(`./${notePath}`)
      const menu = page.locator('.mobile-toc')
      const toc = page.locator(mobile ? '.mobile-toc .toc' : '.reader-layout > .toc')
      if (mobile) {
        await expect(menu).toHaveJSProperty('open', false)
        await menu.locator('summary').click()
      }
      const links = toc.locator('a')
      const link = links.nth(5)
      const hash = (await link.getAttribute('href'))!
      const heading = page.locator('.prose :is(h2,h3,h4)[id]').nth(5)
      await link.focus()
      await link.press('Enter')
      await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe(hash)
      if (mobile) await expect(menu).toHaveJSProperty('open', false)
      await expect(heading).toBeFocused()
      await expect(link).toHaveAttribute('aria-current', 'location')
      const header = await page.locator('.site-header').boundingBox()
      await expect.poll(() => heading.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(header!.height)
      for (const index of [20, 2]) {
        await page
          .locator('.prose :is(h2,h3,h4)[id]')
          .nth(index)
          .evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 120))
        await expect(links.nth(index)).toHaveAttribute('aria-current', 'location')
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })
  }

  test('code toolbars stay above line one and keep Copy visible while panning', async ({ page }) => {
    await page.goto(`./${notePath}`)
    await expect(page.locator('.prose .code-copy').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      const checks = await page.locator('.prose pre:has(.line)').evaluateAll((blocks) =>
        blocks.map((block) => {
          const header = block.querySelector('.code-header')!.getBoundingClientRect()
          const line = block.querySelector('.line')!.getBoundingClientRect()
          block.scrollLeft = block.scrollWidth
          const button = block.querySelector('.code-copy')!.getBoundingClientRect()
          const box = block.getBoundingClientRect()
          const panned = block.scrollLeft > 0
          block.scrollLeft = 0
          return { clear: line.top >= header.bottom, visible: button.left >= box.left && button.right <= box.right, panned }
        })
      )
      expect(checks.length).toBeGreaterThan(0)
      expect(checks.filter(({ clear, visible }) => !clear || !visible)).toEqual([])
      if (width === 320) expect(checks.some(({ panned }) => panned)).toBe(true)
    }
  })

  test('mobile long code and equations do not widen the document', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const path of [notePath, 'notes/cs/os/note/chap2', 'notes/math/ode/3-2&4-1 HW']) {
      await page.goto(`./${path}`)
      await expect(page.locator('.prose')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    }
    // On the narrowest screen the whole equation must remain reachable, not clipped.
    await page.setViewportSize({ width: 320, height: 844 })
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    const canPan = await page.locator('.prose p:has(> .katex)').evaluateAll((paragraphs) => {
      const wide = paragraphs.filter((p) => p.scrollWidth > p.clientWidth + 8)
      return (
        wide.length > 0 &&
        wide.every((p) => {
          p.scrollLeft = p.scrollWidth
          return p.scrollLeft + p.clientWidth >= p.scrollWidth - 1
        })
      )
    })
    expect(canPan).toBe(true)
  })

  test('continue reading preserves Chinese document URLs', async ({ page }) => {
    const path = '/notes/cs/db/tutorial/01-数据库基础与关系模型'
    await page.goto(`.${path}/`)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blog:reading-progress-v1') || '{}').url)).toBe(path)
    await page.evaluate(() => scrollTo({ top: 1400, behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blog:reading-progress-v1') || '{}').y)).toBe(1400)
    await page.goto('./')
    await page.locator('.continue-reading').click()
    await expect(page.locator('article[data-content-path]')).toHaveAttribute('data-content-path', path)
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(1400)
  })

  test('home tools dismiss without covering the next keyboard target', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.route('https://api.open-meteo.com/**', (route) =>
      route.fulfill({ json: { current: { temperature_2m: 15, weather_code: 2 } } })
    )
    await page.goto('./')
    await expect(page.locator('.today-line time')).toContainText(/\d+:\d+/)
    await page.evaluate(() => document.fonts.ready)
    const toggle = page.locator('.tool-row summary')
    const tools = page.locator('.tools')
    const input = tools.getByRole('searchbox')
    await toggle.click()
    await input.fill('Vue')
    await input.press('Control+k')
    await page.getByRole('dialog', { name: '搜尋筆記' }).getByRole('button', { name: '關閉' }).click()
    await expect(input).toBeFocused()
    await input.press('Escape')
    await expect(tools).toBeHidden()
    await expect(toggle).toBeFocused()

    await toggle.press('Enter')
    await expect(input).toHaveValue('Vue')
    await tools.locator('a').last().press('Tab')
    const next = page.locator('.chapter-index .section-title a').first()
    await expect(next).toBeFocused()
    await expect(tools).toBeHidden()
    await next.click({ trial: true })

    await toggle.click()
    await page.locator('.today-line time').click()
    await expect(tools).toBeHidden()
  })

  test('homepage searches the site and hydrates its clock without mismatch', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (/hydration.*mismatch/i.test(message.text())) errors.push(message.text())
    })
    await page.goto('./')
    await page.locator('#global-search').fill('Vue')
    await page.locator('.quick-search button[type="submit"]').click()
    await expect(page.getByRole('dialog').getByRole('searchbox')).toHaveValue('Vue')
    await expect(page.locator('.now-panel time')).not.toHaveText('--:--')
    expect(errors).toEqual([])
  })

  test('storage restrictions preserve theme and schedule controls; Escape closes course details', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException('Blocked', 'SecurityError')
      }
      Storage.prototype.setItem = () => {
        throw new DOMException('Blocked', 'SecurityError')
      }
    })
    await page.goto('./schedule?view=week&week=3&course=college-chinese')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Shift+Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await page.locator('.theme-toggle').click()
    await page.getByRole('button', { name: '月曆', exact: true }).click()
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('月曆')
    expect(errors).toEqual([])
  })
})
