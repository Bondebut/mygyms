import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { TODAY, anyBody, cleared, permitOf, person } from '../testing/profiles'
import { bmi } from './assessment'
import { addDays } from './dates'
import { checkGoal, goalOptions, lossLimitPerWeek, lossTooFast, metricOptions, minHealthyWeight, suggestTarget, testOk } from './goals'
import { GOALS, type Goal } from './schema'

const heavy = person({ body: { weightKg: 80 } })
const permit = permitOf(heavy)
const lose = (to: number, weeks: Goal['weeks'] = 12) => checkGoal('lose', { metric: 'weight', from: 80, to }, weeks, heavy.body, permit)

describe('เป้าลดน้ำหนัก', () => {
  it('ไม่รับเป้าที่เร็วกว่า 1% ต่อสัปดาห์ แล้วเสนอเวลาที่นานขึ้น', () => {
    expect(lose(75).verdict).toBe('ok')
    expect(lose(72).verdict).toBe('stretch')
    expect(lose(68)).toMatchObject({ verdict: 'no', suggest: { weeks: 16 } })
  })
  it('ไม่รับเป้าที่ต่ำกว่า BMI 18.5', () => {
    expect(lose(48, 24).verdict).toBe('no')
    expect(lose(48, 24).suggest?.to).toBeGreaterThanOrEqual(minHealthyWeight(162))
  })
  it('ค่าที่เสนอแทนเมื่อน้ำหนักเกินเล็กน้อยไม่ถูกปัดจนเกิน 5%', () => {
    const p = person({ body: { heightCm: 150, weightKg: 53 } })
    const at = (to: number) => checkGoal('lose', { metric: 'weight', from: 53, to }, 8, p.body, permitOf(p))
    expect(at(at(43).suggest?.to ?? 0).verdict).not.toBe('no')
  })
  it('ทุกคำตอบที่ผ่านอยู่ในเกณฑ์ และทุกค่าที่เสนอแทนผ่านเกณฑ์จริง', async () => {
    await fc.assert(
      fc.property(anyBody, fc.integer({ min: 35, max: 160 }), fc.constantFrom(8 as const, 12 as const, 16 as const, 24 as const), (body, to, weeks) => {
        const { bp: _bp, restingHr: _hr, ...rest } = body
        const p = person({ body: rest })
        const ok = permitOf(p, cleared(p, 'moderate'))
        if (!goalOptions(p.body, ok).find((o) => o.type === 'lose')?.ok) return
        const from = p.body.weightKg
        const r = checkGoal('lose', { metric: 'weight', from, to }, weeks, p.body, ok)
        if (r.verdict !== 'no') {
          expect((from - to) / weeks).toBeLessThanOrEqual(lossLimitPerWeek(from) + 1e-9)
          expect(bmi({ ...p.body, weightKg: to })).toBeGreaterThanOrEqual(18.5)
        } else if (r.suggest) {
          const again = checkGoal('lose', { metric: 'weight', from, to: r.suggest.to ?? to }, r.suggest.weeks ?? weeks, p.body, ok)
          expect(again.verdict, JSON.stringify({ from, to, weeks, r, again })).not.toBe('no')
        }
      }),
      { numRuns: 1000 },
    )
  })
  it('ไม่เปิดให้เลือกเมื่อน้ำหนักปกติ เคยมีภาวะการกินผิดปกติ หรือเพิ่งคลอด', () => {
    const can = (p: ReturnType<typeof person>) => goalOptions(p.body, permitOf(p, cleared(p, 'moderate'))).find((o) => o.type === 'lose')?.ok
    expect(can(heavy)).toBe(true)
    expect(can(person({ body: { weightKg: 55 } }))).toBe(false)
    expect(can(person({ body: { weightKg: 80 }, health: { conditions: ['eatingDisorder'] } }))).toBe(false)
    expect(can(person({ body: { weightKg: 80 }, health: { maternity: 'postpartum' } }))).toBe(false)
  })
  it('ภาวะการกินผิดปกติทำให้ไม่มีตัววัดน้ำหนักหรือรอบเอวในทุกเป้าหมาย', () => {
    const p = person({ body: { weightKg: 80 }, health: { conditions: ['eatingDisorder'] } })
    for (const g of GOALS) expect(metricOptions(g, p.body, permitOf(p))).not.toEqual(expect.arrayContaining(['weight']))
    expect(checkGoal('muscle', { metric: 'weight', from: 60, to: 61 }, 12, p.body, permitOf(p)).verdict).toBe('no')
  })
})

describe('เป้าอื่น', () => {
  it('ค่าที่แอปเสนอผ่านเกณฑ์ของแอปเองเสมอ', () => {
    for (const type of GOALS) {
      for (const metric of metricOptions(type, heavy.body, permit)) {
        for (const from of metric === 'weight' ? [70, 80, 110] : metric === 'waist' ? [80, 95, 120] : [5, 10, 30]) {
          for (const weeks of [8, 12, 16, 24] as const) {
            const to = suggestTarget(type, metric, from, weeks, { ...heavy.body, weightKg: metric === 'weight' ? from : 80 })
            expect(checkGoal(type, { metric, from, to }, weeks, heavy.body, permit).verdict, `${type} ${metric} ${from} ${to} ${weeks}`).toBe('ok')
          }
        }
      }
    }
  })
  it('ไม่รับเป้าที่ไกลเกินไปหรือผิดทิศ', () => {
    expect(checkGoal('strength', { metric: 'pushups', from: 5, to: 60 }, 8, heavy.body, permit).verdict).toBe('no')
    expect(checkGoal('strength', { metric: 'pushups', from: 5, to: 5 }, 8, heavy.body, permit).verdict).toBe('no')
    expect(checkGoal('health', { metric: 'waist', from: 90, to: 95 }, 8, heavy.body, permit).verdict).toBe('no')
    expect(checkGoal('muscle', { metric: 'weight', from: 60, to: 70 }, 12, heavy.body, permit)).toMatchObject({ verdict: 'no', suggest: { to: 63 } })
  })
})

it('ส่วนที่ยังเจ็บอยู่ทำให้ทดสอบหรือตั้งเป้าด้วยท่านั้นไม่ได้ ส่วนที่หายแล้วทำได้', () => {
  const sore = (part: 'knee' | 'shoulder' | 'lowBack' | 'ankle', now: boolean) => [{ part, now }]
  expect(testOk('chairStand', permit, sore('knee', true))).toBe(false)
  expect(testOk('chairStand', permit, sore('knee', false))).toBe(true)
  expect(testOk('pushups', permit, sore('shoulder', true))).toBe(false)
  expect(testOk('plank', permit, sore('lowBack', true))).toBe(false)
  expect(testOk('singleLeg', permit, sore('ankle', true))).toBe(false)
  expect(testOk('weight', permit, sore('knee', true))).toBe(true)
  expect(metricOptions('strength', heavy.body, permit, sore('shoulder', true))).not.toContain('pushups')
  expect(checkGoal('strength', { metric: 'pushups', from: 5, to: 8 }, 12, heavy.body, permit, sore('shoulder', true)).verdict).toBe('no')
})

describe('เตือนเมื่อน้ำหนักลดเร็ว', () => {
  const m = (day: number, value: number) => ({ id: `${day}`, on: addDays(TODAY, day), metric: 'weight' as const, value })
  it('ดูอย่างน้อยสองสัปดาห์ จึงไม่ตกใจกับน้ำหนักที่แกว่งรายวัน', () => {
    expect(lossTooFast([m(0, 80), m(3, 78)])).toBeNull()
    expect(lossTooFast([m(0, 80), m(14, 79)])).toBeNull()
    expect(lossTooFast([m(0, 80), m(14, 77)])).toBe(1.5)
    expect(lossTooFast([])).toBeNull()
  })
})
