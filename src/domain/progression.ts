import { daysBetween } from './dates'
import { EXERCISE_BY_ID } from './exercises'
import type { Item } from './plan'
import type { Entry, SessionLog } from './schema'
import { usable, type Fit } from './select'
import type { Exercise } from './types'

/**
 * ปรับความหนักจากผลที่บันทึก
 * เพิ่มเมื่อทำครบช่วงบนสองครั้งฝึกติดกันโดยไม่เจ็บและไม่หนักเกินไป เพิ่มครั้งละไม่เกิน 10% (ACSM 2009)
 */

/** เจ็บเกินระดับนี้ให้เปลี่ยนท่า ระดับที่สูงกว่านั้นให้หยุด */
export const PAIN_OK = 3
export const PAIN_STOP = 5

/** ท่าน้ำหนักตัวที่ยากขึ้นหนึ่งขั้น */
export const HARDER: Readonly<Record<string, string>> = {
  'sit-to-stand': 'bodyweight-squat',
  'bodyweight-squat': 'split-squat',
  'hip-hinge': 'glute-bridge',
  'glute-bridge': 'single-leg-bridge',
  'wall-pushup': 'incline-pushup',
  'incline-pushup': 'knee-pushup',
  'knee-pushup': 'pushup',
  'calf-raise': 'single-leg-calf-raise',
  'standing-knee-raise': 'dead-bug',
  'incline-plank': 'plank',
  'side-plank-knee': 'side-plank',
  'assisted-pullup': 'pullup',
}
export const EASIER: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(HARDER).map(([a, b]) => [b, a]))

export type Advice =
  | { kind: 'start'; text: string }
  | { kind: 'keep'; kg?: number; text: string }
  | { kind: 'up'; kg?: number; text: string; to?: string }
  | { kind: 'down'; kg?: number; text: string; to?: string }
  | { kind: 'swap'; text: string }

const LOWER = new Set(['squat', 'lunge', 'hinge', 'hip'])

/** น้ำหนักครั้งถัดไป ปัดลงตามขั้นของอุปกรณ์ ถ้าขั้นเล็กสุดเกิน 10% จะคืนค่าเดิม */
export function nextLoad(kg: number, e: Exercise): number {
  const want = LOWER.has(e.pattern) ? 0.075 : 0.04
  const step = e.traits?.includes('heavy') || e.gear.every((g) => g.includes('machine')) ? 2.5 : kg < 10 ? 0.5 : 1
  const target = kg * (1 + want)
  const rounded = Math.max(kg + step, Math.floor(target / step) * step)
  return rounded <= kg * 1.1 + 1e-9 ? Math.round(rounded * 10) / 10 : kg
}

const topLoad = (e: Entry) => e.sets.reduce<number | undefined>((m, s) => (s.kg === undefined ? m : Math.max(m ?? 0, s.kg)), undefined)

function hitTop(e: Entry): boolean {
  const hi = e.target?.[1]
  if (hi === undefined || e.sets.length === 0) return false
  return e.sets.every((s) => (s.reps ?? s.sec ?? 0) >= hi)
}
function missedLow(e: Entry): boolean {
  const lo = e.target?.[0]
  return lo !== undefined && e.sets.some((s) => (s.reps ?? s.sec ?? 0) < lo)
}

/** บันทึกล่าสุดของท่านี้ก่อน ไม่นับครั้งที่ฝึกแบบเบา */
export function historyOf(exerciseId: string, logs: readonly SessionLog[]): Entry[] {
  return logs
    .filter((l) => !l.light)
    .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((l) => l.entries.filter((e) => e.exerciseId === exerciseId && e.sets.length > 0))
}

export function advise(item: Pick<Item, 'exerciseId' | 'reps' | 'seconds'>, logs: readonly SessionLog[], fit: Fit): Advice {
  const e = EXERCISE_BY_ID.get(item.exerciseId)
  const [last, prev] = historyOf(item.exerciseId, logs)
  if (!e || !last) {
    return {
      kind: 'start',
      text: e?.loadable ? 'ครั้งแรกเริ่มเบาไว้ก่อน เลือกน้ำหนักที่ทำครบแล้วยังเหลือแรงอีกอย่างน้อย 3 ครั้ง' : 'ครั้งแรกเน้นท่าให้ถูก ไม่ต้องรีบ',
    }
  }
  const kg = topLoad(last)
  const at = kg !== undefined ? { kg } : {}

  if ((last.pain ?? 0) > PAIN_OK) return { kind: 'swap', text: `ครั้งก่อนเจ็บระดับ ${last.pain} ลองเปลี่ยนท่า ถ้าเจ็บเกิน 24 ชั่วโมงหรือเจ็บมากขึ้นควรพบผู้เชี่ยวชาญ` }

  const twice = (f: (x: Entry) => boolean) => f(last) && prev !== undefined && f(prev)
  const struggled = (x: Entry) => x.feel === 'hard' || missedLow(x)
  if (twice(struggled)) {
    if (kg) {
      const less = Math.floor(kg * 0.9 * 2) / 2
      return { kind: 'down', kg: less, text: `หนักเกินไปสองครั้งติด ลดเหลือ ${less} กก. แล้วทำท่าให้ครบ` }
    }
    const to = EASIER[e.id]
    const easier = to ? EXERCISE_BY_ID.get(to) : undefined
    if (easier && usable(easier, fit, 3)) return { kind: 'down', to: easier.id, text: `ยากเกินไปสองครั้งติด ลองถอยมาทำท่า${easier.name}` }
    return { kind: 'down', text: 'หนักเกินไปสองครั้งติด ลดลงหนึ่งเซ็ตและพักนานขึ้น' }
  }

  // น้ำหนักต้องเท่าเดิมทั้งสองครั้งจึงนับว่าคุมได้แล้ว
  const ready = twice((x) => hitTop(x) && x.feel !== 'hard' && (x.pain ?? 0) <= PAIN_OK) && (kg === undefined || (prev !== undefined && topLoad(prev) === kg))
  if (ready) {
    if (kg) {
      const more = nextLoad(kg, e)
      if (more > kg) return { kind: 'up', kg: more, text: `ทำครบสองครั้งติด เพิ่มเป็น ${more} กก.` }
      return { kind: 'up', kg, text: `ขั้นน้ำหนักถัดไปเพิ่มเกิน 10% ใช้ ${kg} กก. เท่าเดิมแล้วเพิ่มเซ็ตละ 1 ถึง 2 ครั้ง` }
    }
    const to = HARDER[e.id]
    const harder = to ? EXERCISE_BY_ID.get(to) : undefined
    if (harder && usable(harder, fit, 3)) return { kind: 'up', to: harder.id, text: `ทำครบสองครั้งติด พร้อมเลื่อนเป็นท่า${harder.name}` }
    return { kind: 'up', text: 'ทำครบสองครั้งติด เพิ่มเซ็ตละ 1 ถึง 2 ครั้ง หรือทำช้าลง' }
  }
  return { kind: 'keep', ...at, text: kg ? `ครั้งก่อนใช้ ${kg} กก. ใช้เท่าเดิม แล้วพยายามทำให้ครบช่วงบน` : 'ทำต่อเหมือนครั้งก่อน แล้วพยายามทำให้ครบช่วงบน' }
}

export interface Comeback {
  days: number
  /** สัปดาห์ที่ควรกลับไปเริ่ม */
  week: number
  text: string
}

/** หยุดไปเกิน 10 วัน ให้ถอยแผนแทนการข้ามไปทำสัปดาห์ที่หนักขึ้น ตัวเลขวันเป็นค่าที่แอปเลือกเผื่อไว้ */
export function comeback(logs: readonly SessionLog[], today: string, currentWeek: number, dayOf: (l: SessionLog) => string, planStart: string): Comeback | null {
  const mine = logs.filter((l) => dayOf(l) >= planStart || l.week > 0)
  const last = mine.toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  if (!last) return null
  const days = daysBetween(dayOf(last), today)
  if (days <= 10) return null
  const back = days > 28 ? Math.max(1, last.week - 3) : days > 17 ? Math.max(1, last.week - 1) : last.week
  if (currentWeek <= back) return null
  return { days, week: back, text: `ไม่ได้ฝึกมา ${days} วัน กลับมาเริ่มที่สัปดาห์ ${back} จะปลอดภัยกว่าต่อที่สัปดาห์ ${currentWeek}` }
}
