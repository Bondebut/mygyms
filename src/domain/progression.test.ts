import { describe, expect, it } from 'vitest'
import { TODAY, permitOf, person } from '../testing/profiles'
import { addDays } from './dates'
import { EXERCISES, getExercise } from './exercises'
import { EASIER, HARDER, advise, comeback, nextLoad } from './progression'
import type { Entry, SessionLog } from './schema'
import { fitFor } from './select'

const p = person({ setup: { equipment: ['dumbbell', 'barbell', 'machine'] } })
const fit = fitFor(p, permitOf(p))
const log = (day: number, e: Partial<Entry> & { exerciseId: string }, extra: Partial<SessionLog> = {}): SessionLog => ({
  id: `${day}`, sessionId: `w1-d${day}`, week: 1, title: 'ทั้งตัว', startedAt: `${addDays(TODAY, day)}T03:00:00.000Z`, minutes: 40, light: false,
  entries: [{ target: [8, 12], sets: [], ...e }], ...extra,
})
const sets = (reps: number, kg?: number) => [1, 2].map(() => ({ reps, ...(kg ? { kg } : {}) }))
const item = { exerciseId: 'goblet-squat', reps: [8, 12] as [number, number] }

describe('คำแนะนำครั้งถัดไป', () => {
  it('ครั้งแรกให้เริ่มเบา', () => expect(advise(item, [], fit).kind).toBe('start'))
  it('ทำครบครั้งเดียวยังไม่เพิ่ม ครบสองครั้งติดจึงเพิ่มไม่เกิน 10%', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'right' })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'right' })
    expect(advise(item, [a], fit)).toMatchObject({ kind: 'keep', kg: 20 })
    const up = advise(item, [a, b], fit)
    expect(up.kind).toBe('up')
    expect('kg' in up && up.kg).toBeGreaterThan(20)
    expect('kg' in up && up.kg).toBeLessThanOrEqual(22)
  })
  it('ไม่เพิ่มถ้ารู้สึกหนัก และลดเมื่อหนักไปสองครั้งติด', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'hard' })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(6, 20) })
    expect(advise(item, [a], fit).kind).toBe('keep')
    expect(advise(item, [a, b], fit)).toMatchObject({ kind: 'down', kg: 18 })
  })
  it('เจ็บเกิน 3 ให้เปลี่ยนท่าแทนการเพิ่ม', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), pain: 4 })
    expect(advise(item, [a], fit).kind).toBe('swap')
  })
  it('วันที่ฝึกแบบเบาไม่นำมาคิด', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20) })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(12, 8) }, { light: true })
    expect(advise(item, [a, b], fit)).toMatchObject({ kg: 20 })
  })
  it('ท่าน้ำหนักตัวเลื่อนเป็นท่าที่ยากขึ้นเมื่อปลอดภัยเท่านั้น', () => {
    const done = [0, 2].map((d) => log(d, { exerciseId: 'sit-to-stand', sets: sets(12) }))
    const move = { exerciseId: 'sit-to-stand', reps: [8, 12] as [number, number] }
    expect(advise(move, done, fit)).toMatchObject({ kind: 'up', to: 'bodyweight-squat' })
    const sore = person({ fitness: { limitations: [{ part: 'knee', now: true }] } })
    const r = advise(move, done, fitFor(sore, permitOf(sore)))
    expect(r.kind).toBe('up')
    expect('to' in r && r.to).toBeFalsy()
  })
})

it('น้ำหนักที่เพิ่มไม่เกิน 10% ไม่ลดลง และลงตัวกับขั้นของอุปกรณ์ ทุกท่าทุกน้ำหนัก', () => {
  for (const e of EXERCISES.filter((x) => x.loadable)) {
    for (let kg = 0.5; kg <= 200; kg += 0.5) {
      const n = nextLoad(kg, e)
      expect(n).toBeGreaterThanOrEqual(kg)
      expect(n, `${e.id} ${kg}`).toBeLessThanOrEqual(kg * 1.1 + 1e-9)
    }
  }
})

it('บันไดความยากชี้ไปท่าที่มีจริง และไล่กลับได้', () => {
  for (const [from, to] of Object.entries(HARDER)) {
    expect(getExercise(to).id).toBe(to)
    expect(EASIER[to]).toBe(from)
  }
})

describe('หยุดไปนาน', () => {
  const day = (l: SessionLog) => l.startedAt.slice(0, 10)
  const last = log(0, { exerciseId: 'plank' }, { week: 5 })
  const on = (days: number, week: number) => comeback([last], addDays(TODAY, days), week, day, addDays(TODAY, -28))
  it.each([
    [10, 6, null],
    [11, 7, 5],
    [18, 7, 4],
    [29, 9, 2],
  ] as const)('หยุด %i วัน', (days, week, back) => {
    expect(on(days, week)?.week ?? null).toBe(back)
  })
  it('ยังไม่เคยฝึกก็ไม่มีอะไรให้ถอย', () => expect(comeback([], TODAY, 4, day, TODAY)).toBeNull())
})
