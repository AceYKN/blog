import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { normalizeBaseURL } from '../../scripts/pwa-config.mjs'

type NoteCandidate = { kind: string; title: string; path: string; url: string }
const distDirectory = resolve(process.env.PWA_DIST_DIR || process.env.NUXT_OUTPUT_DIR || 'dist')

async function waitForServiceWorker(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

async function getNoteCandidates(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch('./search-catalog.json')
    if (!response.ok) throw new Error(`search catalog request failed: ${response.status}`)
    const catalog = (await response.json()) as { documents?: NoteCandidate[] }
    return (catalog.documents || [])
      .filter((document) => document.kind === 'notes' && document.path && document.url && !document.path.endsWith('/index'))
      .slice(0, 2)
  })
}

async function getDistNoteCandidates() {
  const catalog = JSON.parse(await readFile(resolve(distDirectory, 'search-catalog.json'), 'utf8')) as { documents?: NoteCandidate[] }
  return (catalog.documents || [])
    .filter((document) => document.kind === 'notes' && document.path && document.url && !document.path.endsWith('/index'))
    .slice(0, 2)
}

function searchTerm(note: NoteCandidate) {
  const parts = note.path.split('/').filter(Boolean)
  return parts[parts.length - 1] || note.title
}

function serverBaseURL() {
  return `http://127.0.0.1:4173${normalizeBaseURL(process.env.NUXT_APP_BASE_URL || '/')}`
}

function serverNoteURL(note: NoteCandidate) {
  return new URL(`.${note.url}`, serverBaseURL()).href
}

function siteURL(page: Page, path: string) {
  return new URL(`.${path}`, page.url()).href
}

test.describe('AceYKN PWA', () => {
  test('registers a controlling service worker', async ({ page }) => {
    await page.goto('./')
    await waitForServiceWorker(page)
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')
  })

  test('switches to unvisited teaching weeks offline', async ({ page, context }) => {
    await page.setViewportSize({ width: 568, height: 215 })
    await page.clock.setFixedTime(new Date('2026-09-16T07:37:00.000Z'))
    await page.goto('./')
    await waitForServiceWorker(page)
    await context.setOffline(true)
    await page.getByRole('link', { name: '日程', exact: true }).click()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=3$/)
    await expect(page.locator('.offline-indicator')).toBeVisible()

    const nextWeek = page.getByRole('button', { name: '下一週 →' })
    // During a native page transition clicks can hit the outgoing snapshot.
    await expect
      .poll(() =>
        nextWeek.evaluate((button) => {
          const { x, y, width, height } = button.getBoundingClientRect()
          return button.contains(document.elementFromPoint(x + width / 2, y + height / 2))
        })
      )
      .toBe(true)
    const buttonBounds = await nextWeek.boundingBox()
    if (!buttonBounds) throw new Error('The next week button is missing')
    // Click at the visible position without letting Playwright scroll past the offline notice.
    await page.mouse.click(buttonBounds.x + buttonBounds.width / 2, buttonBounds.y + buttonBounds.height / 2)
    await expect(page).toHaveURL(/\/schedule\?view=week&week=4$/)
    await expect(page.locator('.schedule-day').first()).toHaveAttribute('data-schedule-date', '2026-09-21')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: '← 上一週' }).click()
    await expect(page.locator('.schedule-day').first()).toHaveAttribute('data-schedule-date', '2026-09-14')
    await page.locator('.schedule-week-select select').selectOption('20')
    await expect(page).toHaveURL(/\/schedule\?view=week&week=20$/)
    await expect(nextWeek).toBeDisabled()
    await page.reload()
    await expect(page.locator('.schedule-day').first()).toHaveAttribute('data-schedule-date', '2027-01-11')
  })

  test('resumes the article index instead of a previously visited timetable', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await page.goto('./schedule?view=week&week=3')
    await waitForServiceWorker(page)
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(page.getByRole('heading', { name: '文章', exact: true })).toBeVisible()
    await page.goto(serverBaseURL())
    await expect(page).toHaveURL(/\/articles\/?$/)
    await expect(page.getByRole('heading', { name: '文章', exact: true })).toBeVisible()
  })

  test('resumes the weekly timetable offline without reopening course details', async ({ page, context }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await page.goto('./schedule?view=week&week=3')
    await waitForServiceWorker(page)
    await page.locator('.schedule-course').filter({ hasText: '大学语文★' }).click()
    await expect(page.locator('.schedule-course-dialog')).toBeVisible()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=3&course=college-chinese$/)

    await context.setOffline(true)
    await page.goto(serverBaseURL())
    await expect(page).toHaveURL(/\/schedule\?view=week&week=3$/)
    await expect(page.locator('.offline-indicator')).toBeVisible()
    await expect(page.locator('.schedule-course-dialog')).toHaveCount(0)
  })

  test('caches the first note before it is reloaded offline', async ({ page, context }) => {
    const notes = await getDistNoteCandidates()
    expect(notes.length).toBeGreaterThanOrEqual(1)
    const firstNote = notes[0]
    const firstURL = serverNoteURL(firstNote)

    await page.goto(firstURL)
    const title = await page.locator('article h1').innerText()
    await waitForServiceWorker(page)
    await expect(page.getByText('已可離線閱讀目前內容')).toBeVisible()

    await context.setOffline(true)
    await page.reload()
    await expect(page).toHaveURL(firstURL)
    await expect(page.locator('article h1')).toContainText(title)
    await expect(page.locator('.prose')).toBeVisible()
  })

  test('reads accessed notes while offline', async ({ page, context }) => {
    await page.goto('./')
    await waitForServiceWorker(page)
    const notes = await getNoteCandidates(page)
    expect(notes.length).toBeGreaterThanOrEqual(2)
    const firstNote = notes[0]
    const secondNote = notes[1]
    const firstURL = siteURL(page, firstNote.url)
    const secondURL = siteURL(page, secondNote.url)

    await page.goto(firstURL)
    const title = await page.locator('article h1').innerText()
    await expect(page.locator('article h1')).toContainText(title)

    await page.locator('.breadcrumbs').click()
    await expect(page).toHaveURL(
      (url) => /\/library\/?$/.test(url.pathname) && url.searchParams.get('course') === firstNote.path.split('/').filter(Boolean)[0]
    )
    const librarySearch = page.locator('input[placeholder*="操作系统"]')
    await librarySearch.fill(searchTerm(secondNote))
    const secondResult = page.locator('.course-results a').filter({ hasText: secondNote.title }).first()
    await expect(secondResult).toBeVisible()
    await secondResult.click()
    await expect(page).toHaveURL(secondURL)
    await expect(page.locator('article h1')).toBeVisible()

    await context.setOffline(true)
    await page.locator('.breadcrumbs').click()
    await expect(page).toHaveURL(
      (url) => /\/library\/?$/.test(url.pathname) && url.searchParams.get('course') === secondNote.path.split('/').filter(Boolean)[0]
    )
    const offlineLibrarySearch = page.locator('input[placeholder*="操作系统"]')
    await offlineLibrarySearch.fill(searchTerm(firstNote))
    const firstResult = page.locator('.course-results a').filter({ hasText: firstNote.title }).first()
    await expect(firstResult).toBeVisible()
    await firstResult.click()
    await expect(page).toHaveURL(firstURL)
    await expect(page.locator('article h1')).toContainText(title)
    await expect(page.locator('.prose')).toBeVisible()
  })

  test('shows the offline fallback for an unvisited route', async ({ page, context }) => {
    await page.goto('./')
    await waitForServiceWorker(page)
    await context.setOffline(true)
    await page.goto('./notes/__never-cached-by-aceykn-pwa__')
    await expect(page.locator('h1')).toHaveText('離線')
    await expect(page.getByText('尚未被儲存在本機')).toBeVisible()
    await expect(page.getByRole('link', { name: '返回首頁' })).toHaveAttribute(
      'href',
      normalizeBaseURL(process.env.NUXT_APP_BASE_URL || '/')
    )
  })

  test('does not turn missing static resources into the HTML shell', async ({ request }) => {
    const baseURL = serverBaseURL()
    for (const missingAsset of ['_nuxt/__never-built__.js', '__never-built__.png']) {
      const response = await request.get(new URL(missingAsset, baseURL).href)
      expect(response.status(), missingAsset).toBe(404)
      expect(response.headers()['content-type'] || '', missingAsset).not.toContain('text/html')
    }

    const missingRoute = await request.get(new URL('notes/__never-cached-by-aceykn-pwa__', baseURL).href, {
      headers: { accept: 'text/html' }
    })
    expect(missingRoute.status()).toBe(200)
    expect(missingRoute.headers()['content-type']).toContain('text/html')
  })

  test('keeps a fetched search index available offline', async ({ page, context }) => {
    await page.goto('./library')
    await waitForServiceWorker(page)
    const notes = await getNoteCandidates(page)
    expect(notes.length).toBeGreaterThanOrEqual(1)
    const term = searchTerm(notes[0])
    const searchIndexResponse = page.waitForResponse(
      (response) => response.url().includes('search-index-notes.json') && response.status() === 200
    )
    await page.locator('input[placeholder*="操作系统"]').fill(term)
    await searchIndexResponse
    await expect(page.locator('.course-results a').first()).toBeVisible()

    await context.setOffline(true)
    await page.reload()
    await page.locator('input[placeholder*="操作系统"]').fill(term)
    await expect(page.locator('.course-results a').first()).toBeVisible()
  })

  test('prompts for a waiting service-worker update without forcing it', async ({ page }) => {
    const serviceWorkerPath = resolve(distDirectory, 'sw.js')
    const original = await readFile(serviceWorkerPath, 'utf8')
    try {
      await page.goto('./')
      await waitForServiceWorker(page)
      await writeFile(serviceWorkerPath, `${original}\n/* PWA E2E build B */\n`, 'utf8')
      await page.evaluate(async () => {
        const serviceWorker = await navigator.serviceWorker.getRegistration()
        await serviceWorker?.update()
      })
      await expect(page.getByText('網站已更新')).toBeVisible()
      await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))).toBe(true)

      const urlBeforeDismiss = page.url()
      await page.getByRole('button', { name: '稍後' }).click()
      await expect(page.getByText('網站已更新')).toHaveCount(0)
      await expect.poll(() => page.url()).toBe(urlBeforeDismiss)

      await page.reload()
      await expect(page.getByText('網站已更新')).toBeVisible()
      await page.getByRole('button', { name: '重新載入' }).click()
      await expect(page).toHaveURL(urlBeforeDismiss)
      await expect(page.getByText('網站已更新')).toHaveCount(0)
    } finally {
      await writeFile(serviceWorkerPath, original, 'utf8')
    }
  })
})

// Install controls are restricted to the canonical origin. Keep the whole test local,
// including on CI builds that normally point at a public mirror.
test.describe('PWA install controls', () => {
  test.use({ serviceWorkers: 'block' })

  test.beforeEach(async ({ page }) => {
    await page.route('**/*', async (route) => {
      const request = route.request()
      if (request.resourceType() !== 'document') return route.continue()
      const response = await route.fetch()
      const body = (await response.text()).replace(/siteUrl:"[^"]+"/, `siteUrl:"${new URL(request.url()).origin}"`)
      await route.fulfill({ response, body })
    })
  })

  test('iOS install help fits the screen, returns focus on dismissal and leaves Back alone', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (/hydration.*mismatch/i.test(message.text())) errors.push(message.text())
    })
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone) Version/17.0 Mobile/15E148 Safari/604.1' })
    })
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('./')
    const trigger = page.locator('.pwa-install-action > button')
    const help = page.getByRole('dialog', { name: '加入主畫面' })
    const done = help.getByRole('button', { name: '知道了' })
    const theme = page.locator('.theme-toggle')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    const home = page.url()
    const historyLength = await page.evaluate(() => history.length)
    await trigger.click()
    await expect(done).toBeFocused()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 215],
      [768, 1024]
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect(help).toBeInViewport({ ratio: 1 })
    }
    await page.setViewportSize({ width: 320, height: 568 })
    await page.keyboard.press('Escape')
    await expect(help).toBeHidden()
    await expect(trigger).toBeFocused()
    await trigger.press('Enter')
    await done.click()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await page.mouse.click(5, 200) // non-focusable margin
    await expect(help).toBeHidden()
    await trigger.click()
    await theme.click()
    await expect(help).toBeHidden()
    await expect(theme).toBeFocused()
    await trigger.click()
    await done.press('Tab')
    await expect(help).toBeHidden()
    await expect(theme).toBeFocused()
    await trigger.click()
    await trigger.click()
    await expect(help).toBeHidden()
    expect(await page.evaluate(() => history.length)).toBe(historyLength)

    await page.getByRole('navigation', { name: '主要導覽' }).getByText('關於').click()
    await expect(page).toHaveURL(/\/about\/?$/)
    await trigger.click()
    await expect(help).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(home)
    await expect(help).toBeHidden()
    expect(errors).toEqual([])
  })

  test('the native install action calls the browser prompt once instead of opening iOS help', async ({ page }) => {
    await page.goto('./')
    await expect(page.locator('.now-panel time')).not.toHaveText('--:--')
    await page.evaluate(() => {
      window.dispatchEvent(
        Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: async () => performance.mark('native-install'),
          userChoice: Promise.resolve({ outcome: 'dismissed' })
        })
      )
    })
    const trigger = page.locator('.pwa-install-action > button')
    await expect(trigger).toBeVisible()
    await expect(trigger).not.toHaveAttribute('aria-haspopup')
    await trigger.click()
    await expect(trigger).toBeHidden()
    await expect(page.getByRole('dialog', { name: '加入主畫面' })).toHaveCount(0)
    expect(await page.evaluate(() => performance.getEntriesByName('native-install').length)).toBe(1)
  })
})
