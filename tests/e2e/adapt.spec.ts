import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { EXERCISES } from '../../src/domain/exercises'
import { axe, button, daysAgo, expect, open, pick, seed, stored, test, title } from './helpers'

const dialog = (page: Page) => page.getByRole('dialog')
const answer = async (page: Page) => {
  await pick(page, 'วันนี้มีอาการเหล่านี้ไหม', 'ไม่มีข้อไหนเลย')
  await pick(page, /มีไข้/, 'ไม่ใช่')
  await pick(page, 'แรงวันนี้เป็นอย่างไร', 'ปกติ')
  await button(page, 'เริ่มอบอุ่นร่างกาย').click()
}
const toFirstMove = async (page: Page) => {
  await button(page, 'เริ่มฝึก').click()
  await answer(page)
  await button(page, /ข้าม แล้วเริ่มฝึก/).click()
}
/** ท่าฝึกของวันนี้ที่หน้าวันนี้แสดง */
const moves = (page: Page) => page.locator('.blocks section', { has: page.getByRole('heading', { name: 'ฝึกกล้ามเนื้อ' }) }).locator('.move-name').allTextContents()

for (const colorScheme of ['light', 'dark'] as const) {
  test(`ปรับเฉพาะวันนี้แล้วฝึกตามที่ปรับ แผนเดิมไม่เปลี่ยน โหมด ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await open(page, seed(), '#today')
    const before = await moves(page)
    await button(page, 'ปรับวันนี้').click()
    await expect(dialog(page).getByRole('status')).toContainText('ฝึกตามแผน')
    await pick(page, 'มีเวลาเท่าไร', '20 นาที')
    await pick(page, 'อุปกรณ์วันนี้', 'ไม่มี ใช้น้ำหนักตัว')
    await pick(page, 'ยังปวดเมื่อยส่วนไหน', 'หลัง')
    await expect(dialog(page).getByRole('status')).toContainText(/วันนี้ฝึก (1\d|20) นาที/)
    await expect(dialog(page).getByRole('heading', { name: 'ต่างจากแผนอย่างไร' })).toBeVisible()
    await axe(page, 'ปรับวันนี้')
    await button(page, 'ใช้แบบนี้').click()
    await expect(page.getByText('ปรับเฉพาะวันนี้', { exact: true })).toBeVisible()
    const after = await moves(page)
    expect(after.length).toBeGreaterThan(0)
    expect(after).not.toEqual(before)

    await button(page, 'เริ่มฝึก').click()
    await axe(page, 'ก่อนฝึกที่ปรับแล้ว')
    await answer(page)
    await button(page, /ข้าม แล้วเริ่มฝึก/).click()
    await expect(title(page)).toHaveText(after[0] ?? '')
    await button(page, 'บันทึกเซ็ตที่ 1').click()
    await button(page, 'หยุดฝึก').click()
    await button(page, 'พอแค่นี้สำหรับวันนี้').click()
    const s = (await stored(page)) as unknown as { tweak?: unknown; swaps: object; logs: unknown[] }
    expect(s.tweak).toBeUndefined()
    expect(s.swaps).toEqual({})
    expect(s.logs).toHaveLength(4)
  })
}

test('ยกเลิกที่ปรับไว้แล้วกลับเป็นแผนเดิม', async ({ page }) => {
  await open(page, seed(), '#today')
  const before = await moves(page)
  await button(page, 'ปรับวันนี้').click()
  await pick(page, 'มีเวลาเท่าไร', '15 นาที')
  await button(page, 'ใช้แบบนี้').click()
  expect(await moves(page)).not.toEqual(before)
  await button(page, 'แก้ที่ปรับไว้').click()
  await dialog(page).getByText(/^ตามแผน/).click()
  await button(page, 'ใช้ตามแผน').click()
  expect(await moves(page)).toEqual(before)
})

test('วันพักเลือกครั้งอื่นของสัปดาห์มาฝึกได้ แต่กล้ามเนื้อที่เพิ่งฝึกต้องรอ', async ({ page }) => {
  const s = seed()
  const day = new Date(`${daysAgo(0)}T00:00:00Z`).getUTCDay()
  const rest = { ...s, profile: { ...s.profile, setup: { ...s.profile.setup, days: [1, 3, 5].map((n) => (day + n) % 7).sort() } } }
  await open(page, rest, '#today')
  await expect(title(page)).toHaveText('วันนี้เป็นวันพัก')
  await expect(page.getByRole('heading', { name: 'ถ้าอยากฝึกวันนี้' })).toBeVisible()
  await axe(page, 'วันพัก')
  // ครั้งของพรุ่งนี้ใช้กล้ามเนื้อเดียวกัน จึงบอกก่อนเลือก
  await expect(page.getByText(/ถ้าทำวันนี้ พรุ่งนี้ควรพัก/).first()).toBeVisible()
  await button(page, /^ฝึก ทั้งตัว/).first().click()
  await expect(title(page)).toContainText('พร้อมฝึกทั้งตัว')
  // เพิ่งฝึกหลังเมื่อวาน ครั้งที่ใช้หลังจึงยังกดไม่ได้
  await page.evaluate((on) => {
    const x = JSON.parse(localStorage.getItem('mygyms:v1') ?? '{}') as { logs: { startedAt: string; id: string }[] }
    const last = x.logs.at(-1)
    if (last) x.logs.push({ ...last, id: 'y', startedAt: `${on}T03:00:00.000Z` })
    localStorage.setItem('mygyms:v1', JSON.stringify(x))
  }, daysAgo(1))
  await page.goto('/#today')
  await page.reload()
  await expect(button(page, /^ฝึก ทั้งตัว/).first()).toBeDisabled()
  await expect(page.getByText(/รอพรุ่งนี้ดีกว่า/).first()).toBeVisible()
})

test('กระโดดไปทำท่าอื่นก่อน แล้วแอปเตือนท่าที่ข้ามไว้ก่อนจบ', async ({ page }) => {
  await open(page, seed(), '#today')
  await toFirstMove(page)
  const first = (await title(page).textContent()) ?? ''
  await button(page, 'ดูทุกท่า').click()
  await axe(page, 'ทุกท่า')
  const names = await dialog(page).locator('.move-name').allTextContents()
  expect(names[1]).toBe(first)
  await dialog(page).getByRole('button', { name: names[3] ?? '' }).click()
  await expect(title(page)).toHaveText(names[3] ?? '')
  await expect(title(page)).toBeFocused()
  while (await button(page, 'ข้ามท่านี้').isVisible()) await button(page, 'ข้ามท่านี้').click()
  await button(page, 'ข้ามคาร์ดิโอ').click()
  await expect(page.getByText(/ยังเหลือ \d รายการ/)).toContainText(first)
  await axe(page, 'เตือนท่าที่ข้าม')
  await button(page, `กลับไปทำท่า ${first}`).click()
  await expect(title(page)).toHaveText(first)
})

test('ออกจากคาร์ดิโอไปทำท่าอื่น เวลาที่จับไว้หยุดรอ และแอปเตือนก่อนจบ', async ({ page }) => {
  await page.clock.install()
  await open(page, seed(), '#today')
  await toFirstMove(page)
  const jump = async (name: string) => {
    await button(page, 'ดูทุกท่า').click()
    await dialog(page).getByRole('button', { name }).click()
  }
  const first = (await title(page).textContent()) ?? ''
  await jump('เดินเร็ว')
  await button(page, 'เริ่มจับเวลา').click()
  await page.clock.fastForward('03:05')
  await jump(first)
  await page.clock.fastForward('05:00')
  while (await button(page, 'ข้ามท่านี้').isVisible()) await button(page, 'ข้ามท่านี้').click()
  await expect(page.getByRole('img', { name: /ผ่านไป 3 จาก/ })).toBeVisible()
  await jump('ผ่อนแรงและยืดเหยียด')
  await button(page, /สรุปผล/).click()
  await expect(page.getByText(/จับเวลาไว้ 3 นาที ยังไม่ได้บันทึก/)).toBeVisible()
  await button(page, /^กลับไปทำคาร์ดิโอ/).click()
  await expect(page.getByRole('img', { name: /ผ่านไป 3 จาก/ })).toBeVisible()
})

test('แก้เซ็ตที่ใส่ผิดระหว่างฝึก เห็นผลครั้งก่อน และสรุปบอกสิ่งที่ทำได้ดีขึ้น', async ({ page }) => {
  await open(page, seed(), '#today')
  // ท่าของวันนี้ขึ้นกับวันที่รันการทดสอบ จึงหาท่าดัมเบลจากหน้าจอแล้วใส่บันทึกของท่านั้น
  const names = await moves(page)
  const e = EXERCISES.find((x) => names.includes(x.name) && x.loadable && x.mode === 'reps' && x.gear.some((g) => g.length === 1 && g[0] === 'dumbbell'))
  if (!e) throw new Error('วันนี้ไม่มีท่าดัมเบล')
  await page.evaluate((id) => {
    const x = JSON.parse(localStorage.getItem('mygyms:v1') ?? '{}') as { logs: { entries: { exerciseId: string }[] }[] }
    for (const l of x.logs) for (const n of l.entries) n.exerciseId = id
    localStorage.setItem('mygyms:v1', JSON.stringify(x))
  }, e.id)
  await page.reload()
  await toFirstMove(page)
  await button(page, 'ดูทุกท่า').click()
  await dialog(page).getByRole('button', { name: e.name }).click()
  await expect(page.getByText(/12, 12 ครั้ง ที่ 9 กก./)).toBeVisible()
  await page.getByRole('textbox', { name: /น้ำหนัก/ }).fill('90')
  await button(page, 'บันทึกเซ็ตที่ 1').click()
  await button(page, 'เริ่มเซ็ตต่อไป').click()
  await button(page, /แก้เซ็ต 1/).click()
  await axe(page, 'แก้เซ็ต')
  await dialog(page).getByRole('textbox', { name: /น้ำหนัก/ }).fill('10')
  await button(page, 'บันทึกที่แก้').click()
  await expect(button(page, /แก้เซ็ต 1: 12 ครั้ง ที่ 10 กก./)).toBeVisible()
  // เซ็ตต่อไปต้องไม่เริ่มจากตัวเลขที่ใส่ผิด
  await expect(page.getByRole('textbox', { name: /น้ำหนัก/ })).toHaveValue('10')
  await button(page, 'พอแค่นี้ ไปท่าถัดไป').click()
  while (await button(page, 'ข้ามท่านี้').isVisible()) await button(page, 'ข้ามท่านี้').click()
  await button(page, 'ข้ามคาร์ดิโอ').click()
  await button(page, /สรุปผล/).click()
  await expect(page.getByRole('heading', { name: 'ดีกว่าที่เคยทำ' })).toBeVisible()
  await expect(page.getByText('เดิม 12 ครั้ง ที่ 9 กก.')).toBeVisible()
  await axe(page, 'สรุป')
  await button(page, 'บันทึกและจบการฝึก').click()
  expect((await stored(page))?.logs[3]?.entries[0]?.sets).toEqual([{ reps: 12, kg: 10 }])
})

test('เปลี่ยนท่าแค่ครั้งนี้ไม่ติดไปในแผน แต่เลือกทั้งแผนแล้วติด', async ({ page }) => {
  await open(page, seed(), '#today')
  await toFirstMove(page)
  const swap = async (scope: string) => {
    await button(page, 'เปลี่ยนท่า').click()
    await pick(page, 'ใช้ท่าใหม่เมื่อไร', scope)
    await dialog(page).locator('.move').first().click()
    await button(page, 'ข้ามท่านี้').click()
  }
  await swap('แค่ครั้งนี้')
  await swap('ทั้งแผน')
  await button(page, 'บันทึกเซ็ตที่ 1').click()
  await button(page, 'หยุดฝึก').click()
  await button(page, 'พอแค่นี้สำหรับวันนี้').click()
  expect(Object.keys((await stored(page))?.swaps ?? {})).toHaveLength(1)
})

test('เปลี่ยนท่าในแผนล่วงหน้า แล้วใส่วันฝึกลงปฏิทิน', async ({ page }) => {
  await open(page, seed(), '#plan')
  await page.locator('.sessions summary').first().click()
  const row = page.locator('.blocks section', { has: page.getByRole('heading', { name: 'ฝึกกล้ามเนื้อ' }) }).first().locator('.move').first()
  const from = (await row.locator('.move-name').textContent()) ?? ''
  await row.click()
  await page.getByText('เปลี่ยนท่านี้ในแผน').click()
  await axe(page, 'เปลี่ยนท่าในแผน')
  const to = (await dialog(page).locator('.moves .move-name').first().textContent()) ?? ''
  await dialog(page).locator('.moves .move').first().click()
  await expect(page.getByText(`เปลี่ยนท่า ${from} เป็น ${to} ในแผนแล้ว`)).toBeVisible()
  await expect(row.locator('.move-name')).toHaveText(to)

  await button(page, 'ใส่วันฝึกลงปฏิทิน').click()
  await axe(page, 'ปฏิทิน')
  await page.getByLabel('เวลาที่จะฝึก').fill('06:30')
  await pick(page, 'เตือนเมื่อไร', 'ก่อน 1 ชั่วโมง')
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'ดาวน์โหลดไฟล์ปฏิทิน').click()])
  expect(file.suggestedFilename()).toMatch(/\.ics$/)
  const text = (await readFile(await file.path(), 'utf8')).replaceAll('\r\n ', '')
  expect(text).toContain(`DTSTART:${daysAgo(0).replaceAll('-', '')}T063000`)
  expect(text).toContain('TRIGGER:-PT60M')
  expect(text).toContain(to.replaceAll('\u2060', ''))
})

test('ฝึกค้างอยู่แล้วเปิดดูแผน การฝึกไม่ถูกปิด และบอกว่าต้องจบก่อนจึงเปลี่ยนท่าได้', async ({ page }) => {
  await open(page, seed(), '#today')
  await toFirstMove(page)
  await button(page, 'บันทึกเซ็ตที่ 1').click()
  await page.goto('/#plan')
  await page.locator('.sessions summary').first().click()
  await page.locator('.blocks section', { has: page.getByRole('heading', { name: 'ฝึกกล้ามเนื้อ' }) }).first().locator('.move').first().click()
  await page.getByText('เปลี่ยนท่านี้ในแผน').click()
  await expect(dialog(page).getByText(/มีการฝึกที่ยังไม่จบ/)).toBeVisible()
  await expect(dialog(page).locator('.moves')).toHaveCount(0)
  expect((await stored(page))?.active).not.toBeNull()
})

test('แก้เซ็ตในบันทึกเก่า แล้วสถิติเปลี่ยนตาม', async ({ page }) => {
  await open(page, seed(), '#progress')
  await expect(page.locator('.records').getByText('12 ครั้ง ที่ 9 กก.')).toBeVisible()
  await button(page, /^ดูและแก้ ทั้งตัว/).first().click()
  await axe(page, 'บันทึกเก่า')
  await button(page, /แก้เซ็ต 1/).click()
  await dialog(page).getByRole('textbox', { name: /น้ำหนัก/ }).fill('11')
  await button(page, 'บันทึกที่แก้').click()
  await expect(button(page, /แก้เซ็ต 1/)).toBeFocused()
  const drop = async () => {
    await button(page, /แก้เซ็ต 2/).click()
    await button(page, 'ลบเซ็ตนี้').click()
  }
  await drop()
  await expect(dialog(page).getByRole('status')).toContainText('ลบท่า')
  await expect(button(page, 'เลิกทำ')).toBeFocused()
  await axe(page, 'ลบเซ็ตแล้ว')
  await button(page, 'เลิกทำ').click()
  await expect(button(page, /แก้เซ็ต 2/)).toBeVisible()
  await drop()
  await dialog(page).getByRole('button', { name: 'ปิด' }).click()
  await expect(page.locator('.records').getByText('12 ครั้ง ที่ 11 กก.')).toBeVisible()
  expect((await stored(page))?.logs[2]?.entries[0]?.sets).toEqual([{ reps: 12, kg: 11 }])
})

test('บาร์เบลบอกแผ่นที่ต้องใส่และเซ็ตอุ่นเครื่อง จำน้ำหนักบาร์ไว้', async ({ page }) => {
  const s = seed()
  const strong = { ...s, goal: { type: 'strength', weeks: 12, startOn: s.goal.startOn }, profile: { ...s.profile, fitness: { activeDays: 4, activeMinutes: 40, threeMonths: true, strength: 'regular', limitations: [] }, setup: { ...s.profile.setup, equipment: ['barbell', 'bench', 'dumbbell'], minutes: 60 } } }
  await open(page, strong, '#today')
  await toFirstMove(page)
  await page.getByRole('textbox', { name: /น้ำหนัก/ }).fill('60')
  await expect(page.getByText('ใส่แผ่นข้างละ 20 กก.')).toBeVisible()
  await expect(page.getByText('อุ่นเครื่องท่านี้ก่อน')).toBeVisible()
  await axe(page, 'บาร์เบล')
  await page.getByLabel('บาร์หนัก').selectOption('15')
  await expect(page.getByText('ใส่แผ่นข้างละ 20 + 2.5 กก.')).toBeVisible()
  await button(page, 'บันทึกเซ็ตที่ 1').click()
  await button(page, 'เริ่มเซ็ตต่อไป').click()
  await expect(page.getByText('อุ่นเครื่องท่านี้ก่อน')).toHaveCount(0)
  expect(((await stored(page)) as unknown as { barKg: number }).barKg).toBe(15)
})

test('กล่องใหม่ไม่ล้นจอที่ 320 พิกเซล และปุ่มใหญ่พอสำหรับนิ้ว', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, seed(), '#today')
  const check = async (where: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0)
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('dialog[open] button, dialog[open] select, dialog[open] .option, dialog[open] input[type=time], .player button')]
        .map((e) => ({ r: e.getBoundingClientRect(), t: e.textContent?.slice(0, 20) ?? '' }))
        .filter(({ r }) => r.width > 0 && (r.height < 44 || r.width < 44 || r.right > innerWidth + 1))
        .map(({ r, t }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
    expect(bad, where).toEqual([])
  }
  await button(page, 'ปรับวันนี้').click()
  await check('ปรับวันนี้')
  await dialog(page).getByRole('button', { name: 'ปิด' }).click()
  await toFirstMove(page)
  await button(page, 'บันทึกเซ็ตที่ 1').click()
  await button(page, 'เริ่มเซ็ตต่อไป').click()
  await check('ท่าฝึก')
  await button(page, /แก้เซ็ต 1/).click()
  await dialog(page).getByRole('textbox').first().fill('112.5')
  await check('แก้เซ็ต')
  expect(await dialog(page).getByRole('textbox').first().evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  await button(page, 'ไม่แก้').click()
  await button(page, 'ดูทุกท่า').click()
  await check('ทุกท่า')
})
