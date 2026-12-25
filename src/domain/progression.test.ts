import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, permitOf, person } from '../testing/profiles'
import { addDays } from './dates'
import { EXERCISES, getExercise } from './exercises'
import { EASIER, HARDER, advise, comeback, earnVigorous, nextLoad } from './progression'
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
/** คำแนะนำในวันที่ 4 หลังเริ่ม ถ้าไม่ระบุวัน */
const next = (i: typeof item, logs: SessionLog[], f = fit, day = 4, light = false) => advise({ item: i, logs, fit: f, today: addDays(TODAY, day), light })

describe('คำแนะนำครั้งถัดไป', () => {
  it('ครั้งแรกให้เริ่มเบา', () => expect(next(item, [], fit).kind).toBe('start'))
  it('ทำครบครั้งเดียวยังไม่เพิ่ม ครบสองครั้งติดจึงเพิ่มไม่เกิน 10%', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'right' })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'right' })
    expect(next(item, [a], fit)).toMatchObject({ kind: 'keep', kg: 20 })
    const up = next(item, [a, b], fit)
    expect(up.kind).toBe('up')
    expect('kg' in up && up.kg).toBeGreaterThan(20)
    expect('kg' in up && up.kg).toBeLessThanOrEqual(22)
  })
  it('ไม่เพิ่มถ้ารู้สึกหนัก และลดเมื่อหนักไปสองครั้งติด', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'hard' })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(6, 20) })
    expect(next(item, [a], fit).kind).toBe('keep')
    expect(next(item, [a, b], fit)).toMatchObject({ kind: 'down', kg: 18 })
  })
  it('เจ็บเกิน 3 ให้เปลี่ยนท่าแทนการเพิ่ม', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20), pain: 4 })
    expect(next(item, [a], fit).kind).toBe('swap')
  })
  it('วันที่ฝึกแบบเบาไม่นำมาคิด', () => {
    const a = log(0, { exerciseId: 'goblet-squat', sets: sets(12, 20) })
    const b = log(2, { exerciseId: 'goblet-squat', sets: sets(12, 8) }, { light: true })
    expect(next(item, [a, b], fit)).toMatchObject({ kg: 20 })
  })
  it('ท่าน้ำหนักตัวเลื่อนเป็นท่าที่ยากขึ้นเมื่อปลอดภัยเท่านั้น', () => {
    const done = [0, 2].map((d) => log(d, { exerciseId: 'sit-to-stand', sets: sets(12) }))
    const move = { exerciseId: 'sit-to-stand', reps: [8, 12] as [number, number] }
    expect(next(move, done, fit)).toMatchObject({ kind: 'up', to: 'bodyweight-squat' })
    const sore = person({ fitness: { limitations: [{ part: 'knee', now: true }] } })
    const r = next(move, done, fitFor(sore, permitOf(sore)))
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

describe('คำแนะนำที่ต้องไม่หนักเกินจริง', () => {
  const good = (day: number, extra: Partial<Entry> = {}, more: Partial<SessionLog> = {}) => log(day, { exerciseId: 'goblet-squat', sets: sets(12, 20), feel: 'right', ...extra }, more)
  const ready = [good(0), good(2)]

  it('ทำไม่ครบเซ็ตที่แผนกำหนดไม่นับว่าพร้อมเพิ่ม', () => {
    const one = { sets: [{ reps: 12, kg: 20 }] }
    expect(next(item, [good(0, one), good(2, one)]).kind).toBe('keep')
    expect(next(item, [good(0, { planned: 3 }), good(2, { planned: 3 })]).kind).toBe('keep')
    expect(next(item, [good(0, { planned: 2 }), good(2, { planned: 2 })]).kind).toBe('up')
  })
  it('วันที่ฝึกแบบเบาใช้น้ำหนักน้อยลง ไม่ใช่มากขึ้น', () => {
    expect(next(item, ready, fit, 4, true)).toMatchObject({ kind: 'down', kg: 18 })
  })
  it('เว้นเกิน 14 วันลดลงราว 10% และเกิน 56 วันให้เริ่มใหม่', () => {
    expect(next(item, ready, fit, 16).kind).toBe('up')
    expect(next(item, ready, fit, 17)).toMatchObject({ kind: 'down', kg: 18 })
    expect(next(item, ready, fit, 58)).toMatchObject({ kind: 'down', kg: 18 })
    expect(next(item, ready, fit, 59).kind).toBe('start')
  })
  it('จำนวนครั้งที่ตั้งไว้เพิ่มขึ้น น้ำหนักต้องไม่เพิ่มตาม', () => {
    const heavy = [0, 2].map((d) => good(d, { target: [4, 6], sets: sets(6, 40) }))
    expect(next({ ...item, reps: [6, 10] }, heavy)).toMatchObject({ kind: 'down', kg: 33 })
    expect(next({ ...item, reps: [5, 8] }, heavy)).toMatchObject({ kind: 'keep', kg: 40 })
    expect(next({ ...item, reps: [4, 6] }, heavy).kind).toBe('up')
  })
  it('จบเพราะเจ็บไม่นับว่าทำได้ดี', () => {
    expect(next(item, [good(0), good(2, {}, { stopped: 'pain' })]).kind).toBe('keep')
  })
  it('มีแต่ยางยืด คำแนะนำไม่พูดเรื่องกิโลกรัม', () => {
    const q = person({ setup: { equipment: ['band'] } })
    const f = fitFor(q, permitOf(q))
    const row = { exerciseId: 'band-row', reps: [8, 12] as [number, number] }
    const logs = [0, 2].map((d) => log(d, { exerciseId: 'band-row', sets: sets(12, 5), feel: 'right' }))
    for (const a of [next(row, [], f), next(row, logs, f)]) {
      expect(a.text).not.toContain('กก.')
      expect('kg' in a && a.kg).toBeFalsy()
    }
  })
})

describe('หยุดไปนาน', () => {
  const last = log(0, { exerciseId: 'plank' }, { week: 5 })
  const on = (days: number, week: number) => comeback([last], addDays(TODAY, days), week, addDays(TODAY, -28), addDays(TODAY, -28))
  it.each([
    [10, 6, null],
    [11, 7, 5],
    [18, 7, 4],
    [29, 9, 2],
  ] as const)('หยุด %i วัน', (days, week, back) => {
    expect(on(days, week)?.week ?? null).toBe(back)
  })
  it('ตั้งแผนแล้วไม่ได้เริ่ม ต้องเริ่มที่สัปดาห์ 1 ไม่ข้ามไปสัปดาห์ที่หนักขึ้น', () => {
    expect(comeback([], addDays(TODAY, 10), 2, TODAY, TODAY)).toBeNull()
    expect(comeback([], addDays(TODAY, 21), 4, TODAY, TODAY)).toMatchObject({ week: 1, days: null })
    // เลขสัปดาห์จากแผนก่อนหน้าใช้กับแผนใหม่ไม่ได้
    expect(comeback([last], addDays(TODAY, 40), 6, addDays(TODAY, 5), addDays(TODAY, 5))).toMatchObject({ week: 1, days: null })
  })
})

describe('ช่วงหนักต้องฝึกจริงก่อน', () => {
  const start = permitOf(p)
  const weekly = (weeks: number[]) => weeks.map((w) => log(-7 * w, { exerciseId: 'plank' }))
  it('ปฏิทินผ่านไปโดยไม่ได้ฝึก ช่วงหนักจะเลื่อนออกไป', () => {
    expect(start.vigorousFromWeek).toBe(7)
    expect(earnVigorous(start, [], TODAY, 9).vigorousFromWeek).toBe(15)
    expect(earnVigorous(start, weekly([0, 1, 2]), TODAY, 9).vigorousFromWeek).toBe(12)
    expect(earnVigorous(start, weekly([0, 1, 2, 3, 5, 6]), TODAY, 9).vigorousFromWeek).toBe(7)
  })
  it('คนที่ฝึกสม่ำเสมออยู่แล้วและคนที่ไม่มีช่วงหนักไม่เปลี่ยน', () => {
    const regular = permitOf(person({ fitness: REGULAR }))
    expect(earnVigorous(regular, [], TODAY, 3)).toBe(regular)
    const none = permitOf(person({ body: { birthYear: 1970 } }))
    expect(earnVigorous(none, [], TODAY, 3)).toBe(none)
  })
})
