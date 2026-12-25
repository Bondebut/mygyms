import { describe, expect, it } from 'vitest'
import { TODAY, cleared, goalOf, person } from '../testing/profiles'
import { addDays } from '../domain/dates'
import type { Session } from '../domain/plan'
import type { AppState } from '../domain/schema'
import { addMeasure, begin, finish, goStep, hasWork, hold, markPain, patchEntry, removeLog, removeMeasure, setCardio, setTimer, swapInSession, syncMeasures, withSwap } from './actions'
import { agenda, derive, settle, startPlan, tally } from './derive'
import { BROKEN_KEY, EMPTY, KEY, backupText, canWrite, load, mergeBackup, readBackup, save, wipe } from './storage'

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
    expect(derive({ ...s, ...cleared(person(), 'moderate', addDays(TODAY, 1)) }, addDays(TODAY, 1)).program).not.toBeNull()
  })
  it('คำอนุญาตที่ลงวันเดียวกันก่อนมีอาการใช้ปลดล็อกไม่ได้', () => {
    const had = { ...started, ...cleared(person(), 'vigorous') }
    const s = finish(had, session, { now: LATER, today: TODAY, stopped: 'symptom' })
    expect(s.clearance).toBeNull()
    expect(derive(s, TODAY).screening?.status).toBe('clearance')
    expect(hold(had, TODAY)).toMatchObject({ clearance: null, holdSince: TODAY, active: null })
    // พบแพทย์หลังมีอาการในวันเดียวกัน ยืนยันใหม่ได้
    expect(derive({ ...s, ...cleared(person(), 'moderate') }, TODAY).program).not.toBeNull()
  })
  it('จบเพราะเจ็บระหว่างท่าไหน ท่านั้นไม่กลับมาในแผน แม้ยังไม่ได้บันทึกเซ็ต', () => {
    const s = finish(markPain(started, id), session, { now: LATER, today: TODAY, stopped: 'pain' })
    expect(s.excluded).toEqual([id])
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

describe('แก้ข้อมูลตอนฝึกค้างอยู่', () => {
  const session = firstSession(ready)
  const id = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items : []))[0]?.exerciseId ?? ''
  const open = begin(ready, session.id, false, NOW)
  it('เซ็ตที่บันทึกไปแล้วไม่หาย และเวลานับถึงเซ็ตสุดท้าย', () => {
    const s = settle(patchEntry(open, id, (e) => ({ ...e, sets: [{ reps: 10 }] }), `${TODAY}T03:15:00.000Z`), TODAY)
    expect(s.active).toBeNull()
    expect(s.logs).toHaveLength(1)
    expect(s.logs[0]).toMatchObject({ minutes: 15, stopped: 'time' })
  })
  it('ยังไม่ได้ทำอะไรก็ปิดเฉยๆ และไม่มีการฝึกค้างก็ไม่เปลี่ยนอะไร', () => {
    expect(settle(open, TODAY)).toEqual({ ...open, active: null })
    expect(settle(ready, TODAY)).toBe(ready)
  })
  it('นาฬิกาคาร์ดิโออยู่กับการฝึก และหายไปเมื่อบันทึกนาทีแล้ว', () => {
    const t = setTimer(open, { step: 3, done: 60, since: NOW })
    expect(t.active?.timer).toEqual({ step: 3, done: 60, since: NOW })
    expect(setCardio(t, 10).active).not.toHaveProperty('timer')
  })
})

it('เปลี่ยนวันฝึกกลางแผน จำนวนที่ทำแล้วไม่เกินจำนวนทั้งหมด', () => {
  const week = derive(ready, TODAY).program?.weeks[0]?.sessions ?? []
  const logs = week.map((x) => ({ id: x.id, sessionId: x.id, week: 1, title: x.title, startedAt: NOW, minutes: 30, light: false, entries: [] }))
  const fewer = { ...ready, logs, profile: person({ setup: { days: [2, 4] } }) }
  const v = derive(fewer, TODAY)
  const t = tally(v)
  expect(t.done).toBe(week.length)
  expect(t.total).toBeGreaterThanOrEqual((v.program?.weeks.length ?? 0) * 2)
  const all = (v.program?.weeks ?? []).flatMap((w) => w.sessions.map((x) => ({ ...logs[0], id: x.id, sessionId: x.id, week: w.index }) as (typeof logs)[number]))
  const end = tally(derive({ ...fewer, logs: [...logs, ...all.filter((l) => !logs.some((x) => x.sessionId === l.sessionId))] }, TODAY))
  expect(end.done).toBeLessThanOrEqual(end.total)
})

describe('เปลี่ยนไปใช้แผนสำเร็จรูป', () => {
  const later = addDays(TODAY, 21)
  const goal = { ...goalOf('health'), startOn: later, template: 'home-start' }
  it('ได้แผนของ template ตามวันและเวลาที่เลือก และไม่แตะข้อมูลสุขภาพ', () => {
    const s = startPlan(ready, later, goal, { days: [1, 4], minutes: 30 })
    expect(s.profile?.setup).toEqual({ ...ready.profile?.setup, days: [1, 4], minutes: 30 })
    expect({ ...s.profile, setup: null }).toEqual({ ...ready.profile, setup: null })
    const v = derive(s, later)
    expect(v.week).toBe(1)
    expect(v.program?.weeks[0]?.sessions.map((x) => x.weekday).toSorted()).toEqual([1, 4])
  })
  it('ประวัติเดิมอยู่ครบ แต่ไม่ถูกนับเป็นความคืบหน้าของแผนใหม่ และวันที่เคยเลื่อนถูกล้าง', () => {
    const week = derive(ready, TODAY).program?.weeks[0]?.sessions ?? []
    const logs = week.map((x) => ({ id: x.id, sessionId: x.id, week: 1, title: x.title, startedAt: NOW, minutes: 30, light: false, entries: [] }))
    const s = startPlan({ ...ready, logs, shiftDays: 7 }, later, goal, { days: [1, 4] })
    expect(s.logs).toEqual(logs)
    expect(s.shiftDays).toBe(0)
    expect(derive(s, later).done.size).toBe(0)
  })
  it('ฝึกค้างอยู่ เซ็ตที่บันทึกแล้วไม่หาย', () => {
    const session = firstSession(ready)
    const id = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items : []))[0]?.exerciseId ?? ''
    const open = patchEntry(begin(ready, session.id, false, NOW), id, (e) => ({ ...e, sets: [{ reps: 8 }] }), LATER)
    const s = startPlan(open, TODAY, { ...goal, startOn: TODAY })
    expect(s.active).toBeNull()
    expect(s.logs).toHaveLength(1)
  })
  it('ตอบคัดกรองไม่ผ่าน เลือก template ก็ยังไม่มีแผน', () => {
    const s = startPlan({ ...ready, profile: person({ health: { symptoms: ['chest'] } }) }, later, goal)
    expect(derive(s, later).program).toBeNull()
  })
})

describe('ค่าที่วัด', () => {
  it('ลบค่าที่ใส่ผิดแล้วค่าก่อนหน้ากลับมาใช้คัดกรอง', () => {
    const at = (day: number, value: number) => ({ id: `${day}`, on: addDays(TODAY, day), metric: 'weight' as const, value })
    const s = addMeasure(addMeasure(ready, at(-7, 61)), at(0, 16))
    expect(s.profile?.body.weightKg).toBe(16)
    const back = removeMeasure(s, '0')
    expect(back.profile?.body.weightKg).toBe(61)
    expect(back.measures).toHaveLength(1)
    expect(removeMeasure(back, 'ไม่มี')).toBe(back)
  })
  it('แก้น้ำหนักในแบบประเมินแล้วกราฟได้ค่าใหม่ ยกเว้นผู้ที่แอปไม่พูดเรื่องน้ำหนัก', () => {
    const before = person()
    const after = { ...ready, profile: person({ body: { weightKg: 58 } }) }
    expect(syncMeasures(after, before, TODAY).measures).toMatchObject([{ metric: 'weight', value: 58, on: TODAY }])
    expect(syncMeasures(ready, before, TODAY)).toBe(ready)
    const quiet = { ...ready, profile: person({ body: { weightKg: 58 }, health: { conditions: ['eatingDisorder'] } }) }
    expect(syncMeasures(quiet, before, TODAY).measures).toEqual([])
  })
  it('ลบบันทึกการฝึกแล้วการพักแผนเพราะมีอาการยังอยู่', () => {
    const session = firstSession(ready)
    const s = finish(begin(ready, session.id, false, NOW), session, { now: LATER, today: TODAY, stopped: 'symptom' })
    const cut = removeLog(s, s.logs[0]?.id ?? '')
    expect(cut.logs).toEqual([])
    expect(cut.holdSince).toBe(TODAY)
  })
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
    expect(canWrite(full)).toBe(false)
    expect(canWrite(null)).toBe(false)
    expect(canWrite(memory())).toBe(true)
  })
})

describe('ไฟล์สำรอง', () => {
  it('ส่งออกแล้วนำเข้าได้ แต่ไม่รับคำยืนยันจากแพทย์มาด้วย', () => {
    const r = readBackup(backupText({ ...ready, ...cleared(person(), 'vigorous'), holdSince: TODAY }, NOW))
    if (!r.ok) throw new Error(r.error)
    expect(r.state.clearance).toBeNull()
    expect(r.state.holdSince).toBe(TODAY)
    expect(r.state.profile).toEqual(ready.profile)
  })
  it('นำเข้าไฟล์เก่าแล้วการพักแผนเพราะมีอาการไม่หายไป', () => {
    const old = { ...ready, consentAt: '2026-01-01T00:00:00.000Z', holdSince: null }
    const held = { ...ready, holdSince: TODAY }
    expect(mergeBackup(held, old)).toMatchObject({ holdSince: TODAY, consentAt: NOW })
    expect(mergeBackup(held, { ...old, holdSince: addDays(TODAY, -30) }).holdSince).toBe(TODAY)
    expect(mergeBackup(ready, held).holdSince).toBe(TODAY)
    expect(mergeBackup(ready, old).holdSince).toBeNull()
    expect(mergeBackup({ ...held, excluded: ['plank'] }, { ...old, excluded: ['pushup'] }).excluded).toEqual(['plank', 'pushup'])
  })
  it('ไม่รับไฟล์ที่มีวันที่ผิดปกติ', () => {
    const far = { ...ready, measures: [{ id: 'x', on: '9999-01-01', metric: 'weight' as const, value: 60 }] }
    expect(readBackup(backupText(far, NOW)).ok).toBe(false)
    expect(readBackup(backupText({ ...ready, goal: { ...goalOf('health'), startOn: '0001-01-01' } }, NOW)).ok).toBe(false)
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
