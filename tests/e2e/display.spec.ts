import { axe, button, expect, open, seed, test, title } from './helpers'

const PAGES = ['today', 'plan', 'progress', 'me', 'result', 'goal', 'templates', 'templates/dumbbell-3', 'templates/barbell-3', 'goal/dumbbell-3', 'assess'] as const

for (const colorScheme of ['light', 'dark'] as const) {
  test(`ทุกหน้าผ่านการตรวจการเข้าถึง โหมด ${colorScheme}`, async ({ page }) => {
    test.slow()
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await open(page, seed(), '#today')
    for (const h of PAGES) {
      await page.goto(`/#${h}`)
      await expect(title(page)).toBeVisible()
      await axe(page, `${colorScheme} ${h}`)
    }
  })
}

test('จอกว้าง 320 พิกเซลไม่ต้องเลื่อนข้าง และปุ่มใหญ่พอสำหรับนิ้ว', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, seed(), '#today')
  for (const h of PAGES) {
    await page.goto(`/#${h}`)
    await expect(title(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h).toBeLessThanOrEqual(0)
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, summary, select, .option, nav a, input:not([type=checkbox],[type=radio],[hidden])')]
        .filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed')
        .map((e) => ({ r: e.getBoundingClientRect(), t: e.textContent?.slice(0, 20) ?? '' }))
        .filter(({ r }) => r.width > 0 && (r.height < 44 || r.width < 44))
        .map(({ r, t }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
    expect(small, h).toEqual([])
  }
})

test.describe('ตัวอักษรขยาย 200%', () => {
  // โหมดมือถือของเบราว์เซอร์จำลองย่อหน้าให้เอง จึงมองไม่เห็นส่วนที่ล้นจอ
  test.use({ isMobile: false, viewport: { width: 360, height: 740 } })
  test('ไม่ล้นจอ แม้เปิดตารางและรายการทั้งหมด', async ({ page }) => {
    await open(page, seed(), '#today')
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '212.5%', 'important'))
    for (const h of PAGES) {
      await page.goto(`/#${h}`)
      await expect(title(page)).toBeVisible()
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h).toBeLessThanOrEqual(0)
    }
  })
})

test('หน้าแรกไม่ล้นจอที่ 320 พิกเซล และเมื่อขยายตัวอักษร 200%', async ({ browser }) => {
  for (const [width, size] of [[320, '106.25%'], [360, '212.5%']] as const) {
    const page = await (await browser.newContext({ viewport: { width, height: 700 } })).newPage()
    await page.goto('/')
    await expect(title(page)).toBeVisible()
    await page.evaluate((s) => document.documentElement.style.setProperty('font-size', s, 'important'), size)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0)
    await page.context().close()
  }
})

test('ใช้คีย์บอร์ดอย่างเดียวเริ่มประเมินได้', async ({ page }) => {
  await page.goto('/')
  // กดก่อนหน้าเว็บวาดเสร็จจะไม่มีปุ่มให้โฟกัส
  await expect(button(page, 'เริ่มเลย')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(button(page, 'เริ่มเลย')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(title(page)).toHaveText('เริ่มจากตัวคุณ')
})

test('ลดการเคลื่อนไหวแล้วภาพสาธิตไม่เล่นเอง', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, seed(), '#today')
  await button(page, /วิธีทำ/).first().click()
  await expect(button(page, 'เล่นภาพ')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
