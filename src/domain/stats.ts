import { addDays, daysBetween, weekday } from './dates'
import { EXERCISE_BY_ID } from './exercises'
import type { Entry, SessionLog } from './schema'
import type { Muscle } from './types'

export interface WeekStat {
  /** วันจันทร์ของสัปดาห์นั้น */
  start: string
  sessions: number
  minutes: number
  /** นาทีคาร์ดิโอเทียบระดับปานกลาง นาทีหนักนับสองเท่า */
  aerobic: number
  /** นาทีคาร์ดิโอระดับเบา ไม่นับรวมในเป้า 150 นาที */
  easy: number
}

const monday = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7))

/** สรุปรายสัปดาห์จากสัปดาห์แรกที่มีบันทึกถึงสัปดาห์นี้ ไม่เกินจำนวนที่กำหนด */
export function weeklyStats(logs: readonly SessionLog[], dayOf: (l: SessionLog) => string, today: string, most = 12): WeekStat[] {
  if (!logs.length) return []
  const thisWeek = monday(today)
  const first = monday(logs.map(dayOf).reduce((a, b) => (a < b ? a : b)))
  const count = Math.min(most, Math.max(1, Math.floor(daysBetween(first, thisWeek) / 7) + 1))
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, (i - count + 1) * 7)
    const mine = logs.filter((l) => monday(dayOf(l)) === start)
    const sum = (f: (l: SessionLog) => number) => Math.round(mine.reduce((t, l) => t + f(l), 0))
    return {
      start,
      sessions: mine.length,
      minutes: sum((l) => l.minutes),
      aerobic: sum((l) => (l.cardio && l.cardio.intensity !== 'light' ? l.cardio.minutes + l.cardio.vigorousMinutes : 0)),
      easy: sum((l) => (l.cardio?.intensity === 'light' ? l.cardio.minutes : 0)),
    }
  })
}

export interface Best {
  on: string
  value: number
  unit: 'กก.' | 'ครั้ง' | 'วินาที'
}

/** ค่าที่ดีที่สุดของแต่ละวัน ใช้หน่วยเดียวกันทั้งเส้นเพื่อให้เทียบกันได้ */
export function exerciseTrend(id: string, logs: readonly SessionLog[], dayOf: (l: SessionLog) => string): Best[] {
  const days = logs
    .toSorted((a, b) => a.startedAt.localeCompare(b.startedAt))
    .flatMap((l) => l.entries.filter((e) => e.exerciseId === id && e.sets.length > 0).map((e) => ({ on: dayOf(l), sets: e.sets })))
  const has = (k: keyof Entry['sets'][number]) => days.some((d) => d.sets.some((s) => (s[k] ?? 0) > 0))
  const key = has('kg') ? 'kg' : has('sec') ? 'sec' : 'reps'
  const unit = key === 'kg' ? 'กก.' : key === 'sec' ? 'วินาที' : 'ครั้ง'
  return days.map((d) => ({ on: d.on, value: Math.max(...d.sets.map((s) => s[key] ?? 0)), unit }) satisfies Best).filter((d) => d.value > 0)
}

type SetLog = Entry['sets'][number]

/** น้ำหนักมาก่อน น้ำหนักเท่ากันจึงดูจำนวนครั้งหรือเวลา */
function better(a: SetLog, b: SetLog): boolean {
  if ((a.kg ?? 0) !== (b.kg ?? 0)) return (a.kg ?? 0) > (b.kg ?? 0)
  return (a.reps ?? a.sec ?? 0) > (b.reps ?? b.sec ?? 0)
}
const real = (s: SetLog) => (s.reps ?? s.sec ?? 0) > 0
const topOf = (sets: readonly SetLog[]) => sets.filter(real).reduce<SetLog | null>((m, s) => (m === null || better(s, m) ? s : m), null)

export interface Record {
  exerciseId: string
  set: SetLog
  on: string
}

/** เซ็ตที่ดีที่สุดเท่าที่เคยบันทึกของแต่ละท่า วันที่ทำได้ครั้งแรก ใหม่สุดก่อน */
export function records(logs: readonly SessionLog[], dayOf: (l: SessionLog) => string): Record[] {
  const out = new Map<string, Record>()
  for (const l of logs.toSorted((a, b) => a.startedAt.localeCompare(b.startedAt)))
    for (const e of l.entries) {
      const top = topOf(e.sets)
      const old = out.get(e.exerciseId)
      if (top && (!old || better(top, old.set))) out.set(e.exerciseId, { exerciseId: e.exerciseId, set: top, on: dayOf(l) })
    }
  return [...out.values()].sort((a, b) => b.on.localeCompare(a.on))
}

/** สถิติใหม่ของการฝึกครั้งนี้ ท่าที่เพิ่งทำครั้งแรกไม่นับ เพราะยังไม่มีอะไรให้เทียบ */
export function newRecords(entries: readonly Entry[], logs: readonly SessionLog[]): { exerciseId: string; set: SetLog; before: SetLog }[] {
  return entries.flatMap((e) => {
    const now = topOf(e.sets)
    const before = topOf(logs.flatMap((l) => l.entries.filter((x) => x.exerciseId === e.exerciseId).flatMap((x) => x.sets)))
    return now && before && better(now, before) ? [{ exerciseId: e.exerciseId, set: now, before }] : []
  })
}

/** จำนวนเซ็ตที่ทำจริงของกล้ามเนื้อแต่ละมัด นับแบบเดียวกับจำนวนเซ็ตในแผน */
export function trainedSets(logs: readonly SessionLog[]): Map<Muscle, number> {
  const out = new Map<Muscle, number>()
  for (const { exerciseId, sets } of logs.flatMap((l) => l.entries)) {
    const e = EXERCISE_BY_ID.get(exerciseId)
    if (!e || e.pattern === 'balance') continue
    const n = sets.filter(real).length
    for (const m of e.muscles) out.set(m, (out.get(m) ?? 0) + n)
    for (const m of e.also ?? []) out.set(m, (out.get(m) ?? 0) + n / 2)
  }
  return out
}

/** ฝึกอย่างน้อยเท่านี้ครั้งจึงนับว่าสัปดาห์นั้นได้ฝึก เป็นค่าที่แอปเลือก นับการฝึกทุกแบบรวมถึงคาร์ดิโอ */
export const STEADY = 2

/** จำนวนสัปดาห์ที่ฝึกต่อเนื่อง สัปดาห์นี้ที่ยังไม่จบจะไม่ทำให้ขาดช่วง */
export function steadyWeeks(weeks: readonly WeekStat[]): number {
  const list = weeks.toReversed()
  const from = (list[0]?.sessions ?? 0) >= STEADY ? 0 : 1
  const gap = list.slice(from).findIndex((w) => w.sessions < STEADY)
  return gap === -1 ? Math.max(0, list.length - from) : gap
}
