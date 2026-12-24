import { expect, test } from '@playwright/test'
import { contrastRatio } from '../../app/utils/course-colors'

test.describe('AceYKN schedule', () => {
  test('shows finals on the home page and in both schedule views', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-08T08:15:00Z'))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./')
    const next = page.locator('.next-lesson')
    await expect(next).toContainText('下一場考試')
    await expect(next).toContainText('设计模式与UML')
    await next.click()
    const rows = page.locator('.schedule-day__slots .schedule-course')
    await expect(rows).toHaveCount(9)
    await expect(page.locator('.schedule-time-slot')).toHaveCount(4)
    await expect(page.locator('.schedule-now-summary')).toContainText('距离开考 15 分钟')
    const last = rows.last()
    await expect(last).toHaveAccessibleName(/设计模式与UML.*16:30–18:30.*1306/)
    await expect(last).toHaveCSS('grid-row-start', '4')
    await last.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('期末考試')
    await expect(dialog).toContainText('16:30–18:30')
    await expect(dialog).toContainText('考場')
    await expect(dialog).not.toContainText('原定週次')
    await page.getByRole('button', { name: '關閉課程詳情' }).click()
    await page.getByRole('button', { name: '月曆' }).click()
    const day = page.locator('.schedule-month-day:has(time[datetime="2027-01-11"])')
    await expect(day).toContainText('2 場考試')
    await day.click()
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('计算机网络')
  })

  test('shows Japanese weekdays on the home page and both calendar views', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-09-13T16:01:00Z'))
    await page.goto('./')
    await expect(page.locator('.today-line')).toContainText(/月曜日\s+第 3 週/)
    const days = ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日']
    await page.goto('./schedule?view=week&week=3')
    await expect(page.locator('.schedule-day__header p')).toHaveText(days)
    await page.goto('./schedule?view=month&month=2026-09')
    await expect(page.locator('.schedule-month__weekdays span')).toHaveText(days)
  })

  test('loads and preserves a week from the URL', async ({ page }) => {
    await page.goto('./schedule?view=week&week=8')
    await expect(page.locator('.schedule-week__intro h2')).toHaveText('第 8 教學週')
    await page.reload()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=8$/)
    await expect(page.locator('.schedule-week__intro h2')).toHaveText('第 8 教學週')
  })

  test('loads and preserves a month from the URL', async ({ page }) => {
    await page.goto('./schedule?view=month&month=2026-10')
    await expect(page.locator('.schedule-month-title')).toHaveText('2026 年 10 月')
    await page.reload()
    await expect(page).toHaveURL(/\/schedule\?view=month&month=2026-10$/)
    await expect(page.locator('.schedule-month-title')).toHaveText('2026 年 10 月')
  })

  test('preserves the week across a month toggle and follows a newly selected month', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-13T03:00:00Z'))
    await page.goto('./schedule?view=week&week=3')
    await page.getByRole('button', { name: '月曆' }).click()
    await expect(page).toHaveURL(/month=2026-09$/)
    await page.getByRole('button', { name: '週課表' }).click()
    await expect(page).toHaveURL(/week=3$/)
    await page.getByRole('button', { name: '月曆' }).click()
    await page.getByRole('button', { name: '下個月 →' }).click()
    await expect(page).toHaveURL(/month=2026-10$/)
    await page.getByRole('button', { name: '週課表' }).click()
    await expect(page.locator('[data-schedule-date="2026-10-01"]')).toBeVisible()
  })

  test('uses browser history when moving between teaching weeks', async ({ page }) => {
    await page.goto('./schedule?view=week&week=7')
    await page.getByRole('button', { name: '下一週 →' }).click()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=8$/)
    await expect(page.locator('.schedule-week__intro h2')).toHaveText('第 8 教學週')
    await page.goBack()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=7$/)
    await expect(page.locator('.schedule-week__intro h2')).toHaveText('第 7 教學週')
  })

  test('opens and closes a course from a deep link', async ({ page }) => {
    await page.goto('./schedule?view=week&week=3&course=college-chinese')
    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('h2')).toHaveText('大学语文★')
    await expect(dialog).toContainText('19:00–20:50')
    await expect(dialog).toContainText('长安校区')
    await expect(dialog).toContainText('1210')
    await expect(dialog).toContainText('李斌')
    await expect(dialog).toContainText('第 1–18 週')
    await expect(dialog).toContainText('本節次其他週安排')
    await expect(dialog).toContainText('大学语文-0013')
    await expect(dialog).toContainText('化学类202501')
    await expect(dialog).toContainText('化学类202504')
    await expect(dialog).toContainText('考试')
    await expect(dialog).toContainText('理论 36')
    await expect(dialog).toContainText('周学时 2')
    await expect(dialog).toContainText('总学时 36')
    await expect(dialog).toContainText('2.0')
    await page.getByRole('button', { name: '關閉課程詳情' }).click()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=3$/)
    await expect(page.locator('[role="dialog"]')).toHaveCount(0)

    await page.locator('[data-schedule-date="2026-09-15"] .schedule-course').filter({ hasText: '计算机网络' }).first().click()
    const networksDialog = page.locator('[role="dialog"]')
    await expect(networksDialog).toContainText('本節次其他週安排')
    await expect(networksDialog).toContainText('第 1–5、7–9 週 · 當前')
    await expect(networksDialog).toContainText('谢倩茹')
    await expect(networksDialog).toContainText('第 10–18 週')
    await expect(networksDialog).toContainText('徐丹')
    await page.getByRole('button', { name: '關閉課程詳情' }).click()
  })

  test('shows holidays and keeps the clicked makeup lesson separate from its regular class', async ({ page }) => {
    await page.goto('./schedule?view=week&week=3&course=design-patterns')
    const timeslot = page.getByRole('region', { name: '本節次其他週安排' })
    await expect(timeslot).toContainText('第 1–3、6–18 週 · 當前')
    await expect(timeslot).toContainText('09/25 中秋節放假')
    await expect(timeslot).toContainText('10/02 國慶節放假')
    await expect(timeslot).toContainText('第 19–20 週 · 本節次無課')
    await page.getByRole('button', { name: '關閉課程詳情' }).click()
    await page.locator('[data-schedule-date="2026-09-20"] .schedule-course').filter({ hasText: '数据结构实验' }).click()
    await expect(page).toHaveURL(/course=data-structures-lab&date=2026-09-20$/)
    await page.reload()
    await expect(timeslot.locator('.active')).toHaveText('第 3 週 · 09/20 日曜日補課（原 10/05） · 當前')
    await expect(timeslot).toContainText('10/05 國慶節放假')
    await page.getByRole('button', { name: '關閉課程詳情' }).click()
    await page.locator('[data-schedule-date="2026-09-14"] .schedule-course').filter({ hasText: '数据结构实验' }).click()
    await expect(timeslot.locator('.active')).toHaveText('第 1–5、7–18 週 · 當前')
  })

  test('prevents a second dialog and restores scrolling and search after history navigation', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-09-16T07:37:00.000Z'))
    await page.goto('./')
    const homeURL = page.url()
    await page.getByRole('link', { name: '日程', exact: true }).click()
    await expect(page).toHaveURL(/\/schedule\?view=week&week=3$/)
    await page.locator('.schedule-course').filter({ hasText: '大学语文★' }).click()
    await expect(page.locator('.schedule-course-dialog')).toBeVisible()
    await page.keyboard.press('Control+k')
    await expect(page.locator('dialog[open]')).toHaveCount(1)
    await expect(page.locator('.schedule-course-dialog[open]')).toBeVisible()
    await expect(page.locator('.search-dialog')).toHaveCount(0)
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden')

    await page.evaluate(() => history.go(-2))
    await expect(page).toHaveURL(homeURL)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
    await page.keyboard.press('Control+k')
    await expect(page.locator('.search-dialog[open]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
  })

  test('prioritizes an explicit URL view over the stored preference', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('schedule:view', 'month'))
    await page.goto('./schedule')
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('月曆')
    await page.goto('./schedule?view=week&week=8')
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('週課表')
    expect(await page.evaluate(() => localStorage.getItem('schedule:view'))).toBe('month')
  })

  test('restores the stored preference after leaving a shared explicit URL', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('schedule:view', 'month'))
    await page.goto('./schedule?view=week&week=8')
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('週課表')
    await page.getByRole('link', { name: '日程' }).click()
    await expect(page).toHaveURL(/\/schedule\/?\?view=month&month=\d{4}-\d{2}$/)
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('月曆')
  })

  test('falls back to the weekly timetable for a saved Today preference', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-09-16T07:37:00.000Z') })
    await page.addInitScript(() => localStorage.setItem('schedule:view', 'today'))
    await page.goto('./schedule')
    await expect(page).toHaveURL(/\/schedule\/?\?view=week&week=3$/)
    await expect(page.locator('.schedule-view-switch button')).toHaveText(['週課表', '月曆'])
    await expect(page.locator('.schedule-week__intro h2')).toHaveText('第 3 教學週')
  })

  test('normalizes a legacy Today course link without changing the stored preference', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-09-16T07:37:00.000Z') })
    await page.addInitScript(() => localStorage.setItem('schedule:view', 'month'))
    await page.goto('./schedule?view=today&course=college-chinese')
    await expect(page).toHaveURL(/\/schedule\/?\?view=week&week=3&course=college-chinese$/)
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('週課表')
    await expect(page.locator('[role="dialog"] h2')).toHaveText('大学语文★')
    expect(await page.evaluate(() => localStorage.getItem('schedule:view'))).toBe('month')
  })

  test('keeps a user-selected view when returning to the bare schedule route', async ({ page }) => {
    await page.goto('./schedule')
    await page.getByRole('button', { name: '月曆' }).click()
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('月曆')
    await page.evaluate(() => {
      const url = new URL(window.location.href)
      url.search = ''
      window.history.pushState(window.history.state, '', url)
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await expect(page).toHaveURL(/\/schedule\/?\?view=month&month=\d{4}-\d{2}$/)
    await expect(page.locator('.schedule-view-switch button.active')).toHaveText('月曆')
  })

  test('places the Taipei current-time marker over the current day in the weekly timetable', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-09-16T07:37:00.000Z') })
    await page.goto('./schedule?view=week&week=3')

    const today = page.locator('.schedule-day[aria-current="date"]')
    const aiCard = today.locator('.schedule-course').filter({ hasText: '人工智能（双语）' })
    const collegeCard = today.locator('.schedule-course').filter({ hasText: '大学语文★' })
    await expect(page.locator('.schedule-now-summary')).toContainText('距离下课 13 分钟')
    await expect(aiCard).toHaveClass(/schedule-course--current/)
    await expect(aiCard.locator('.schedule-course__status')).toHaveText('正在上课')
    await expect(collegeCard).toHaveClass(/schedule-course--next/)
    await expect(collegeCard.locator('.schedule-course__status')).toHaveText('下一节')

    const marker = today.locator('.schedule-now-marker-row')
    await expect(marker).toBeVisible()
    const geometry = await marker.evaluate((element) => {
      const markerBox = element.getBoundingClientRect()
      const slotsBox = element.parentElement?.getBoundingClientRect()
      if (!slotsBox) throw new Error('Schedule slots are missing')
      return {
        markerLeft: markerBox.left,
        markerRight: markerBox.right,
        markerWidth: markerBox.width,
        slotsLeft: slotsBox.left,
        slotsRight: slotsBox.right,
        slotsWidth: slotsBox.width
      }
    })
    expect(geometry.markerLeft).toBeGreaterThanOrEqual(geometry.slotsLeft - 1)
    expect(geometry.markerRight).toBeLessThanOrEqual(geometry.slotsRight + 1)
    expect(geometry.markerWidth).toBeGreaterThan(geometry.slotsWidth * 0.95)
  })

  for (const theme of ['light', 'dark']) {
    test(`keeps current and next labels readable in the ${theme} theme`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-09-16T07:37:00.000Z'))
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme)
      await page.goto('./schedule?view=week&week=3')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const labels = page.locator('.schedule-course__status')
      await expect(labels).toHaveText(['正在上课', '下一节'])
      const colors = await labels.evaluateAll((elements) => {
        const toHex = (rgb: string) => {
          const channels = rgb.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
          if (!channels) throw new Error(`Expected opaque RGB color, received ${rgb}`)
          return channels
            .slice(1)
            .map((n) => Number(n).toString(16).padStart(2, '0'))
            .join('')
        }
        return elements.map((label) => ({
          text: toHex(getComputedStyle(label).color),
          background: toHex(getComputedStyle(label.closest('.schedule-course')!).backgroundColor)
        }))
      })
      for (const { text, background } of colors) expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(4.5)
    })
  }

  test('keeps month course dots and shows five weekdays before horizontal scrolling on mobile', async ({ page }) => {
    await page.goto('./schedule?view=month&month=2026-09')
    const monthDay = page.locator('button.schedule-month-day').filter({ has: page.locator('time[datetime="2026-09-02"]') })
    await expect(monthDay.locator('.schedule-month-day__dots i')).toHaveCount(3)
    await expect(monthDay.locator('.schedule-month-day__courses')).toHaveText('3 COURSES')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./schedule?view=week&week=3')
    const scheduleScroll = page.locator('.schedule-week__scroll')
    const geometry = await scheduleScroll.evaluate((element) => {
      const scrollBox = element.getBoundingClientRect()
      const dayElements = Array.from(element.querySelectorAll<HTMLElement>('.schedule-day'))
      if (dayElements.length < 6) {
        throw new Error(`Expected at least 6 day columns, found ${dayElements.length}`)
      }
      const days = dayElements.map((day) => day.getBoundingClientRect())
      return {
        scrollable: element.scrollWidth > element.clientWidth,
        viewportRight: scrollBox.right,
        fridayRight: days[4].right,
        saturdayLeft: days[5].left
      }
    })

    expect(geometry.scrollable).toBe(true)
    expect(geometry.fridayRight).toBeLessThanOrEqual(geometry.viewportRight + 1)
    expect(geometry.saturdayLeft).toBeGreaterThanOrEqual(geometry.viewportRight - 1)

    const collegeCard = page.locator('[data-schedule-date="2026-09-16"] .schedule-course').filter({ hasText: '大学语文★' })
    await expect(collegeCard).not.toContainText('19:00')
    await expect(collegeCard.locator('.schedule-course__time')).toHaveCount(0)
    await expect(collegeCard).toContainText('1210')
    await expect(collegeCard.locator('.schedule-course__room')).toBeVisible()
    await expect(collegeCard).not.toContainText('李斌')
    await expect(collegeCard).not.toContainText('第 1–18 週')
  })
})
