import { addDays, daysBetween, weekday } from './dates'
import type { Entry, SessionLog } from './schema'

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
