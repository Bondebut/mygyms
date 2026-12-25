import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise } from './exercises'
import { BAR_CHOICES, PLATES, isBarbell, platesFor, rampSets } from './ramp'

describe('เซ็ตอุ่นเครื่อง', () => {
  it('ไต่ขึ้นเรื่อยๆ และเบากว่าเซ็ตจริงเสมอ', async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...EXERCISES), fc.integer({ min: 0, max: 600 }), fc.constantFrom(...BAR_CHOICES), (e, half, bar) => {
        const kg = half / 2
        const sets = rampSets(kg, e, bar)
        expect(sets.length).toBeLessThanOrEqual(3)
        sets.forEach((s, i) => {
          expect(s.kg).toBeGreaterThan(0)
          expect(s.kg).toBeLessThanOrEqual(kg * 0.9)
          expect(s.kg).toBeGreaterThan(sets[i - 1]?.kg ?? 0)
          if (isBarbell(e)) expect(platesFor(s.kg, bar)?.total).toBeCloseTo(s.kg)
        })
      }),
    )
  })
  it('บาร์เบล 60 กก. เริ่มจากบาร์เปล่า', () => {
    expect(rampSets(60, getExercise('barbell-back-squat'))).toEqual([{ kg: 20, reps: 8 }, { kg: 35, reps: 5 }, { kg: 47.5, reps: 3 }])
  })
  it('น้ำหนักเบาและท่าน้ำหนักตัวไม่ต้องอุ่นเครื่องเพิ่ม', () => {
    expect(rampSets(5, getExercise('goblet-squat'))).toEqual([])
    expect(rampSets(0, getExercise('pushup'))).toEqual([])
    expect(rampSets(20, getExercise('barbell-press'))).toEqual([])
  })
})

describe('แผ่นน้ำหนัก', () => {
  it('รวมแผ่นทั้งสองข้างกับบาร์ไม่เกินที่ต้องการ และขาดไม่เกินแผ่นเล็กสุดสองแผ่น', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 3000 }), fc.constantFrom(...BAR_CHOICES), (tenth, bar) => {
        const kg = tenth / 10
        const r = platesFor(kg, bar)
        if (kg < bar) {
          expect(r).toBeNull()
          return
        }
        expect(r?.total).toBeLessThanOrEqual(kg + 1e-9)
        expect(kg - (r?.total ?? 0)).toBeLessThan(2 * 1.25 + 1e-9)
        for (const p of r?.side ?? []) expect(PLATES).toContain(p)
      }),
    )
  })
  it('ตัวอย่างที่ใช้บ่อย', () => {
    expect(platesFor(60)?.side).toEqual([20])
    expect(platesFor(72.5)?.side).toEqual([25, 1.25])
    expect(platesFor(20)).toEqual({ side: [], total: 20 })
    expect(platesFor(61, 15)).toEqual({ side: [20, 2.5], total: 60 })
  })
})
