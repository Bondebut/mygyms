import { daysBetween, logDay } from './dates'
import { EXERCISE_BY_ID } from './exercises'
import type { Item } from './plan'
import type { Entry, SessionLog } from './schema'
import type { Permit } from './screening'
import { bandOnly, usable, type Fit } from './select'
import type { Exercise } from './types'

/**
 * ปรับความหนักจากผลที่บันทึก
 * เพิ่มเมื่อทำครบช่วงบนสองครั้งฝึกติดกันโดยไม่เจ็บและไม่หนักเกินไป เพิ่มครั้งละไม่เกิน 10% (ACSM 2009)
 * จำนวนวันที่หยุดและน้ำหนักที่ลดหลังหยุดเป็นค่าที่แอปเลือกเผื่อไว้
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
  /** again คือทำเหมือนครั้งก่อนได้เลย ไม่ใช่วันที่ต้องเบาลง */
  | { kind: 'keep'; kg?: number; text: string; again?: true }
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
  if (hi === undefined || e.sets.length < (e.planned ?? 2)) return false
  return e.sets.every((s) => (s.reps ?? s.sec ?? 0) >= hi)
}
function missedLow(e: Entry): boolean {
  const lo = e.target?.[0]
  return lo !== undefined && e.sets.some((s) => (s.reps ?? s.sec ?? 0) < lo)
}

interface Past {
  e: Entry
  on: string
  stopped: SessionLog['stopped']
}

/** บันทึกล่าสุดของท่านี้ก่อน ไม่นับครั้งที่ฝึกแบบเบา */
export function historyOf(exerciseId: string, logs: readonly SessionLog[]): Past[] {
  return logs
    .filter((l) => !l.light)
    .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))
    .flatMap((l) => l.entries.filter((e) => e.exerciseId === exerciseId && e.sets.length > 0).map((e) => ({ e, on: logDay(l), stopped: l.stopped })))
}

/** เว้นท่านี้เกินเท่านี้วัน ให้เริ่มเบาลงก่อน */
export const REST_DAYS = 14
/** เว้นนานกว่านี้ น้ำหนักเดิมใช้อ้างอิงไม่ได้แล้ว */
export const FORGET_DAYS = 56

const reduce = (kg: number, by: number) => (kg <= 0.5 ? kg : Math.max(0.5, Math.floor(kg * (1 - by) * 2) / 2))

export interface AdviceInput {
  item: Pick<Item, 'exerciseId' | 'reps' | 'seconds'>
  logs: readonly SessionLog[]
  fit: Fit
  today: string
  /** วันนี้ฝึกแบบเบา */
  light: boolean
}

export function advise({ item, logs, fit, today, light }: AdviceInput): Advice {
  const e = EXERCISE_BY_ID.get(item.exerciseId)
  const [now, before] = historyOf(item.exerciseId, logs)
  const away = now ? daysBetween(now.on, today) : 0
  if (!e || !now || away > FORGET_DAYS) {
    const when = now ? 'ไม่ได้ทำท่านี้มานาน' : 'ครั้งแรก'
    const pick = e && bandOnly(e, fit) ? 'เลือกยางเส้นหรือระยะยืน' : 'เลือกน้ำหนัก'
    return { kind: 'start', text: e?.loadable ? `${when} เริ่มเบาไว้ก่อน ${pick}ที่ทำครบแล้วยังทำต่อได้อีกอย่างน้อย 3 ครั้ง` : `${when} เน้นท่าให้ถูก ไม่ต้องรีบ` }
  }
  const last = now.e
  const band = bandOnly(e, fit)
  const kg = band ? undefined : topLoad(last)
  const at = kg !== undefined ? { kg } : {}

  if ((last.pain ?? 0) > PAIN_OK) return { kind: 'swap', text: `ครั้งก่อนเจ็บระดับ ${last.pain} ลองเปลี่ยนท่า ถ้าเจ็บเกิน 24 ชั่วโมงหรือเจ็บมากขึ้นควรพบแพทย์หรือนักกายภาพ` }

  const target = item.reps ?? (item.seconds !== undefined ? ([item.seconds, item.seconds] as const) : null)
  const was = last.target
  // จำนวนครั้งที่ตั้งไว้วันนี้มากกว่าที่เคยทำได้ด้วยน้ำหนักเดิม น้ำหนักเดิมจึงหนักเกินไป
  const far = target !== null && was !== undefined && target[0] >= was[1] && target[1] > was[1]
  const wider = target !== null && was !== undefined && target[1] > was[1]

  const cut = far ? 0.175 : light || away > REST_DAYS ? 0.1 : 0
  if (cut > 0) {
    const why = light ? 'วันนี้ฝึกแบบเบา' : away > REST_DAYS ? `ไม่ได้ทำท่านี้มา ${away} วัน` : `วันนี้ทำเซ็ตละ ${item.reps ? `${item.reps[0]} ถึง ${item.reps[1]} ครั้ง` : `${item.seconds} วินาที`} ซึ่งมากกว่าครั้งก่อน`
    if (kg) {
      const less = reduce(kg, cut)
      return { kind: 'down', kg: less, text: `${why} ใช้ ${less} กก. จากเดิม ${kg} กก.` }
    }
    return { kind: 'keep', text: `${why} ทำเท่าที่ยังคุมท่าได้ ไม่ต้องทำให้ถึงจำนวนสูงสุด` }
  }

  const twice = (f: (x: Past) => boolean) => f(now) && before !== undefined && f(before)
  if (twice((x) => x.e.feel === 'hard' || missedLow(x.e))) {
    if (kg) {
      const less = reduce(kg, 0.1)
      return { kind: 'down', kg: less, text: `การฝึกสองวันล่าสุดหนักเกินไป ลดเหลือ ${less} กก. แล้วทำให้ครบจำนวนครั้ง` }
    }
    const to = EASIER[e.id]
    const easier = to ? EXERCISE_BY_ID.get(to) : undefined
    if (easier && usable(easier, fit, 3)) return { kind: 'down', to: easier.id, text: `การฝึกสองวันล่าสุดยากเกินไป ลองถอยมาทำท่า${easier.name}` }
    return { kind: 'down', text: 'การฝึกสองวันล่าสุดหนักเกินไป ลดลงหนึ่งเซ็ตและพักนานขึ้น' }
  }

  const controlled = (x: Past) => hitTop(x.e) && x.e.feel !== 'hard' && (x.e.pain ?? 0) <= PAIN_OK && x.stopped !== 'pain'
  // น้ำหนักต้องเท่าเดิมทั้งสองครั้งจึงนับว่าคุมได้แล้ว
  if (!wider && twice(controlled) && (kg === undefined || (before !== undefined && topLoad(before.e) === kg))) {
    if (kg) {
      const more = nextLoad(kg, e)
      if (more > kg) return { kind: 'up', kg: more, text: `การฝึกสองวันล่าสุดทำได้ครบ เพิ่มเป็น ${more} กก.` }
      return { kind: 'up', kg, text: `ขั้นน้ำหนักถัดไปเพิ่มเกิน 10% ใช้ ${kg} กก. เท่าเดิมแล้วเพิ่มเซ็ตละ 1 ถึง 2 ครั้ง` }
    }
    const to = HARDER[e.id]
    const harder = to ? EXERCISE_BY_ID.get(to) : undefined
    if (harder && usable(harder, fit, 3)) return { kind: 'up', to: harder.id, text: `การฝึกสองวันล่าสุดทำได้ครบ พร้อมเลื่อนเป็นท่า${harder.name}` }
    return { kind: 'up', text: band ? 'การฝึกสองวันล่าสุดทำได้ครบ ใช้ยางที่หนืดขึ้นหรือยืนห่างขึ้นเล็กน้อย' : 'การฝึกสองวันล่าสุดทำได้ครบ เพิ่มเซ็ตละ 1 ถึง 2 ครั้ง หรือทำช้าลง' }
  }
  return {
    kind: 'keep',
    again: true,
    ...at,
    text: kg ? `ครั้งก่อนใช้ ${kg} กก. วันนี้ใช้เท่าเดิม แล้วพยายามทำให้ได้จำนวนครั้งสูงสุดที่กำหนด` : 'ทำต่อเหมือนครั้งก่อน แล้วพยายามทำให้ได้จำนวนครั้งหรือเวลาสูงสุดที่กำหนด',
  }
}

export interface Comeback {
  /** สัปดาห์ที่ควรกลับไปเริ่ม */
  week: number
  /** null คือยังไม่ได้เริ่มฝึกตามแผนนี้เลย */
  days: number | null
  text: string
}

/**
 * หยุดไปเกิน 10 วัน ให้ถอยแผนแทนการข้ามไปทำสัปดาห์ที่หนักขึ้น ตัวเลขวันเป็นค่าที่แอปเลือกเผื่อไว้
 * นับเฉพาะการฝึกตามเป้าหมายปัจจุบัน เลขสัปดาห์ของแผนเก่าใช้กับแผนนี้ไม่ได้
 * @param since วันที่ตั้งเป้าหมาย ก่อนเลื่อนแผน
 * @param start วันเริ่มหลังเลื่อนแผนแล้ว
 */
export function comeback(logs: readonly SessionLog[], today: string, week: number, since: string, start: string): Comeback | null {
  const last = logs.filter((l) => logDay(l) >= since).toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
  if (!last) {
    if (week <= 1 || daysBetween(start, today) <= 10) return null
    return { days: null, week: 1, text: `ยังไม่ได้เริ่มฝึกตามแผนนี้ เริ่มที่สัปดาห์ 1 จะปลอดภัยกว่าข้ามไปสัปดาห์ ${week}` }
  }
  const days = daysBetween(logDay(last), today)
  if (days <= 10) return null
  const back = days > 28 ? Math.max(1, last.week - 3) : days > 17 ? Math.max(1, last.week - 1) : last.week
  if (week <= back) return null
  return { days, week: back, text: `ไม่ได้ฝึกมา ${days} วัน กลับมาเริ่มที่สัปดาห์ ${back} จะปลอดภัยกว่าต่อที่สัปดาห์ ${week}` }
}

/** ต้องฝึกจริงกี่สัปดาห์ในช่วง 8 สัปดาห์ล่าสุด จึงเริ่มช่วงหนักได้ */
const EARN_WEEKS = 6

/** ช่วงหนักเปิดตามจำนวนสัปดาห์ที่ฝึกจริง ปฏิทินที่ผ่านไปเฉยๆ ไม่นับ */
export function earnVigorous(permit: Permit, logs: readonly SessionLog[], today: string, week: number): Permit {
  const from = permit.vigorousFromWeek
  if (from === null || permit.regular) return permit
  const trained = new Set(logs.map((l) => Math.floor(daysBetween(logDay(l), today) / 7)).filter((w) => w >= 0 && w < 8)).size
  return trained >= EARN_WEEKS ? permit : { ...permit, vigorousFromWeek: Math.max(from, week + EARN_WEEKS - trained) }
}
