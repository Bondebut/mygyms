import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'

export const TODAY = () => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date())
  return p
}
export const daysAgo = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date(Date.now() - n * 86_400_000))

/** ทุกการทดสอบต้องไม่มีข้อผิดพลาดในคอนโซล และไม่มีการติดต่อเครื่องอื่น */
export const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const bad: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') bad.push(m.text())
      })
      page.on('pageerror', (e) => bad.push(e.message))
      page.on('request', (r) => {
        const u = new URL(r.url())
        if (u.protocol.startsWith('http') && u.host !== 'localhost:4173') bad.push(`ติดต่อภายนอก ${r.url()}`)
      })
      await use(undefined)
      expect(bad).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
export const pick = (page: Page, legend: string | RegExp, label: string) => page.getByRole('group', { name: legend }).getByText(label, { exact: true }).click()
export const title = (page: Page) => page.getByRole('heading', { level: 1 })

export async function axe(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect(r.violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
}

export async function consent(page: Page) {
  await page.goto('/')
  await page.getByText('ฉันอายุครบ 20 ปีแล้ว').click()
  await page.getByText(/ฉันยินยอมให้แอปใช้ข้อมูลสุขภาพ/).click()
  await button(page, 'เริ่มประเมิน').click()
}

export interface Answers {
  symptom?: string
  urgent?: string
  condition?: string
  sys?: string
  dia?: string
  birthYear?: string
}

export async function assess(page: Page, a: Answers = {}, scan?: (where: string) => Promise<void>) {
  const next = async (where: string) => {
    await scan?.(where)
    await button(page, 'ต่อไป').click()
  }
  await page.getByLabel('ปีเกิด (พ.ศ.)').fill(a.birthYear ?? '2533')
  await pick(page, 'เพศกำเนิด', 'หญิง')
  await page.getByLabel('ส่วนสูง').fill('162')
  await page.getByLabel('น้ำหนัก').fill('๖๘')
  await next('ตัวคุณ')
  await pick(page, /กำลังเป็นอยู่/, a.urgent ?? 'ไม่มีข้อไหนเลย')
  await pick(page, /ใน 3 เดือนที่ผ่านมา/, a.symptom ?? 'ไม่มีข้อไหนเลย')
  await next('อาการ')
  await pick(page, /มีหรือเคยมีข้อไหนบ้าง/, a.condition ?? 'ไม่มีข้อไหนเลย')
  await pick(page, /กินหรือฉีดยา/, 'ไม่ได้ใช้')
  await pick(page, 'การตั้งครรภ์', 'ไม่ได้ตั้งครรภ์ และไม่ได้คลอดในปีที่ผ่านมา')
  if (a.sys) await page.getByLabel('ตัวบน').fill(a.sys)
  if (a.dia) await page.getByLabel('ตัวล่าง').fill(a.dia)
  await next('โรคและยา')
  await page.getByLabel(/สัปดาห์ละกี่วัน/).fill('2')
  await page.getByLabel('วันละประมาณ').fill('20')
  await pick(page, /ครบ 3 เดือน/, 'ยังไม่ครบ หรือทำๆ หยุดๆ')
  await pick(page, 'เคยฝึกกล้ามเนื้อไหม', 'ไม่เคย หรือหยุดไปนานเกิน 6 เดือน')
  await pick(page, 'เรื่องการทรงตัว', 'ไม่มีข้อไหนเลย')
  await pick(page, /ลงไปนอนกับพื้น/, 'ได้')
  await next('การออกแรง')
  await pick(page, 'เลือกทุกส่วนที่มีปัญหา', 'ไม่มี')
  await next('ส่วนที่เจ็บ')
  await pick(page, 'สถานที่', 'บ้าน มีอุปกรณ์บางอย่าง')
  await pick(page, 'อุปกรณ์ที่ใช้ได้', 'ดัมเบล')
  await pick(page, /คาร์ดิโอที่ชอบ/, 'เดินเร็ว')
  await next('อุปกรณ์')
  for (const d of ['จันทร์', 'พุธ', 'ศุกร์']) await pick(page, 'วันที่ว่าง', d)
  await pick(page, /เวลาต่อครั้ง/, '45 นาที')
  await scan?.('วันและเวลา')
  await button(page, 'ดูผลประเมิน').click()
}

/** สถานะพร้อมฝึกวันนี้ มีบันทึกย้อนหลังสามสัปดาห์ */
export function seed(extra: Record<string, unknown> = {}) {
  const today = TODAY()
  const day = new Date(`${today}T00:00:00Z`).getUTCDay()
  const other = [(day + 2) % 7, (day + 4) % 7]
  const start = daysAgo(21)
  const log = (n: number, week: number, kg: number) => ({
    id: `l${n}`, sessionId: `w${week}-d${day}`, week, title: 'ทั้งตัวและคาร์ดิโอ', startedAt: `${daysAgo(n)}T03:00:00.000Z`, minutes: 42, light: false, effort: 6,
    entries: [{ exerciseId: 'one-arm-row', target: [8, 12], sets: [{ reps: 12, kg }, { reps: 12, kg }], feel: 'right', pain: 0 }],
    cardio: { modality: 'walk', intensity: week < 3 ? 'light' : 'moderate', minutes: 20, vigorousMinutes: 0 },
  })
  return {
    v: 1, consentAt: `${start}T03:00:00.000Z`,
    profile: {
      body: { birthYear: 1990, sex: 'female', heightCm: 162, weightKg: 67, waistCm: 84 },
      health: { urgent: [], symptoms: [], conditions: [], meds: [], maternity: 'none', falls: [], floorOk: true, answeredOn: start },
      fitness: { activeDays: 2, activeMinutes: 20, threeMonths: false, strength: 'none', limitations: [] },
      setup: { equipment: ['dumbbell', 'band'], modality: 'walk', days: [day, ...other].sort(), minutes: 45 },
    },
    clearance: null,
    goal: { type: 'lose', weeks: 12, startOn: start, outcome: { metric: 'weight', from: 68, to: 64 } },
    shiftDays: 0, swaps: {}, excluded: [],
    logs: [log(21, 1, 8), log(14, 2, 8), log(7, 3, 9)],
    measures: [{ id: 'm1', on: start, metric: 'weight', value: 68 }, { id: 'm2', on: daysAgo(10), metric: 'weight', value: 67.4 }, { id: 'm3', on: daysAgo(3), metric: 'weight', value: 67 }],
    active: null, holdSince: null,
    ...extra,
  }
}

/** เปิดแอปโดยใส่สถานะไว้ก่อน ครั้งต่อไปที่โหลดหน้าจะใช้ข้อมูลที่แอปบันทึกเอง */
export async function open(page: Page, state: unknown, hash = '') {
  await page.addInitScript((s) => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1')
      localStorage.setItem('mygyms:v1', s)
    }
  }, JSON.stringify(state))
  await page.goto(`/${hash}`)
}

export const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mygyms:v1') ?? 'null') as ReturnType<typeof seed> | null)
