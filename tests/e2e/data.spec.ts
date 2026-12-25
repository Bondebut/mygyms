import { readFile } from 'node:fs/promises'
import { axe, button, expect, open, seed, stored, test, title } from './helpers'

test('สำรอง ลบ แล้วนำเข้ากลับมาได้ครบ', async ({ page }) => {
  await open(page, seed(), '#me')
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'บันทึกไฟล์สำรอง').first().click()])
  const text = await readFile(await file.path(), 'utf8')
  expect(JSON.parse(text)).toMatchObject({ app: 'mygyms' })

  await button(page, 'ถอนความยินยอมและลบข้อมูล').click()
  await axe(page, 'ยืนยันลบ')
  await button(page, 'ไม่ลบ').click()
  expect(await stored(page)).not.toBeNull()
  await button(page, 'ถอนความยินยอมและลบข้อมูล').click()
  await button(page, 'ลบทั้งหมด').click()
  await expect(title(page)).toHaveText('แผนออกกำลังกายที่เริ่มจากร่างกายของคุณ')
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mygyms')))).toEqual([])
})

test('นำเข้าไฟล์ผิดแล้วข้อมูลเดิมยังอยู่ นำเข้าไฟล์ถูกต้องยืนยันก่อน', async ({ page }) => {
  await open(page, seed(), '#me')
  const input = page.getByLabel('เลือกไฟล์สำรอง')
  const put = (body: string) => input.setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(body) })
  await put('{"app":"mygyms","state":{"v":1}}')
  await expect(page.getByRole('alert')).toContainText('ข้อมูลเดิมของคุณยังอยู่ครบ')
  expect((await stored(page))?.logs).toHaveLength(3)
  await put(JSON.stringify({ app: 'mygyms', state: { ...seed(), logs: [] } }))
  await expect(page.getByText(/มีบันทึกการฝึก 0 ครั้ง/)).toBeVisible()
  await axe(page, 'ยืนยันนำเข้า')
  await button(page, 'แทนที่ด้วยไฟล์นี้').click()
  expect((await stored(page))?.logs).toHaveLength(0)
})

test('ข้อมูลในเครื่องเสีย แอปยังเปิดได้และบอกผู้ใช้', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mygyms:v1', '{broken'))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('อ่านข้อมูลเดิมในเครื่องไม่ได้')
  expect(await page.evaluate(() => localStorage.getItem('mygyms:broken'))).toBe('{broken')
})

test('แก้วันฝึกแล้วแผนเปลี่ยนทันที และแก้เพศแล้วต้องตอบเรื่องตั้งครรภ์', async ({ page }) => {
  const s = seed()
  await open(page, { ...s, profile: { ...s.profile, body: { ...s.profile.body, sex: 'male' } } }, '#me')
  await button(page, 'แก้วันและเวลา').click()
  await page.getByText('60 นาที').click()
  await button(page, 'บันทึกคำตอบ').click()
  expect((await stored(page))?.profile.setup.minutes).toBe(60)
  await button(page, 'แก้ตัวคุณ').click()
  await page.getByText('หญิง', { exact: true }).click()
  await button(page, 'บันทึกคำตอบ').click()
  await expect(title(page)).toHaveText('โรคประจำตัวและยา')
  expect((await stored(page))?.profile.body.sex).toBe('male')
})

test('ใช้งานได้ตอนไม่มีเน็ต', async ({ page, context }) => {
  await open(page, seed(), '#today')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  await expect(title(page)).toContainText('วันนี้')
  await page.getByRole('link', { name: 'แผน' }).click()
  await expect(title(page)).toContainText('แผน 12 สัปดาห์')
})
