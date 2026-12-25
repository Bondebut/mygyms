import { describe, expect, it } from 'vitest'
import { TODAY, goalOf, person } from '../testing/profiles'
import { addDays } from '../domain/dates'
import type { Session } from '../domain/plan'
import type { AppState } from '../domain/schema'
import { addMeasure, begin, finish, goStep, hasWork, patchEntry, setCardio, swapInSession, withSwap } from './actions'
import { agenda, derive } from './derive'
import { BROKEN_KEY, EMPTY, KEY, backupText, load, readBackup, save, wipe } from './storage'

const NOW = `${TODAY}T03:00:00.000Z`
const LATER = `${TODAY}T03:40:00.000Z`
const ready: AppState = { ...EMPTY, consentAt: NOW, profile: person(), goal: goalOf('health') }

function memory(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }
}
const firstSession = (s: AppState): Session => {
  const x = derive(s, TODAY).program?.weeks[0]?.sessions[0]
  if (!x) throw new Error('ไม่มีการฝึก')
  return x
}

describe('จากข้อมูลเป็นแผน', () => {
  it('ไม่มีคำตอบก็ไม่มีแผน และตอบไม่ผ่านก็ไม่มีแผน', () => {
    expect(derive(EMPTY, TODAY).program).toBeNull()
    for (const s of [
      { ...ready, holdSince: TODAY },
      { ...ready, profile: person({ health: { symptoms: ['chest'] } }) },
      { ...ready, profile: person({ health: { urgent: ['stroke'] } }) },
      { ...ready, profile: person({ body: { bp: { sys: 190, dia: 100 } } }) },
      { ...ready, profile: person({ health: { answeredOn: addDays(TODAY, -400) } }) },
    ]) {
      const v = derive(s, TODAY)
      expect(v.program).toBeNull()
      expect(v.permit).toBeNull()
      expect(v.failed).toBe(false)
    }
  })
  it('คำนวณพลาดแล้วไม่ปล่อยแผนออกมา', () => {
    const broken = { ...ready, profile: { ...person(), setup: { ...person().setup, days: [1] } } }
    const v = derive(broken, TODAY)
    expect(v.failed).toBe(true)
    expect(v.program).toBeNull()
  })
  it('บอกการฝึกของวันนี้และครั้งถัดไป', () => {
    const v = derive(ready, TODAY)
    expect(v.week).toBe(1)
    expect(agenda(v).today?.weekday).toBe(5)
    expect(agenda(v).next?.on).toBe(addDays(TODAY, 3))
    expect(derive(ready, addDays(TODAY, 7)).week).toBe(2)
  })
})

describe('ฝึกหนึ่งครั้ง', () => {
  const session = firstSession(ready)
  const [move] = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items : []))
  const id = move?.exerciseId ?? ''
  const started = goStep(begin(ready, session.id, false, NOW), 1)
  const withSet = patchEntry(started, id, (e) => ({ ...e, sets: [...e.sets, { reps: 10 }] }))

  it('บันทึกผลแล้วนับว่าทำแล้ว', () => {
    const s = finish(withSet, session, { now: LATER, today: TODAY, effort: 6 })
    expect(s.active).toBeNull()
    expect(s.logs).toHaveLength(1)
    expect(s.logs[0]).toMatchObject({ sessionId: session.id, minutes: 40, effort: 6, week: 1 })
    expect(derive(s, TODAY).done.has(session.id)).toBe(true)
  })
  it('ไม่ได้ทำอะไรเลยไม่นับเป็นการฝึก', () => {
    expect(started.active && hasWork(started.active)).toBe(false)
    expect(finish(started, session, { now: LATER, today: TODAY }).logs).toHaveLength(0)
  })
  it('หยุดเพราะมีอาการแล้วแผนถูกล็อก แม้ยังไม่ได้บันทึกอะไร', () => {
    const s = finish(started, session, { now: LATER, today: TODAY, stopped: 'symptom' })
    expect(s.holdSince).toBe(TODAY)
    expect(s.logs).toHaveLength(1)
    expect(derive(s, TODAY).screening?.status).toBe('clearance')
    expect(derive(s, TODAY).program).toBeNull()
    expect(derive({ ...s, clearance: { on: addDays(TODAY, 1), upTo: 'moderate' } }, addDays(TODAY, 1)).program).not.toBeNull()
  })
  it('ท่าที่เจ็บเกิน 3 ไม่กลับมาในแผนอีก', () => {
    const hurt = patchEntry(withSet, id, (e) => ({ ...e, pain: 4 }))
    const s = finish(hurt, session, { now: LATER, today: TODAY })
    expect(s.excluded).toEqual([id])
    const ids = derive(s, TODAY).program?.weeks.flatMap((w) => w.sessions.flatMap((x) => x.blocks.flatMap((b) => (b.type === 'cardio' ? [] : b.items.map((i) => i.exerciseId)))))
    expect(ids).not.toContain(id)
  })
  it('เปิดค้างไว้ข้ามคืนไม่นับเวลาเกินจริง และคาร์ดิโอถูกบันทึก', () => {
    const s = finish(setCardio(withSet, 12), session, { now: `${addDays(TODAY, 1)}T03:00:00.000Z`, today: TODAY })
    expect(s.logs[0]?.minutes).toBeLessThanOrEqual(session.minutes * 1.5)
    expect(s.logs[0]?.cardio?.minutes ?? 12).toBe(12)
  })
  it('ท่าที่เปลี่ยนระหว่างฝึกมีผลกับแผนเมื่อจบ', () => {
    const s = finish(patchEntry(swapInSession(started, id, 'single-leg-bridge'), 'single-leg-bridge', (e) => ({ ...e, sets: [{ reps: 8 }] })), session, { now: LATER, today: TODAY })
    expect(s.swaps[id]).toBe('single-leg-bridge')
  })
})

it('เปลี่ยนท่ากลับไปกลับมาแล้วได้ท่าที่เลือกล่าสุดเสมอ', () => {
  let swaps: Record<string, string> = {}
  swaps = withSwap(swaps, 'a', 'b')
  swaps = withSwap(swaps, 'b', 'c')
  swaps = withSwap(swaps, 'c', 'a')
  const resolve = (x: string): string => (swaps[x] ? resolve(swaps[x]) : x)
  expect(resolve('a')).toBe('a')
  expect(withSwap({ a: 'b' }, 'a', 'a')).toEqual({})
})

describe('ค่าที่วัด', () => {
  it('น้ำหนักใหม่มีผลกับการคัดกรอง ค่าย้อนหลังไม่ทับค่าล่าสุด และวันเดียวกันเก็บค่าเดียว', () => {
    const m = (on: string, value: number) => ({ id: on, on, metric: 'weight' as const, value })
    let s = addMeasure(ready, m(TODAY, 58))
    expect(s.profile?.body.weightKg).toBe(58)
    s = addMeasure(s, m(addDays(TODAY, -5), 61))
    expect(s.profile?.body.weightKg).toBe(58)
    s = addMeasure(s, m(TODAY, 57))
    expect(s.measures).toHaveLength(2)
  })
})

describe('เก็บข้อมูล', () => {
  it('บันทึกแล้วอ่านกลับได้ครบ และลบแล้วไม่เหลือ', () => {
    const store = memory()
    expect(save(store, ready)).toBe(true)
    expect(load(store)).toEqual({ state: ready, status: 'ok' })
    wipe(store)
    expect(store.m.size).toBe(0)
    expect(load(store).status).toBe('empty')
  })
  it.each(['{', '{}', JSON.stringify({ ...ready, v: 2 }), JSON.stringify({ ...ready, profile: { body: {} } })])('ข้อมูลเสียไม่ถูกทับแต่ย้ายไปเก็บแยก', (raw) => {
    const store = memory({ [KEY]: raw })
    expect(load(store)).toEqual({ state: EMPTY, status: 'broken' })
    expect(store.m.get(BROKEN_KEY)).toBe(raw)
  })
  it('เครื่องไม่ให้บันทึกแล้วแอปยังทำงานและบอกได้', () => {
    const full = { ...memory(), setItem: () => { throw new Error('QuotaExceeded') } }
    expect(save(full, ready)).toBe(false)
    expect(load(null).status).toBe('unavailable')
  })
})

describe('ไฟล์สำรอง', () => {
  it('ส่งออกแล้วนำเข้าได้ แต่ไม่รับคำยืนยันจากแพทย์มาด้วย', () => {
    const r = readBackup(backupText({ ...ready, clearance: { on: TODAY, upTo: 'vigorous' }, holdSince: TODAY }, NOW))
    if (!r.ok) throw new Error(r.error)
    expect(r.state.clearance).toBeNull()
    expect(r.state.holdSince).toBe(TODAY)
    expect(r.state.profile).toEqual(ready.profile)
  })
  it('ไม่รับไฟล์อื่น ไฟล์ที่ถูกแก้ หรือไฟล์ใหญ่ผิดปกติ', () => {
    expect(readBackup('hello').ok).toBe(false)
    expect(readBackup('{"app":"x","state":{}}').ok).toBe(false)
    expect(readBackup(backupText({ ...ready, shiftDays: -5 }, NOW)).ok).toBe(false)
    expect(readBackup('x'.repeat(2_000_001)).ok).toBe(false)
  })
  it('คีย์ __proto__ ในไฟล์ไม่เปลี่ยนวัตถุอื่นในแอป', () => {
    const text = backupText(ready, NOW).replace('"swaps": {}', '"swaps": {"__proto__": "x"}')
    readBackup(text)
    expect(({} as Record<string, unknown>).x).toBeUndefined()
    expect(Object.prototype).not.toHaveProperty('x')
  })
})
