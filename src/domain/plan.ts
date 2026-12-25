import { strengthLevel, weeklyActiveMinutes } from './assessment'
import { addDays, weekday } from './dates'
import { getExercise } from './exercises'
import { goalOptions } from './goals'
import type { Goal, GoalType, Modality, Profile } from './schema'
import { within, type Intensity, type Permit, type Reason } from './screening'
import { alternatives, fitFor, hasGear, isSafe, needsEasy, pool, usable, type Fit } from './select'
import { TEMPLATE_BY_ID, type PlanTemplate, type Slot, type TemplateDay } from './templates'
import type { Exercise, Level, Limitation, Muscle, Pattern } from './types'

/**
 * จัดแผนจากกฎที่ตรวจสอบได้ ข้อมูลชุดเดิมให้แผนเดิมเสมอ ไม่มีการสุ่มและไม่ใช้ AI
 * แผนไม่ถูกเก็บลงเครื่อง แต่คำนวณใหม่ทุกครั้งที่เปิด กฎความปลอดภัยที่แก้ในรุ่นใหม่จึงมีผลทันที
 */
export const ENGINE_VERSION = '1.2.0'

export type Focus = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'cardio' | 'mobility'

export interface Item {
  exerciseId: string
  sets: number
  /** ช่วงจำนวนครั้งต่อเซ็ต ต่อข้างถ้าเป็นท่าทีละข้าง */
  reps?: [number, number]
  seconds?: number
  rest: number
  /** จำนวนเซ็ตเต็มตามแผน มีเมื่อปรับการฝึกเฉพาะวัน เพื่อไม่ให้นับว่าทำครบแล้วเพิ่มน้ำหนัก */
  full?: number
  /** ควรเหลือแรงทำได้อีกกี่ครั้งเมื่อจบเซ็ต */
  reserve?: number
}

export interface CardioPlan {
  kind: 'steady' | 'long' | 'interval' | 'walkjog'
  modality: Modality
  minutes: number
  intensity: Intensity
  /** ช่วงหนักสลับเบา หน่วยนาที */
  rounds?: { count: number; hard: number; easy: number }
  vigorousMinutes: number
}

export type Block =
  | { type: 'warmup' | 'strength' | 'balance' | 'cooldown'; items: Item[] }
  | { type: 'cardio'; cardio: CardioPlan }

export interface Session {
  id: string
  week: number
  weekday: number
  focus: Focus
  title: string
  blocks: Block[]
  /** เวลารวมโดยประมาณ ปัดขึ้น */
  minutes: number
}

export interface Week {
  index: number
  phase: 1 | 2 | 3 | 4
  lighter: boolean
  sessions: Session[]
  /** นาทีคาร์ดิโอเทียบระดับปานกลาง นาทีหนักนับเป็นสองเท่า */
  aerobicMinutes: number
}

export interface Program {
  goal: Goal
  weeks: Week[]
  level: Level
  why: Reason[]
  /** แผนสำเร็จรูปที่ใช้จริง ไม่มีถ้าแอปจัดให้เอง */
  template?: PlanTemplate
}

export const PHASE_NAME = { 1: 'ปูพื้นฐาน', 2: 'เพิ่มปริมาณ', 3: 'ต่อยอด', 4: 'สลับท่าใหม่' } as const
export const FOCUS_NAME: Record<Focus, string> = {
  full: 'ทั้งตัว',
  upper: 'ช่วงบน',
  lower: 'ช่วงล่าง',
  push: 'ดัน',
  pull: 'ดึง',
  cardio: 'คาร์ดิโอ',
  mobility: 'ทรงตัวและยืดเหยียด',
}

// ───────── จัดวัน ─────────

const F = 'full', U = 'upper', L = 'lower', C = 'cardio', M = 'mobility'
type Layout = readonly Focus[]

const LIFT: Record<number, Layout[]> = {
  2: [[F, F], [U, L]],
  3: [[F, F, F], [F, C, F], [U, L, U], [U, L, C]],
  4: [[U, L, U, L], [F, C, F, C], [U, L, C, M]],
  5: [[U, L, C, U, L], [U, L, U, L, C], [U, L, C, M, U]],
  6: [[U, L, C, U, L, C], [U, L, C, U, L, M]],
}
const LAYOUTS: Record<GoalType, Record<number, Layout[]>> = {
  muscle: LIFT,
  strength: LIFT,
  lose: {
    2: [[F, F], [U, L]],
    3: [[F, C, F], [U, L, C]],
    4: [[F, C, F, C], [U, L, C, C]],
    5: [[F, C, F, C, C], [U, L, C, C, C]],
    6: [[F, C, F, C, F, C], [F, C, F, C, C, M]],
  },
  cardio: {
    2: [[F, F], [U, L]],
    3: [[F, C, F], [U, L, C]],
    4: [[F, C, F, C], [U, L, C, C]],
    5: [[F, C, F, C, C], [U, L, C, C, C]],
    6: [[F, C, F, C, C, M], [U, L, C, C, C, M]],
  },
  health: {
    2: [[F, F], [U, L]],
    3: [[F, C, F], [U, L, C]],
    4: [[F, C, F, C], [U, L, C, C]],
    5: [[F, C, F, C, C], [U, L, C, C, C]],
    6: [[F, C, F, C, C, M], [U, L, C, C, C, M]],
  },
  mobility: {
    2: [[F, F], [U, L]],
    3: [[F, M, F], [U, L, M]],
    4: [[F, M, F, M], [U, L, M, M]],
    5: [[F, M, F, M, C], [U, L, M, C, M]],
    6: [[F, M, F, C, M, M], [U, L, M, C, M, M]],
  },
}

/** สองวันติดกันนี้ใช้กล้ามเนื้อมัดเดียวกันหรือไม่ */
export function clashes(a: Focus, b: Focus): boolean {
  return PARTS[a].some((p) => PARTS[b].includes(p))
}
/** ส่วนของร่างกายที่ใช้ในวันแต่ละแบบ */
const PARTS: Record<Focus, readonly string[]> = { full: ['push', 'pull', 'legs'], upper: ['push', 'pull'], lower: ['legs'], push: ['push'], pull: ['pull'], cardio: [], mobility: [] }
export const isLift = (f: Focus) => PARTS[f].length > 0

/** วันที่อยู่ติดกันต้องไม่ใช้กล้ามเนื้อมัดเดียวกัน รวมถึงรอยต่อระหว่างสัปดาห์ */
const spaced = (days: readonly number[], focus: readonly Focus[]) =>
  days.every((d, i) => {
    const j = (i + 1) % days.length
    const adjacent = days.length > 1 && (d + 1) % 7 === days[j]
    return !adjacent || !clashes(focus[i] as Focus, focus[j] as Focus)
  })

function permutations(t: Layout): Layout[] {
  if (t.length <= 1) return [t]
  const seen = new Set<Focus>()
  return t.flatMap((x, i) => {
    if (seen.has(x)) return []
    seen.add(x)
    return permutations([...t.slice(0, i), ...t.slice(i + 1)]).map((rest) => [x, ...rest])
  })
}

/** วางชนิดการฝึกลงในวันที่ผู้ใช้เลือก โดยกล้ามเนื้อมัดเดิมต้องเว้นอย่างน้อย 48 ชั่วโมง */
export function layoutWeek(goal: GoalType, days: readonly number[]): { day: number; focus: Focus }[] {
  const sorted = [...days].sort((a, b) => a - b)
  for (const t of LAYOUTS[goal][sorted.length] ?? []) {
    const found = permutations(t).find((x) => spaced(sorted, x))
    if (found) return sorted.map((day, i) => ({ day, focus: found[i] as Focus }))
  }
  throw new Error(`จัดวันฝึกไม่ได้: ${goal} ${sorted.join(',')}`)
}

/** วางแผนสำเร็จรูปลงในวันที่เลือก นับวันแรกของแผนจาก startDay คืน null ถ้าจำนวนวันไม่ตรงหรือวันติดกันจนกล้ามเนื้อไม่ได้พัก */
export function layoutTemplate(t: PlanTemplate, days: readonly number[], startDay = 0): { day: number; focus: Focus; plan: TemplateDay }[] | null {
  const sorted = [...new Set(days)].sort((a, b) => ((a - startDay + 7) % 7) - ((b - startDay + 7) % 7))
  if (sorted.length !== t.days.length) return null
  // ลองตามลำดับเดิมก่อน แล้วจึงสลับวัน
  const found = permutations(t.days.map((d) => d.focus)).find((x) => spaced(sorted, x))
  if (!found) return null
  const left = [...t.days]
  return sorted.map((day, i) => {
    const plan = left.splice(left.findIndex((d) => d.focus === found[i]), 1)[0] as TemplateDay
    return { day, focus: plan.focus, plan }
  })
}

// ───────── เลือกท่า ─────────

const SLOTS: Record<'full' | 'upper' | 'lower', [Pattern[], Pattern[]]> = {
  full: [
    ['squat', 'push-h', 'pull-h', 'hinge', 'core-front', 'push-v', 'calf', 'arm-front', 'hip'],
    ['hinge', 'pull-v', 'push-v', 'lunge', 'core-side', 'hip', 'arm-back', 'calf', 'push-h'],
  ],
  upper: [
    ['push-h', 'pull-h', 'push-v', 'pull-v', 'core-front', 'arm-front', 'arm-back'],
    ['pull-v', 'push-v', 'pull-h', 'push-h', 'core-side', 'arm-back', 'arm-front'],
  ],
  lower: [
    ['squat', 'hinge', 'lunge', 'calf', 'core-front', 'hip'],
    ['hinge', 'squat', 'hip', 'lunge', 'core-side', 'calf'],
  ],
}
/** ผู้มีพื้นฐานที่อยากเพิ่มกล้าม ได้ท่าอกสองท่าต่อวัน เพื่อให้ถึงราว 10 เซ็ตต่อสัปดาห์เมื่อมีเวลาพอ */
const MUSCLE_UPPER: [Pattern[], Pattern[]] = [
  ['push-h', 'pull-h', 'push-v', 'pull-v', 'push-h', 'arm-front', 'arm-back', 'core-front'],
  ['pull-v', 'push-h', 'pull-h', 'push-v', 'push-h', 'arm-back', 'arm-front', 'core-side'],
]
const FALLBACK: Partial<Record<Pattern, Pattern[]>> = {
  'pull-v': ['pull-h'],
  'push-v': ['push-h'],
  'push-h': ['push-v'],
  'pull-h': ['pull-v'],
  lunge: ['squat', 'hip'],
  squat: ['lunge', 'hip'],
  hinge: ['hip', 'squat'],
  'core-side': ['core-front'],
  'core-front': ['core-side'],
}
const MAIN: ReadonlySet<Pattern> = new Set(['squat', 'lunge', 'hinge', 'push-h', 'push-v', 'pull-h', 'pull-v'])

interface Ctx {
  goal: GoalType
  profile: Profile
  permit: Permit
  fit: Fit
  level: Level
  swaps: Readonly<Record<string, string>>
}

/**
 * ระดับท่าสูงสุดของช่วงนั้น
 * ผู้เริ่มต้นจะได้ท่าน้ำหนักตัวที่ยากขึ้นเมื่อทำของเดิมได้ครบเท่านั้น (ดู progression.ts) ปฏิทินอย่างเดียวไม่เลื่อนระดับให้
 */
function targetLevel(c: Ctx, phase: number): Level {
  if (c.permit.ceiling === 'light' || c.permit.maternity) return 1
  const easy = needsEasy(c.permit)
  if (c.level === 1) return phase >= (easy ? 3 : 2) ? 2 : 1
  if (easy || c.level === 2) return !easy && phase >= 3 ? 3 : 2
  return 3
}

/** วันดันกับวันดึงอยู่ติดกัน วันดึงจึงต้องไม่ใช้ท่าที่ลงไหล่ */
export const fitsDay = (e: Exercise, focus: Focus) => focus !== 'pull' || !e.muscles.includes('shoulders')

/** ท่าที่ผู้ใช้เลือกแทนท่านี้ได้ ไม่ซ้ำกับท่าที่มีอยู่แล้วในวันนั้น */
export function swapChoices(id: string, x: { fit: Fit; level: Level; taken: readonly string[]; focus: Focus }): Exercise[] {
  const max = Math.max(x.level, getExercise(id).level) as Level
  return alternatives(id, x.fit, max).filter((e) => !x.taken.includes(e.id) && fitsDay(e, x.focus))
}

/** ท่าที่จะใช้ และท่าเดิมก่อนผู้ใช้เปลี่ยน */
interface Choice {
  e: Exercise
  from: Exercise
}

const readyFor = (c: Ctx, e: Exercise) => c.level > 1 || e.level === 1 || e.loadable === true

function choose(c: Ctx, pattern: Pattern, level: Level, used: ReadonlySet<string>, pick: number, focus: Focus): Choice | null {
  const easy = needsEasy(c.permit)
  const wantsLoad = c.goal === 'muscle' || c.goal === 'strength' || c.goal === 'lose'
  const score = (e: Exercise) =>
    -Math.abs(e.level - level) * 3 +
    (e.loadable ? (wantsLoad ? 4 : 2) : 0) +
    (e.gentle ? (easy ? 3 : -3) : 0) -
    (e.minor && MAIN.has(pattern) ? 4 : 0) +
    (e.traits?.includes('heavy') && c.goal === 'strength' ? 2 : 0) +
    (level === 1 && e.gear.every((g) => g.includes('machine')) ? 1 : 0)
  for (const p of [pattern, ...(FALLBACK[pattern] ?? [])]) {
    // ท่าที่ผู้ใช้เปลี่ยนออกไปแล้วต้องไม่กลับมาในช่องอื่นของวันเดียวกัน จึงดูว่าท่าปลายทางใช้ไปแล้วหรือยัง
    const list = pool(p, c.fit, level).flatMap((from) => {
      const e = swapped(c, from, focus)
      return used.has(e.id) || !readyFor(c, from) ? [] : [{ e, from }]
    })
    if (!list.length) continue
    const ranked = list.map((x, i) => ({ x, i, s: score(x.from) })).sort((a, b) => b.s - a.s || a.i - b.i)
    const best = ranked[0]?.s ?? 0
    const near = ranked.filter((r) => best - r.s <= 2)
    const x = near[pick % near.length]?.x
    if (x) return x
  }
  return null
}

/** ท่าที่ผู้ใช้เปลี่ยนเองหรือเลื่อนระดับแล้ว ไล่ต่อได้หลายทอด แต่ต้องผ่านกฎความปลอดภัยทุกครั้ง */
function swapped(c: Ctx, e: Exercise, focus: Focus): Exercise {
  let current = e
  const seen = new Set([e.id])
  for (let to = c.swaps[current.id]; to && !seen.has(to); to = c.swaps[current.id]) {
    seen.add(to)
    const next = getExerciseOrNull(to)
    if (!next || !usable(next, c.fit, 3) || !fitsDay(next, focus)) break
    current = next
  }
  return current
}

const getExerciseOrNull = (id: string): Exercise | null => {
  try {
    return getExercise(id)
  } catch {
    return null
  }
}

/** ท่าตามแผนสำเร็จรูป ใช้ตัวเลือกแรกที่เหมาะกับผู้ใช้ ถ้าไม่มีเลยจึงให้กฎปกติเลือกแทน */
function fromSlot(c: Ctx, [pattern, ...ids]: Slot, level: Level, used: ReadonlySet<string>, focus: Focus): Choice | null {
  for (const id of ids) {
    const from = getExercise(id)
    if (!usable(from, c.fit, level) || !readyFor(c, from)) continue
    const e = swapped(c, from, focus)
    if (!used.has(e.id)) return { e, from }
  }
  const x = choose(c, pattern, level, used, 0, focus)
  return x && fitsDay(x.e, focus) ? x : null
}

// ───────── จำนวนเซ็ต ครั้ง และเวลา ─────────

const SEC_PER_REP = 4
const CHANGE = 30

export function itemSeconds(i: Item): number {
  const e = getExercise(i.exerciseId)
  const sides = e.perSide ? 2 : 1
  const work = (i.seconds ?? (i.reps?.[1] ?? 0) * SEC_PER_REP) * sides
  // ไม่ต้องพักหลังเซ็ตสุดท้าย เพราะมีเวลาเปลี่ยนท่าแล้ว
  return i.sets * work + (i.sets - 1) * i.rest + (i.rest > 0 ? CHANGE : 0)
}

function prescribe(c: Ctx, e: Exercise, phase: number, order: number, short: boolean): Item {
  const cautious = c.permit.needsBalance || c.permit.maternity || c.permit.ceiling !== 'vigorous'
  const main = MAIN.has(e.pattern) && !e.minor
  const heavy = c.goal === 'strength' && main && e.loadable && !cautious
  const reserve = cautious || phase === 1 || c.level === 1 ? 3 : 2

  let sets = 2
  if (c.level === 1) {
    if ((phase === 2 && order < 2) || (phase >= 3 && order < 4)) sets = 3
  } else {
    if (order < 3 || phase >= 2) sets = 3
    if (phase >= 3 && order < 2 && (c.goal === 'muscle' || c.goal === 'strength') && !cautious) sets = 4
  }

  if (e.mode === 'time') {
    const seconds = phase === 1 ? 20 : phase === 2 ? 30 : 40
    return { exerciseId: e.id, sets: Math.min(sets, 3), seconds: c.permit.age >= 65 ? Math.min(seconds, 30) : seconds, rest: 60 }
  }

  let reps: [number, number]
  // บาร์เบลที่เพิ่งเริ่มใช้ ให้ฝึกท่าด้วยน้ำหนักเบากว่าก่อน
  const newBarbell = heavy && c.level < 3 && e.traits?.includes('heavy')
  if (newBarbell) reps = [6, 8]
  else if (heavy) reps = c.level === 1 ? (phase === 1 ? [8, 12] : [6, 10]) : phase === 1 ? [6, 8] : [4, 6]
  else if (c.permit.needsBalance || c.permit.maternity) reps = [10, 15]
  else if (e.pattern === 'core-front' || e.pattern === 'core-side') reps = [6, 10]
  else if (e.pattern === 'calf' || (!main && c.goal === 'muscle')) reps = [10, 15]
  else reps = [8, 12]
  if (e.perSide && !main) reps = [Math.min(reps[0], 8), Math.min(reps[1], 10)]

  const rest = heavy && c.level > 1 ? 150 : main && c.goal === 'muscle' && !short ? 90 : main && !short ? 75 : 60
  return { exerciseId: e.id, sets, reps, rest, reserve: newBarbell ? 3 : reserve }
}

/** เติมท่าตามลำดับความสำคัญจนเต็มเวลา โดยเริ่มจากสองเซ็ตทุกท่า แล้วจึงเพิ่มเซ็ต */
function strengthItems(c: Ctx, focus: Focus, nth: number, phase: number, rotation: number, budget: number, lighter: boolean, moves?: readonly Slot[]): Item[] {
  const auto = (focus === 'upper' && c.goal === 'muscle' && c.level > 1 ? MUSCLE_UPPER : SLOTS[focus === 'upper' || focus === 'lower' ? focus : 'full'])[(nth % 2) as 0 | 1]
  const slots = moves ?? auto.map((p): Slot | [Pattern] => [p])
  const level = targetLevel(c, phase)
  const used = new Set<string>()
  const full: Item[] = []
  const items: Item[] = []
  let left = budget
  for (const [order, slot] of slots.entries()) {
    const pattern = slot[0]
    const x = moves ? fromSlot(c, slot as Slot, level, used, focus) : choose(c, pattern, level, used, MAIN.has(pattern) ? nth % 2 : (nth % 2) + rotation, focus)
    if (!x) continue
    const { e, from } = x
    const target = prescribe(c, e, phase, order, budget < 20 * 60)
    const base = { ...target, sets: Math.min(2, target.sets) }
    const cost = itemSeconds(base)
    if (cost > left) {
      const one = { ...base, sets: 1 }
      const fits = (i: Item) => itemSeconds({ ...i, sets: 2 }) <= left || (items.length < 3 && itemSeconds({ ...i, sets: 1 }) <= left)
      // ท่าที่ผู้ใช้เลือกแทนอาจนานกว่าเดิม ถ้าท่าเดิมมีที่ในวันนี้ ท่าใหม่ต้องได้อยู่ด้วย จึงลดเซ็ตแทนการตัดออก
      const own = e !== from && fits(prescribe(c, from, phase, order, budget < 20 * 60))
      for (let k = items.length - 1; own && k >= 0 && itemSeconds(one) > left; k--) {
        const i = items[k] as Item
        if (i.sets < 2) continue
        items[k] = { ...i, sets: 1 }
        left += itemSeconds(i) - itemSeconds(items[k] as Item)
      }
      // อย่างน้อยต้องได้สามท่า ถ้าเวลาน้อยมากให้เหลือท่าละเซ็ต
      if ((own || items.length < 3) && itemSeconds(one) <= left) {
        used.add(e.id)
        full.push(one)
        items.push(one)
        left -= itemSeconds(one)
      }
      continue
    }
    used.add(e.id)
    full.push(target)
    items.push(base)
    left -= cost
  }
  let grew = true
  while (grew) {
    grew = false
    for (const [k, i] of items.entries()) {
      const goalSets = full[k]?.sets ?? 0
      if (i.sets >= goalSets) continue
      const more = { ...i, sets: i.sets + 1 }
      const extra = itemSeconds(more) - itemSeconds(i)
      if (extra <= left) {
        items[k] = more
        left -= extra
        grew = true
      }
    }
  }
  if (!lighter) return items
  return items.map((i) => ({ ...i, sets: Math.max(1, Math.round(i.sets * 0.6)), ...(i.reserve !== undefined ? { reserve: i.reserve + 1 } : {}) }))
}

// ───────── ช่วงอื่นของการฝึก ─────────

function edges(minutes: number): { warm: number; cool: number } {
  return minutes >= 75 ? { warm: 10, cool: 8 } : minutes >= 60 ? { warm: 8, cool: 7 } : { warm: 5, cool: 5 }
}

function warmup(c: Ctx, minutes: number): Item[] {
  const moves = ['arm-circles', 'easy-hinge', 'half-squat', 'cat-cow']
    .map(getExercise)
    .filter((e) => usable(e, c.fit, 1))
    .slice(0, minutes >= 8 ? 4 : 3)
    .map((e): Item => ({ exerciseId: e.id, sets: 1, seconds: 40, rest: 0 }))
  const rest = minutes * 60 - moves.length * 40
  return [{ exerciseId: 'march', sets: 1, seconds: rest, rest: 0 }, ...moves]
}

const STRETCHES = ['hip-flexor-stretch', 'hamstring-stretch', 'calf-stretch', 'chest-stretch', 'shoulder-stretch', 'childs-pose']

function stretches(c: Ctx, minutes: number, focus: Focus): Item[] {
  const order = focus === 'upper' || focus === 'push' || focus === 'pull' ? [...STRETCHES.slice(3), ...STRETCHES.slice(0, 3)] : STRETCHES
  const list = order.map(getExercise).filter((e) => usable(e, c.fit, 1))
  const out: Item[] = []
  let left = minutes * 60
  for (const e of list) {
    const item: Item = { exerciseId: e.id, sets: 1, seconds: 30, rest: 0 }
    const cost = itemSeconds(item)
    if (cost > left) continue
    out.push(item)
    left -= cost
  }
  return out
}

function balanceItems(c: Ctx, phase: number, nth: number, budget: number): Item[] {
  const byPhase = [['weight-shift', 'tandem-stand'], ['tandem-stand', 'single-leg-stand'], ['single-leg-stand', 'heel-toe-walk', 'tandem-stand']]
  const wanted = byPhase[Math.min(phase, 3) - 1] ?? []
  const ids = [...new Set([...wanted, 'tandem-stand', 'weight-shift', 'single-leg-stand'])]
  const list = ids.map(getExercise).filter((e) => usable(e, c.fit, 2))
  const turned = list.map((_, i) => list[(i + nth) % Math.min(list.length, 2)] ?? list[i]).filter((e, i, a): e is Exercise => e !== undefined && a.indexOf(e) === i)
  const out: Item[] = []
  let left = budget
  for (const e of [...turned, ...list.filter((x) => !turned.includes(x))]) {
    const seconds = e.perSide ? 30 : 45
    const two: Item = { exerciseId: e.id, sets: 2, seconds, rest: 15 }
    const one: Item = { ...two, sets: 1 }
    const pick = itemSeconds(two) <= left ? two : itemSeconds(one) <= left ? one : null
    if (!pick) continue
    out.push(pick)
    left -= itemSeconds(pick)
  }
  return out
}

/** ช่วงฝึกเบาของวันทรงตัว เน้นสะโพก แกนกลาง และน่อง */
function gentleItems(c: Ctx, phase: number, nth: number, budget: number): Item[] {
  const used = new Set<string>()
  const out: Item[] = []
  let left = budget
  for (const p of ['hip', 'core-front', 'calf', 'core-side'] as const) {
    const x = choose(c, p, 1, used, nth, 'mobility')
    if (!x) continue
    const { e, from } = x
    const two: Item = e.mode === 'time' ? { exerciseId: e.id, sets: 2, seconds: phase === 1 ? 15 : 20, rest: 60 } : { exerciseId: e.id, sets: 2, reps: [8, 10], rest: 60, reserve: 4 }
    const one = { ...two, sets: 1 }
    const item = itemSeconds(two) <= left ? two : e !== from && itemSeconds(one) <= left ? one : null
    if (!item) continue
    used.add(e.id)
    out.push(item)
    left -= itemSeconds(item)
  }
  return out
}

// ───────── คาร์ดิโอ ─────────

const RUN_LIMITS = new Set(['knee', 'ankle', 'hip', 'lowBack'])

/** วิ่งเหยาะนับเป็นระดับหนัก จึงใช้ได้เฉพาะคนที่ผ่านเงื่อนไขของระดับหนักและไม่มีข้อห้ามเรื่องแรงกระแทก */
export function jogAllowed(profile: Profile, permit: Permit, week: number): boolean {
  return (
    permit.vigorousFromWeek !== null &&
    week >= permit.vigorousFromWeek &&
    !permit.banned.has('impact') &&
    !profile.fitness.limitations.some((l) => l.now && RUN_LIMITS.has(l.part))
  )
}

const hurts = (p: Profile, part: Limitation) => p.fitness.limitations.some((l) => l.part === part && l.now)

/** คาร์ดิโอที่ใช้จริง ถ้าแบบที่เลือกไม่เหมาะกับสุขภาพตอนนี้ให้เปลี่ยนเป็นเดิน */
export function cardioChoice(profile: Profile, permit: Permit): { modality: Modality; why?: string } {
  const m = profile.setup.modality
  if (m === 'rower' && permit.banned.has('spinal-flexion')) return { modality: 'walk', why: 'แผนเปลี่ยนจากกรรเชียงบกเป็นเดินเร็ว เพราะการดึงต้องงอหลังซ้ำๆ ซึ่งไม่เหมาะกับกระดูกบาง' }
  if (m === 'rower' && hurts(profile, 'lowBack')) return { modality: 'walk', why: 'แผนเปลี่ยนจากกรรเชียงบกเป็นเดินเร็ว เพราะหลังส่วนล่างยังเจ็บอยู่' }
  if (m === 'swim' && hurts(profile, 'shoulder')) return { modality: 'walk', why: 'แผนเปลี่ยนจากว่ายน้ำเป็นเดินเร็ว เพราะไหล่ยังเจ็บอยู่' }
  return { modality: m }
}

interface CardioSlot {
  budget: number
  /** เป็นวันคาร์ดิโอโดยเฉพาะ ไม่ใช่ช่วงท้ายของวันฝึกกล้าม */
  day: boolean
  /** วิ่งได้ในช่วงนี้ เว้นช่วงท้ายของวันฝึกกล้ามเพื่อไม่ให้วิ่งติดกันหลายวัน */
  mayJog: boolean
  nth: number
}

/** จำนวนครั้งที่เพิ่มปริมาณได้ตั้งแต่สัปดาห์ from ถึง week สัปดาห์เบาไม่นับ เพื่อไม่ให้กลับมาแล้วกระโดดเกิน 10% */
function growthSteps(level: Level, from: number, week: number): number {
  let n = 0
  for (let w = from + 1; w <= week; w++) if (!lighterWeek(level, w)) n++
  return n
}

/** นาทีคาร์ดิโอของแต่ละสัปดาห์ เพิ่มจากฐานเดิมไม่เกิน 10% ต่อสัปดาห์และไม่เกินเวลาที่มี */
function aerobicMinutes(c: Ctx, week: number, slots: CardioSlot[]): number[] {
  const capacity = slots.reduce((s, x) => s + x.budget, 0)
  const now = weeklyActiveMinutes(c.profile.fitness)
  const base = Math.min(capacity, Math.max(slots.length * 8, c.permit.regular ? now : Math.min(now, capacity * 0.6), capacity * 0.4))
  const total = Math.min(capacity, base * 1.1 ** growthSteps(c.level, 1, week))
  return slots.map((s) => Math.max(5, Math.floor((total * s.budget) / capacity)))
}

function cardioPlan(c: Ctx, week: number, phase: number, slot: CardioSlot, minutes: number): CardioPlan {
  const m = cardioChoice(c.profile, c.permit).modality
  const hardOk = c.permit.vigorousFromWeek !== null && week >= c.permit.vigorousFromWeek
  const easyStart = !c.permit.regular && week <= 2
  const intensity: Intensity = easyStart || !within('moderate', c.permit.ceiling) ? 'light' : 'moderate'

  if (m === 'jog' && slot.mayJog && jogAllowed(c.profile, c.permit, week) && minutes >= 10) {
    // แอปไม่รู้ว่าออกกำลังกายด้วยการวิ่งอยู่แล้วหรือไม่ จึงเริ่มสั้นไว้ก่อนทุกคน เป็นค่าที่แอปเลือก
    const from = c.permit.regular ? 10 : 6
    const first = c.permit.vigorousFromWeek ?? 1
    const jog = Math.min(minutes, from * 1.1 ** growthSteps(c.level, first, week))
    if (jog >= minutes * 0.9) return { kind: 'walkjog', modality: 'jog', minutes, intensity: 'vigorous', vigorousMinutes: minutes }
    const hard = jog >= minutes * 0.6 ? 3 : jog >= minutes * 0.4 ? 2 : 1
    const count = Math.max(1, Math.floor(jog / hard))
    const easy = Math.max(1, Math.floor(((minutes - count * hard) / count) * 2) / 2)
    return { kind: 'walkjog', modality: 'jog', minutes, intensity: 'vigorous', rounds: { count, hard, easy }, vigorousMinutes: count * hard }
  }

  const modality: Modality = m === 'jog' ? 'walk' : m
  if (c.goal === 'cardio' && slot.day && slot.nth % 2 === 1 && phase >= 2 && hardOk && c.permit.intervalsOk && minutes >= 18) {
    const hard = phase >= 3 ? 2 : 1
    const easy = 2
    // เผื่อช่วงต้นและท้ายไว้ปั่นหรือเดินเบา
    const count = Math.max(3, Math.min(8, Math.floor((minutes - 6) / (hard + easy))))
    return { kind: 'interval', modality, minutes, intensity: 'vigorous', rounds: { count, hard, easy }, vigorousMinutes: count * hard }
  }
  return { kind: slot.day && slot.nth > 0 && c.goal === 'cardio' ? 'long' : 'steady', modality, minutes, intensity, vigorousMinutes: 0 }
}

// ───────── รวมเป็นแผน ─────────

export const blockSeconds = (b: Block): number => (b.type === 'cardio' ? b.cardio.minutes * 60 : b.items.reduce((s, i) => s + itemSeconds(i), 0))

const cardioShare: Record<GoalType, number> = { lose: 0.35, cardio: 0.4, health: 0.35, mobility: 0.25, muscle: 0, strength: 0 }

export function lighterWeek(level: Level, week: number): boolean {
  // เฉพาะผู้ที่ฝึกหนักมานาน คนเริ่มต้นมีปริมาณไม่มากพอที่ต้องลด
  return level === 3 && week % 5 === 0
}

export interface PlanInput {
  profile: Profile
  permit: Permit
  goal: Goal
  swaps?: Readonly<Record<string, string>>
  excluded?: readonly string[]
}

export function buildProgram({ profile, permit, goal, swaps = {}, excluded = [] }: PlanInput): Program {
  const level = strengthLevel(profile.fitness)
  const c: Ctx = { goal: goal.type, profile, permit, fit: fitFor(profile, permit, excluded), level, swaps }
  const template = goal.template ? TEMPLATE_BY_ID.get(goal.template) : undefined
  // เปลี่ยนวันฝึกจนใช้แผนสำเร็จรูปเดิมไม่ได้ ให้แอปจัดแผนตามเป้าหมายเดียวกันแทน
  const own = template && template.goal === goal.type ? layoutTemplate(template, profile.setup.days, weekday(goal.startOn)) : null
  const layout: { day: number; focus: Focus; plan?: TemplateDay }[] = own ?? layoutWeek(goal.type, profile.setup.days)
  const { warm, cool } = edges(profile.setup.minutes)
  const main = (profile.setup.minutes - warm - cool) * 60
  const count = (list: typeof layout, i: number) => list.slice(0, i).filter((x) => x.focus === list[i]?.focus).length

  // เวลาแต่ละช่วงของแต่ละวันคงที่ตลอดแผน
  const shape = layout.map((d, i) => {
    const nth = count(layout, i)
    if (d.focus === 'cardio') {
      const balance = permit.needsBalance ? Math.min(240, main * 0.4) : 0
      return { ...d, nth, balance, cardio: main - balance }
    }
    if (d.focus === 'mobility') return { ...d, nth, balance: main * 0.4, cardio: 0 }
    const balance = permit.needsBalance || goal.type === 'mobility' ? Math.min(main * 0.25, 360) : 0
    const share = (d.plan ? (d.plan.cardio ?? 0) : cardioShare[goal.type]) * (main - balance)
    return { ...d, nth, balance, cardio: share >= 5 * 60 ? share : 0 }
  })
  const slots: CardioSlot[] = shape.filter((s) => s.cardio > 0).map((s) => ({ budget: s.cardio / 60, day: s.focus === 'cardio', mayJog: s.focus === 'cardio' || !shape.some((x) => x.focus === 'cardio'), nth: s.nth }))

  const weeks: Week[] = Array.from({ length: goal.weeks }, (_, w) => {
    const week = w + 1
    const block = Math.ceil(week / 4)
    const phase = Math.min(3, block)
    const rotation = Math.max(0, block - 3)
    const lighter = lighterWeek(level, week)
    const minutes = slots.length ? aerobicMinutes(c, week, slots) : []
    let slotIndex = 0
    let aerobic = 0

    const sessions = shape.map((s): Session => {
      const blocks: Block[] = [{ type: 'warmup', items: warmup(c, warm) }]
      let cardio: CardioPlan | null = null
      if (s.cardio > 0) {
        const slot = slots[slotIndex] as CardioSlot
        const planned = minutes[slotIndex] ?? 5
        slotIndex++
        cardio = cardioPlan(c, week, phase, slot, Math.max(5, Math.floor(planned * (lighter ? 0.7 : 1))))
        if (cardio.intensity !== 'light') aerobic += cardio.minutes + cardio.vigorousMinutes
      }
      if (s.balance > 0) blocks.push({ type: 'balance', items: balanceItems(c, phase, s.nth, s.balance) })
      if (s.focus === 'mobility') {
        blocks.push({ type: 'strength', items: gentleItems(c, phase, s.nth, main * 0.4) })
      } else if (s.focus !== 'cardio') {
        blocks.push({ type: 'strength', items: strengthItems(c, s.focus, s.nth, phase, rotation, main - s.balance - s.cardio, lighter, s.plan?.moves) })
      }
      if (cardio) blocks.push({ type: 'cardio', cardio })
      blocks.push({ type: 'cooldown', items: stretches(c, s.focus === 'mobility' ? cool + (main * 0.2) / 60 : cool, s.focus) })
      const kept = blocks.filter((b) => b.type === 'cardio' || b.items.length > 0)
      return {
        id: `w${week}-d${s.day}`,
        week,
        weekday: s.day,
        focus: s.focus,
        title: s.plan ? `${s.plan.name}${cardio && s.focus !== 'cardio' ? ' และคาร์ดิโอ' : ''}` : cardio && s.focus !== 'cardio' ? `${FOCUS_NAME[s.focus]}และคาร์ดิโอ` : FOCUS_NAME[s.focus],
        blocks: kept,
        minutes: Math.ceil(kept.reduce((t, b) => t + blockSeconds(b), 0) / 60),
      }
    })
    return { index: week, phase: (block > 3 ? 4 : phase) as Week['phase'], lighter, sessions, aerobicMinutes: aerobic }
  })

  const why = explain(c, layout.map((l) => l.focus), weeks)
  if (own && template) return { goal, weeks, level, template, why: [{ id: 'template', text: `ใช้โครงจากแผนสำเร็จรูป “${template.name}” แล้วปรับท่า จำนวนเซ็ต และความหนักตามผลประเมินของคุณ` }, ...why] }
  if (template) return { goal, weeks, level, why: [{ id: 'templateDays', text: `แผนสำเร็จรูป “${template.name}” วางลงในวันที่เลือกไว้ตอนนี้ไม่ได้ แอปจึงจัดแผนตามเป้าหมายเดิมให้แทน` }, ...why] }
  return { goal, weeks, level, why }
}

// ───────── แผนสำเร็จรูปกับผู้ใช้คนนี้ ─────────

export type ChangeReason = 'gear' | 'health' | 'level' | 'excluded' | 'other'

export interface TemplateFit {
  ok: boolean
  /** เหตุผลที่ยังใช้แผนนี้ไม่ได้ */
  why?: string
  /** ท่าที่เปลี่ยนจากที่ออกแบบไว้ to เป็น null คือตัดออก */
  changes: { from: string; to: string | null; reason: ChangeReason }[]
}

/** ตรวจว่าแผนสำเร็จรูปเหมาะกับผู้ใช้หรือไม่ และต้องเปลี่ยนท่าไหนเพราะอะไร */
export function checkTemplate(t: PlanTemplate, profile: Profile, permit: Permit, excluded: readonly string[] = []): TemplateFit {
  const level = strengthLevel(profile.fitness)
  const goal = goalOptions(profile.body, permit).find((o) => o.type === t.goal)
  if (!goal?.ok) return { ok: false, why: goal?.why ?? 'เป้าหมายของแผนนี้ไม่เหมาะกับผลประเมินของคุณ', changes: [] }
  if (t.level > 1 && needsEasy(permit)) return { ok: false, why: 'แผนนี้หนักกว่าระดับที่ผลประเมินของคุณแนะนำ เลือกแผนสำหรับเริ่มต้นก่อน', changes: [] }
  if (level < t.level) return { ok: false, why: t.level === 3 ? 'แผนนี้เหมาะกับคนที่ฝึกกล้ามเนื้อสม่ำเสมอมาแล้ว เริ่มจากแผนที่เบากว่าก่อน แล้วค่อยกลับมา' : 'แผนนี้เหมาะกับคนที่เคยฝึกกล้ามเนื้อมาบ้าง เริ่มจากแผนสำหรับเริ่มต้นก่อน', changes: [] }

  const c: Ctx = { goal: t.goal, profile, permit, fit: fitFor(profile, permit, excluded), level, swaps: {} }
  const reason = (e: Exercise): ChangeReason => (!isSafe(e, c.fit) ? 'health' : c.fit.excluded.has(e.id) ? 'excluded' : !hasGear(e, c.fit.equipment) ? 'gear' : e.level > targetLevel(c, 1) || !readyFor(c, e) ? 'level' : 'other')
  const changes = new Map<string, TemplateFit['changes'][number]>()
  for (const d of t.days) {
    const used = new Set<string>()
    for (const slot of d.moves) {
      const want = getExercise(slot[1])
      const got = fromSlot(c, slot, targetLevel(c, 1), used, d.focus)?.e
      if (got) used.add(got.id)
      if (got?.id !== want.id && !changes.has(want.id)) changes.set(want.id, { from: want.id, to: got?.id ?? null, reason: reason(want) })
    }
    if (d.moves.length > 0 && used.size < 2) return { ok: false, why: 'อุปกรณ์หรือสุขภาพตอนนี้ทำท่าในแผนนี้ได้น้อยเกินไป เลือกแผนอื่น หรือเพิ่มอุปกรณ์ในหน้าข้อมูลของฉัน', changes: [] }
  }
  return { ok: true, changes: [...changes.values()] }
}

function explain(c: Ctx, focus: Focus[], weeks: Week[]): Reason[] {
  const out: Reason[] = []
  const lifts = focus.filter(isLift).length
  out.push({ id: 'spacing', text: `ฝึกกล้ามเนื้อ ${lifts} วันต่อสัปดาห์ จัดให้กล้ามเนื้อมัดเดิมได้พักอย่างน้อย 48 ชั่วโมง`, source: 'acsmFitt' })
  if (focus.includes('upper') && lifts === 2) {
    out.push({ id: 'once', text: 'วันที่เลือกติดกัน กล้ามเนื้อแต่ละส่วนจึงได้ฝึกแค่สัปดาห์ละครั้ง ถ้าเว้นวันให้ห่างกันได้ จะฝึกครบสองครั้งตามคำแนะนำ', source: 'who' })
  }
  out.push({
    id: 'effort',
    text: c.level === 1 ? 'หยุดแต่ละเซ็ตเมื่อยังเหลือแรงทำได้อีก 3 ครั้ง ไม่ต้องฝึกจนหมดแรงก็ได้ผล' : 'หยุดแต่ละเซ็ตเมื่อยังเหลือแรงทำได้อีก 2 ถึง 3 ครั้ง ไม่ต้องฝึกจนหมดแรงก็ได้ผล',
    source: 'acsmStrength',
  })
  if (c.goal === 'muscle') {
    const busiest = weeks.filter((w) => !w.lighter).at(-1)
    const sets = busiest ? weeklySets(busiest) : new Map<Muscle, number>()
    const least = Math.floor(Math.min(...(['quads', 'chest', 'back'] as const).map((m) => sets.get(m) ?? 0)))
    if (least < 10) {
      out.push({ id: 'volume', text: `ช่วงท้ายแผน กล้ามเนื้อมัดใหญ่ได้ฝึกสัปดาห์ละราว ${least} เซ็ตขึ้นไป งานวิจัยพบว่าราว 10 เซ็ตให้ผลดีกว่า ถ้าฝึกจนชินแล้วให้เพิ่มวันหรือเวลา`, source: 'acsmStrength' })
    }
  }
  const last = weeks.at(-1)?.aerobicMinutes ?? 0
  if (last < 150) {
    const gap = 150 - last
    const rest = 7 - focus.length
    out.push({
      id: 'walk',
      text: `${last ? `คาร์ดิโอระดับปานกลางในแผนถึงสัปดาห์ละ ${last} นาที` : 'แผนนี้ไม่มีคาร์ดิโอระดับปานกลางในวันฝึก'} ควรเดินเร็วเพิ่มวันละราว ${Math.max(5, Math.ceil(gap / Math.max(1, rest) / 5) * 5)} นาทีในวันที่ไม่ได้ฝึก ค่อยๆ เพิ่มจนรวมได้ 150 นาที`,
      source: 'who',
    })
  } else {
    out.push({ id: 'aerobic', text: `คาร์ดิโอเพิ่มทีละไม่เกิน 10% ต่อสัปดาห์ จนถึงสัปดาห์ละ ${last} นาทีเมื่อเทียบเป็นระดับปานกลาง`, source: 'who' })
  }
  if (c.permit.needsBalance && focus.length < 3) {
    out.push({ id: 'balance3', text: 'ควรฝึกทรงตัวอย่างน้อยสัปดาห์ละ 3 วัน เพิ่มวันฝึกอีกหนึ่งวันถ้าทำได้', source: 'who' })
  }
  const { why } = cardioChoice(c.profile, c.permit)
  if (why) out.push({ id: 'cardioSwap', text: why })
  if (c.profile.setup.modality === 'bike' && c.permit.banned.has('unsteady')) {
    out.push({ id: 'bikeFixed', text: 'ใช้จักรยานแบบอยู่กับที่เท่านั้น เพราะการล้มจากจักรยานอันตรายกว่าสำหรับคุณ' })
  }
  if (c.profile.setup.modality === 'jog' && !jogAllowed(c.profile, c.permit, weeks.length)) {
    out.push({ id: 'nojog', text: 'แผนเปลี่ยนจากวิ่งเป็นเดินเร็ว เพราะข้อมูลสุขภาพของคุณยังไม่เหมาะกับแรงกระแทกหรือความหนักระดับวิ่ง', source: 'running' })
  } else if (c.profile.setup.modality === 'jog') {
    out.push({ id: 'jog', text: 'ช่วงวิ่งเริ่มสั้นแล้วเพิ่มไม่เกิน 10% ต่อสัปดาห์ เพราะการวิ่งไกลขึ้นกะทันหันเพิ่มโอกาสบาดเจ็บ', source: 'running' })
  }
  return out
}

// ───────── ระหว่างฝึก ─────────

/** แบบเบาสำหรับวันที่นอนน้อยหรือเพลีย ลดเซ็ตและไม่มีช่วงหนัก */
export function lightSession(s: Session): Session {
  const blocks = s.blocks.map((b): Block => {
    if (b.type === 'cardio') {
      const { rounds: _drop, ...rest } = b.cardio
      const modality: Modality = rest.modality === 'jog' ? 'walk' : rest.modality
      return { type: 'cardio', cardio: { ...rest, kind: 'steady', modality, minutes: Math.max(5, Math.round(rest.minutes * 0.7)), intensity: 'light', vigorousMinutes: 0 } }
    }
    if (b.type !== 'strength') return b
    return { ...b, items: b.items.map((i) => ({ ...i, sets: Math.max(1, Math.round(i.sets * 0.6)), ...(i.reserve !== undefined ? { reserve: i.reserve + 1 } : {}) })) }
  })
  return { ...s, blocks, minutes: Math.ceil(blocks.reduce((t, b) => t + blockSeconds(b), 0) / 60) }
}

/** เปลี่ยนท่าแล้วปรับจำนวนให้ตรงชนิดของท่าใหม่ ท่าที่จับเวลากับท่าที่นับครั้งใช้หน่วยคนละแบบ */
export function retarget(item: Item, exerciseId: string): Item {
  const mode = getExercise(exerciseId).mode
  const { reps, seconds, reserve, ...rest } = item
  if (mode === 'time') return { ...rest, exerciseId, seconds: seconds ?? 20 }
  return { ...rest, exerciseId, reps: reps ?? [6, 10], reserve: reserve ?? 3 }
}

export interface Segment {
  minutes: number
  hard: boolean
}

/** แตกคาร์ดิโอเป็นช่วงตามลำดับเวลา รวมแล้วเท่ากับนาทีในแผนพอดี */
export function cardioSegments(c: CardioPlan): Segment[] {
  if (!c.rounds) return [{ minutes: c.minutes, hard: c.vigorousMinutes > 0 }]
  const { count, hard, easy } = c.rounds
  const spare = Math.max(0, c.minutes - count * (hard + easy))
  const lead = Math.max(spare / 2, Math.min(spare, 3))
  const out: Segment[] = [{ minutes: lead, hard: false }]
  for (let i = 0; i < count; i++) out.push({ minutes: easy, hard: false }, { minutes: hard, hard: true })
  out.push({ minutes: spare - lead, hard: false })
  return out.filter((x) => x.minutes > 0)
}

/** นาทีที่ออกแรงระดับหนักจริง เมื่อทำไปได้ถึงนาทีที่กำหนด */
export function vigorousDone(c: CardioPlan, minutes: number): number {
  let left = minutes
  let sum = 0
  for (const s of cardioSegments(c)) {
    const did = Math.min(left, s.minutes)
    if (s.hard) sum += did
    left -= did
    if (left <= 0) break
  }
  // ทำเกินแผนให้นับส่วนเกินเป็นระดับหนักเฉพาะแบบต่อเนื่อง
  if (left > 0 && !c.rounds && c.vigorousMinutes > 0) sum += left
  return Math.round(sum * 10) / 10
}

/** กล้ามเนื้อมัดหลักที่ต้องพัก 48 ชั่วโมง ไม่นับแกนกลางและน่องซึ่งใช้งานทุกวันอยู่แล้ว */
const RESTED = new Set<Muscle>(['quads', 'hamstrings', 'glutes', 'chest', 'back', 'shoulders'])
const primeMuscles = (ids: readonly string[]) =>
  new Set(ids.flatMap((id) => { const e = getExerciseOrNull(id); return e && (MAIN.has(e.pattern) || (e.pattern === 'hip' && e.loadable)) ? e.muscles.filter((m) => RESTED.has(m)) : [] }))

/** กล้ามเนื้อที่เพิ่งฝึกเมื่อวานหรือวันนี้และจะถูกใช้ซ้ำในการฝึกครั้งนี้ */
export function tooSoon(session: Session, recentExerciseIds: readonly string[]): Muscle[] {
  const next = primeMuscles(session.blocks.flatMap((b) => (b.type === 'strength' ? b.items.map((i) => i.exerciseId) : [])))
  return [...primeMuscles(recentExerciseIds)].filter((m) => next.has(m))
}

// ───────── วันที่และสรุป ─────────

export const programStart = (goal: Goal, shiftDays: number) => addDays(goal.startOn, shiftDays)

export function sessionDate(s: Pick<Session, 'week' | 'weekday'>, start: string): string {
  return addDays(start, (s.week - 1) * 7 + ((s.weekday - weekday(start) + 7) % 7))
}

/** จำนวนเซ็ตต่อสัปดาห์ของกล้ามเนื้อแต่ละมัด มัดหลักนับเต็ม มัดรองนับครึ่ง */
export function weeklySets(week: Week): Map<Muscle, number> {
  const out = new Map<Muscle, number>()
  for (const s of week.sessions)
    for (const b of s.blocks)
      if (b.type === 'strength')
        for (const i of b.items) {
          const e = getExercise(i.exerciseId)
          for (const m of e.muscles) out.set(m, (out.get(m) ?? 0) + i.sets)
          for (const m of e.also ?? []) out.set(m, (out.get(m) ?? 0) + i.sets / 2)
        }
  return out
}
