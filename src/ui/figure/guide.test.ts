import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../../domain/exercises'
import { leadPath, skeleton, type Pose } from './geometry'
import { guideOf, momentAt, repSeconds } from './guide'
import { DEMOS } from './poses'

const speed = (p: Pose, q: Pose) => {
  const [a, b] = [skeleton(p), skeleton(q)]
  return Math.max(...([[a.hip, b.hip], [a.near.hand, b.near.hand], [a.far.hand, b.far.hand], [a.near.ankle, b.near.ankle], [a.far.ankle, b.far.ankle], [a.near.knee, b.near.knee], [a.neck, b.neck], [a.head, b.head]] as const).map(([x, y]) => Math.hypot(x[0] - y[0], x[1] - y[1])))
}

describe('อนิเมชันนำท่า', () => {
  it('ทุกท่ามีภาพและจังหวะ และท่านับครั้งใช้ 4 วินาทีเท่ากับที่แผนคิดเวลา', () => {
    for (const e of EXERCISES) {
      const g = guideOf(e.id)
      expect(DEMOS[e.id], e.id).toBeDefined()
      if (e.mode === 'reps') {
        expect(g.kind, e.id).toBe('move')
        expect(repSeconds(g), e.id).toBeCloseTo(4)
      }
    }
  })
  it('ท่าที่บอกให้ขยับต้องเห็นการขยับในภาพจริง และมีเส้นนำสายตาเมื่อขยับชัด', () => {
    for (const e of EXERCISES) {
      const d = DEMOS[e.id]
      if (!d || guideOf(e.id).kind === 'hold') continue
      const moved = speed(d.p[0], d.p[1])
      expect(moved, e.id).toBeGreaterThan(3)
      if (moved >= 8 && e.id !== 'cat-cow') expect(leadPath(d.p[0], d.p[1]), e.id).not.toBeNull()
    }
  })
  it('หายใจออกในช่วงที่สั้นกว่าซึ่งเป็นช่วงออกแรง', () => {
    for (const e of EXERCISES.filter((x) => x.mode === 'reps')) {
      const g = guideOf(e.id)
      if (g.kind !== 'move') continue
      const out = g.beats.find((b) => b.breath === 'out')
      const back = g.beats.find((b) => b.breath === 'in')
      expect(out && back && out.sec < back.sec, e.id).toBe(true)
    }
  })
  it('ตำแหน่งต่อเนื่อง ไม่กระโดด และนับครั้งถูกต้อง', () => {
    const g = guideOf('goblet-squat')
    for (let s = 0; s < 12; s += 0.05) expect(Math.abs(momentAt(g, s + 0.05).t - momentAt(g, s).t)).toBeLessThan(0.08)
    expect(momentAt(g, 0).t).toBe(0)
    expect(momentAt(g, 2.3).t).toBeCloseTo(1)
    expect(momentAt(g, 3.99).reps).toBe(0)
    expect(momentAt(g, 8.01).reps).toBe(2)
    const h = guideOf('plank')
    for (let s = 0; s < 20; s += 0.05) expect(Math.abs(momentAt(h, s + 0.05).t - momentAt(h, s).t)).toBeLessThan(0.06)
  })
})
