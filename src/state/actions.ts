import { vigorousDone, type Session } from '../domain/plan'
import { PAIN_OK } from '../domain/progression'
import type { ActiveSession, AppState, Entry, Measure, SessionLog } from '../domain/schema'

/** การเปลี่ยนสถานะระหว่างฝึก เป็นฟังก์ชันล้วนเพื่อให้ทดสอบได้โดยไม่ต้องมีหน้าจอ */

export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.round(Math.random() * 1e9)}`

export const begin = (s: AppState, sessionId: string, light: boolean, now: string): AppState => ({
  ...s,
  active: { sessionId, startedAt: now, light, step: 0, entries: [], swaps: {} },
})

const withActive = (s: AppState, fn: (a: ActiveSession) => ActiveSession): AppState => (s.active ? { ...s, active: fn(s.active) } : s)

export const goStep = (s: AppState, step: number) => withActive(s, (a) => ({ ...a, step }))

export const patchEntry = (s: AppState, exerciseId: string, fn: (e: Entry) => Entry) =>
  withActive(s, (a) => {
    const found = a.entries.find((e) => e.exerciseId === exerciseId)
    const next = fn(found ?? { exerciseId, sets: [] })
    return { ...a, entries: found ? a.entries.map((e) => (e === found ? next : e)) : [...a.entries, next] }
  })

/** ท่าปลายทางต้องไม่ชี้ต่อไปท่าอื่น ไม่อย่างนั้นการเปลี่ยนกลับท่าเดิมจะวนเป็นวงแล้วไม่มีผล */
export function withSwap(swaps: Record<string, string>, from: string, to: string): Record<string, string> {
  const { [to]: _drop, ...rest } = swaps
  return from === to ? rest : { ...rest, [from]: to }
}

export const swapInSession = (s: AppState, from: string, to: string) => withActive(s, (a) => ({ ...a, swaps: { ...a.swaps, [from]: to } }))

export const setCardio = (s: AppState, minutes: number) => withActive(s, (a) => ({ ...a, cardioDone: minutes }))

export const hasWork = (a: ActiveSession) => a.entries.some((e) => e.sets.length > 0) || (a.cardioDone ?? 0) > 0

export interface Ending {
  now: string
  today: string
  stopped?: SessionLog['stopped']
  effort?: number
}

/**
 * ปิดการฝึกและบันทึกผล ท่าที่เจ็บเกินเกณฑ์จะถูกตัดออกจากแผน
 * ถ้าหยุดเพราะอาการเตือน แผนจะถูกล็อกจนกว่าจะพบแพทย์
 */
export function finish(s: AppState, session: Session, end: Ending): AppState {
  const a = s.active
  if (!a) return s
  const cardio = session.blocks.find((b) => b.type === 'cardio')?.cardio
  const elapsed = Math.max(0, (Date.parse(end.now) - Date.parse(a.startedAt)) / 60_000)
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
  return {
    ...s,
    active: null,
    swaps,
    excluded: [...new Set([...s.excluded, ...hurt])],
    logs: hasWork(a) || end.stopped === 'symptom' ? [...s.logs, log] : s.logs,
    holdSince: end.stopped === 'symptom' ? end.today : s.holdSince,
  }
}

/** บันทึกค่าที่วัด น้ำหนักและรอบเอวใหม่มีผลกับการคัดกรองด้วย */
export function addMeasure(s: AppState, m: Measure): AppState {
  const measures = [...s.measures.filter((x) => !(x.metric === m.metric && x.on === m.on)), m]
  const p = s.profile
  if (!p || (m.metric !== 'weight' && m.metric !== 'waist')) return { ...s, measures }
  const latest = measures.filter((x) => x.metric === m.metric).every((x) => x.on <= m.on)
  if (!latest) return { ...s, measures }
  return { ...s, measures, profile: { ...p, body: { ...p.body, ...(m.metric === 'weight' ? { weightKg: m.value } : { waistCm: m.value }) } } }
}
