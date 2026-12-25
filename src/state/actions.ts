import { vigorousDone, type Session } from '../domain/plan'
import { PAIN_OK } from '../domain/progression'
import type { ActiveSession, AppState, Entry, Measure, Profile, SessionLog } from '../domain/schema'

/** การเปลี่ยนสถานะระหว่างฝึก เป็นฟังก์ชันล้วนเพื่อให้ทดสอบได้โดยไม่ต้องมีหน้าจอ */

export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.round(Math.random() * 1e9)}`

export const begin = (s: AppState, sessionId: string, light: boolean, now: string): AppState => ({
  ...s,
  active: { sessionId, startedAt: now, light, step: 0, entries: [], swaps: {} },
})

const withActive = (s: AppState, fn: (a: ActiveSession) => ActiveSession): AppState => (s.active ? { ...s, active: fn(s.active) } : s)

export const goStep = (s: AppState, step: number) => withActive(s, (a) => ({ ...a, step }))

/** ล็อกแผนเพราะมีอาการเตือน คำอนุญาตที่ลงวันที่วันนี้มาก่อนอาการ จึงใช้ต่อไม่ได้ */
export const hold = (s: AppState, today: string): AppState => ({
  ...s,
  active: null,
  holdSince: today,
  clearance: s.clearance && s.clearance.on >= today ? null : s.clearance,
})

export const patchEntry = (s: AppState, exerciseId: string, fn: (e: Entry) => Entry, now = new Date().toISOString()) =>
  withActive(s, (a) => {
    const found = a.entries.find((e) => e.exerciseId === exerciseId)
    const next = fn(found ?? { exerciseId, sets: [] })
    return { ...a, touchedAt: now, entries: found ? a.entries.map((e) => (e === found ? next : e)) : [...a.entries, next] }
  })

/** ท่าปลายทางต้องไม่ชี้ต่อไปท่าอื่น ไม่อย่างนั้นการเปลี่ยนกลับท่าเดิมจะวนเป็นวงแล้วไม่มีผล */
export function withSwap(swaps: Record<string, string>, from: string, to: string): Record<string, string> {
  const { [to]: _drop, ...rest } = swaps
  return from === to ? rest : { ...rest, [from]: to }
}

export const swapInSession = (s: AppState, from: string, to: string) => withActive(s, (a) => ({ ...a, swaps: { ...a.swaps, [from]: to } }))

export const setCardio = (s: AppState, minutes: number, now = new Date().toISOString()) =>
  withActive(s, ({ timer: _drop, ...a }) => ({ ...a, cardioDone: minutes, touchedAt: now }))

export const setTimer = (s: AppState, timer: ActiveSession['timer']) => withActive(s, (a) => ({ ...a, ...(timer ? { timer } : {}) }))

/** หยุดเพราะเจ็บระหว่างทำท่านี้ แผนต้องไม่ใส่ท่านี้กลับมาเอง */
export const markPain = (s: AppState, exerciseId: string) => patchEntry(s, exerciseId, (e) => ({ ...e, pain: Math.max(e.pain ?? 0, PAIN_OK + 1) }))

export const hasWork = (a: ActiveSession) => a.entries.some((e) => e.sets.length > 0) || (a.cardioDone ?? 0) > 0

export interface Ending {
  now: string
  today: string
  stopped?: SessionLog['stopped']
  effort?: number
  /** กลับมาปิดทีหลัง ให้นับเวลาถึงครั้งสุดท้ายที่บันทึกผล */
  late?: boolean
}

/**
 * ปิดการฝึกและบันทึกผล ท่าที่เจ็บเกินเกณฑ์จะถูกตัดออกจากแผน
 * ถ้าหยุดเพราะอาการเตือน แผนจะถูกล็อกจนกว่าจะพบแพทย์
 */
export function finish(s: AppState, session: Session, end: Ending): AppState {
  const a = s.active
  if (!a) return s
  const cardio = session.blocks.find((b) => b.type === 'cardio')?.cardio
  const until = end.late ? (a.touchedAt ?? a.startedAt) : end.now
  const elapsed = Math.max(0, (Date.parse(until) - Date.parse(a.startedAt)) / 60_000)
  // เปิดค้างไว้นานจะไม่นับเวลาเกินแผนไปมาก
  const minutes = Math.round(Math.min(elapsed, session.minutes * 1.5))
  const done = a.cardioDone ?? 0
  const log: SessionLog = {
    id: newId(),
    sessionId: a.sessionId,
    week: session.week,
    title: session.title,
    startedAt: a.startedAt,
    minutes,
    light: a.light,
    entries: a.entries.filter((e) => e.sets.length > 0 || e.pain !== undefined),
    ...(cardio && done > 0 ? { cardio: { modality: cardio.modality, intensity: cardio.intensity, minutes: done, vigorousMinutes: vigorousDone(cardio, done) } } : {}),
    ...(end.effort !== undefined ? { effort: end.effort } : {}),
    ...(end.stopped ? { stopped: end.stopped } : {}),
  }
  const hurt = a.entries.filter((e) => (e.pain ?? 0) > PAIN_OK).map((e) => e.exerciseId)
  const swaps = Object.entries(a.swaps).reduce((acc, [from, to]) => withSwap(acc, from, to), s.swaps)
  const next: AppState = {
    ...s,
    active: null,
    swaps,
    excluded: [...new Set([...s.excluded, ...hurt])],
    logs: hasWork(a) || end.stopped === 'symptom' ? [...s.logs, log] : s.logs,
  }
  return end.stopped === 'symptom' ? hold(next, end.today) : next
}

const HEALTH_METRICS = { weight: 'weightKg', waist: 'waistCm' } as const

/** น้ำหนักและรอบเอวล่าสุดที่บันทึกไว้ มีผลกับการคัดกรอง */
function withLatest(s: AppState, metric: 'weight' | 'waist'): AppState {
  const last = s.measures.filter((x) => x.metric === metric).toSorted((a, b) => b.on.localeCompare(a.on))[0]
  if (!s.profile || !last) return s
  return { ...s, profile: { ...s.profile, body: { ...s.profile.body, [HEALTH_METRICS[metric]]: last.value } } }
}

/** บันทึกค่าที่วัด น้ำหนักและรอบเอวใหม่มีผลกับการคัดกรองด้วย */
export function addMeasure(s: AppState, m: Measure): AppState {
  const next = { ...s, measures: [...s.measures.filter((x) => !(x.metric === m.metric && x.on === m.on)), m] }
  return m.metric === 'weight' || m.metric === 'waist' ? withLatest(next, m.metric) : next
}

export function removeMeasure(s: AppState, id: string): AppState {
  const gone = s.measures.find((x) => x.id === id)
  if (!gone) return s
  const next = { ...s, measures: s.measures.filter((x) => x !== gone) }
  return gone.metric === 'weight' || gone.metric === 'waist' ? withLatest(next, gone.metric) : next
}

/** ลบบันทึกการฝึก ท่าที่ตัดออกเพราะเจ็บและการพักแผนเพราะมีอาการยังอยู่ */
export const removeLog = (s: AppState, id: string): AppState => ({ ...s, logs: s.logs.filter((l) => l.id !== id) })

/** น้ำหนักหรือรอบเอวที่แก้ในแบบประเมินต้องอยู่ในกราฟด้วย ไม่อย่างนั้นค่าเก่าจะกลับมาทับ */
export function syncMeasures(s: AppState, before: Profile, on: string): AppState {
  const after = s.profile
  if (!after || after.health.conditions.includes('eatingDisorder')) return s
  let next = s
  for (const metric of ['weight', 'waist'] as const) {
    const key = HEALTH_METRICS[metric]
    const value = after.body[key]
    if (value !== undefined && value !== before.body[key]) next = addMeasure(next, { id: newId(), on, metric, value })
  }
  return next
}
