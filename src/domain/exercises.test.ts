import { describe, expect, it } from 'vitest'
import { DEMOS } from '../ui/figure/poses'
import { skeleton } from '../ui/figure/geometry'
import { EXERCISES, getExercise } from './exercises'

describe('คลังท่า', () => {
  it('รหัสไม่ซ้ำ มีวิธีทำอย่างน้อยสองขั้น และมีข้อควรระวัง', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
    for (const e of EXERCISES) {
      expect(e.steps.length, e.id).toBeGreaterThanOrEqual(2)
      expect(e.watch.length, e.id).toBeGreaterThan(5)
    }
  })
  it.each(EXERCISES.map((e) => e.id))('%s มีภาพสาธิตที่วาดได้', (id) => {
    const demo = DEMOS[id]
    if (!demo) throw new Error('ไม่มีภาพ')
    for (const pose of demo.p) {
      const k = skeleton(pose)
      for (const point of [k.hip, k.neck, k.head, k.near.hand, k.near.knee, k.near.ankle, k.far.hand, k.far.ankle]) {
        expect(Number.isFinite(point[0]) && Number.isFinite(point[1])).toBe(true)
        expect(point[1]).toBeLessThanOrEqual(100)
        expect(point[1]).toBeGreaterThan(-20)
      }
    }
  })
  it('ท่าบาร์เบลและเดดลิฟต์ถูกตัดเมื่อเคยเจ็บหลัง', () => {
    for (const e of EXERCISES.filter((x) => x.gear.every((g) => g.includes('barbell')) && x.pattern === 'hinge')) expect(e.avoid, e.id).toContain('lowBack')
  })
  it('ขอท่าที่ไม่มีจริงแล้วต้องแจ้งข้อผิดพลาด', () => expect(() => getExercise('nope')).toThrow())
})
