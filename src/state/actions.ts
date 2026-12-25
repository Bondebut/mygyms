import { vigorousDone, type Session } from '../domain/plan'
import { PAIN_OK } from '../domain/progression'
import { isAdapted } from '../domain/adapt'
import type { ActiveSession, Adapt, AppState, Entry, Measure, Profile, SessionLog } from '../domain/schema'

/** การเปลี่ยนสถานะระหว่างฝึก เป็นฟังก์ชันล้วนเพื่อให้ทดสอบได้โดยไม่ต้องมีหน้าจอ */

export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.round(Math.random() * 1e9)}`

/** @param adapt การปรับเฉพาะครั้งนี้ ที่ผู้ใช้เลือกไว้ก่อนเริ่ม */
export const begin = (s: AppState, sessionId: string, light: boolean, now: string, adapt?: Adapt): AppState => ({
  ...s,
  active: { sessionId, startedAt: now, light, step: 0, entries: [], swaps: {}, ...(isAdapted(adapt) ? { adapt } : {}) },
})

/** ปรับการฝึกเฉพาะวัน เลือกกลับเป็นค่าว่างทั้งหมดคือใช้ตามแผน */
export function setTweak(s: AppState, sessionId: string, on: string, adapt: Adapt): AppState {
  const { tweak: _drop, ...rest } = s
  return isAdapted(adapt) ? { ...rest, tweak: { ...adapt, sessionId, on } } : rest
}

/** การปรับที่ใช้กับการฝึกนี้วันนี้ ของเมื่อวานหรือของครั้งอื่นไม่นับ */
export function tweakFor(s: Pick<AppState, 'tweak'>, sessionId: string, today: string): Adapt | undefined {
  if (!s.tweak || s.tweak.sessionId !== sessionId || s.tweak.on !== today) return undefined
  const { sessionId: _s, on: _o, ...adapt } = s.tweak
  return adapt
}

const withActive = (s: AppState, fn: (a: ActiveSession) => ActiveSession): AppState => (s.active ? { ...s, active: fn(s.active) } : s)

/** ออกจากหน้าคาร์ดิโอแล้วนาฬิกาต้องหยุด ไม่อย่างนั้นเวลาที่ไปทำท่าอื่นจะถูกนับด้วย */
const pauseTimer = (t: NonNullable<ActiveSession['timer']>, now: string) =>
  t.since === null ? t : { ...t, done: Math.min(86_400, t.done + Math.max(0, (Date.parse(now) - Date.parse(t.since)) / 1000)), since: null }

export const goStep = (s: AppState, step: number, now = new Date().toISOString()) =>
  withActive(s, (a) => ({ ...a, step, ...(a.timer && a.step !== step ? { timer: pauseTimer(a.timer, now) } : {}) }))

/** ผู้ใช้ตั้งใจจบหรือข้ามขั้นที่กำลังทำอยู่ */
export const closeStep = (s: AppState) => withActive(s, (a) => ({ ...a, closed: [...new Set([...(a.closed ?? []), a.step])] }))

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

/** @param once เปลี่ยนเฉพาะครั้งนี้ จบการฝึกแล้วแผนยังใช้ท่าเดิม */
export const swapInSession = (s: AppState, from: string, to: string, once = false) =>
  withActive(s, (a) => {
    const others = (a.once ?? []).filter((x) => x !== from)
    const { [from]: before, ...kept } = a.kept ?? {}
    // เลือกให้ทั้งแผนไว้แล้วมาเปลี่ยนเฉพาะวันนี้ แผนต้องยังใช้ท่าที่เลือกไว้
    const planned = a.once?.includes(from) ? before : a.swaps[from]
    return { ...a, swaps: { ...a.swaps, [from]: to }, once: once ? [...others, from] : others, kept: once && planned ? { ...kept, [from]: planned } : kept }
  })

/** เปลี่ยนท่าในแผนล่วงหน้า ท่าใหม่ยังต้องผ่านกฎความปลอดภัยตอนจัดแผน */
export const swapInPlan = (s: AppState, from: string, to: string): AppState => ({ ...s, swaps: withSwap(s.swaps, from, to) })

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
  const log = toLog(a, session, end)
  const hurt = a.entries.filter((e) => (e.pain ?? 0) > PAIN_OK).map((e) => e.exerciseId)
  const forPlan = { ...Object.fromEntries(Object.entries(a.swaps).filter(([from]) => !a.once?.includes(from))), ...a.kept }
  const swaps = Object.entries(forPlan).reduce((acc, [from, to]) => withSwap(acc, from, to), s.swaps)
  const { tweak: _drop, ...rest } = s
  const next: AppState = {
    ...rest,
    active: null,
    swaps,
    excluded: [...new Set([...s.excluded, ...hurt])],
    logs: hasWork(a) || end.stopped === 'symptom' ? [...s.logs, log] : s.logs,
  }
  return end.stopped === 'symptom' ? hold(next, end.today) : next
}

/** ผลของการฝึกที่กำลังทำอยู่ ในรูปเดียวกับที่บันทึก */
export function toLog(a: ActiveSession, session: Session, end: Ending): SessionLog {
  const cardio = session.blocks.find((b) => b.type === 'cardio')?.cardio
  const until = end.late ? (a.touchedAt ?? a.startedAt) : end.now
  const elapsed = Math.max(0, (Date.parse(until) - Date.parse(a.startedAt)) / 60_000)
  // เปิดค้างไว้นานจะไม่นับเวลาเกินแผนไปมาก
  const minutes = Math.round(Math.min(elapsed, session.minutes * 1.5))
  const done = a.cardioDone ?? 0
  return {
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

type SetLog = Entry['sets'][number]

/** แก้หรือลบเซ็ตหนึ่งเซ็ต null คือลบ */
export const changeSet = (e: Entry, index: number, set: SetLog | null): Entry => ({
  ...e,
  sets: set ? e.sets.map((x, i) => (i === index ? set : x)) : e.sets.filter((_, i) => i !== index),
})

/** คืนบันทึกให้เหมือนก่อนแก้ */
export const putLog = (s: AppState, log: SessionLog): AppState => ({ ...s, logs: s.logs.map((l) => (l.id === log.id ? log : l)) })

/** บันทึกที่ไม่มีเซ็ตและไม่มีคาร์ดิโอเหลืออยู่ไม่นับเป็นการฝึก */
export const lastSetOf = (l: SessionLog) => !l.cardio && l.entries.reduce((n, e) => n + e.sets.length, 0) <= 1

/** แก้เซ็ตที่ใส่ผิดในบันทึกเก่า ตัวเลขใหม่มีผลกับน้ำหนักที่แนะนำครั้งต่อไป */
export function editLogSet(s: AppState, logId: string, exerciseId: string, index: number, set: SetLog | null): AppState {
  return {
    ...s,
    logs: s.logs.map((l) => {
      if (l.id !== logId || (!set && lastSetOf(l))) return l
      return { ...l, entries: l.entries.map((e) => (e.exerciseId === exerciseId ? changeSet(e, index, set) : e)).filter((e) => e.sets.length > 0 || e.pain !== undefined) }
    }),
  }
}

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
