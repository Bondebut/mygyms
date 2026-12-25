import { EXERCISES, EXERCISE_BY_ID } from './exercises'
import type { Profile } from './schema'
import type { Permit } from './screening'
import type { Equipment, Exercise, Level, Pattern } from './types'

/** ท่าไหนใช้กับผู้ใช้คนนี้ได้บ้าง ทุกท่าที่แสดงหรือแนะนำในแอปต้องผ่านฟังก์ชันนี้ก่อน */
export interface Fit {
  permit: Permit
  equipment: ReadonlySet<Equipment>
  limitations: Profile['fitness']['limitations']
  excluded: ReadonlySet<string>
}

export function fitFor(profile: Profile, permit: Permit, excluded: readonly string[] = []): Fit {
  return { permit, equipment: new Set(profile.setup.equipment), limitations: profile.fitness.limitations, excluded: new Set(excluded) }
}

export function isSafe(e: Exercise, f: Pick<Fit, 'permit' | 'limitations'>): boolean {
  if (e.traits?.some((t) => f.permit.banned.has(t))) return false
  return !f.limitations.some((l) => e.avoid?.includes(l.part) || (l.now && e.caution?.includes(l.part)))
}

export const hasGear = (e: Exercise, equipment: ReadonlySet<Equipment>) => e.gear.some((set) => set.every((g) => equipment.has(g)))

/** มีแต่ยางยืดสำหรับท่านี้ จึงไม่มีน้ำหนักเป็นกิโลกรัมให้ใส่ */
export const bandOnly = (e: Exercise, f: Fit) => {
  const sets = e.gear.filter((g) => g.every((x) => f.equipment.has(x)))
  return e.loadable === true && sets.length > 0 && sets.every((g) => g.includes('band'))
}

/** ผู้ที่ต้องเลือกแบบเบาก่อน */
export const needsEasy = (p: Permit) => p.age >= 60 || p.ceiling === 'light' || p.maternity || p.needsBalance

/** ระดับท่าสูงสุดตามผลคัดกรอง ผู้ใช้เลือกท่าเองหรือเลื่อนระดับแล้วก็เกินนี้ไม่ได้ */
export const levelCap = (level: Level, p: Permit): Level => (p.ceiling === 'light' || p.maternity ? 1 : needsEasy(p) && level > 2 ? 2 : level)

/** ท่าทรงตัวมีลำดับความยากของตัวเองในแผน จึงไม่ใช้เพดานระดับ */
const inReach = (e: Exercise, f: Fit, maxLevel: Level) => e.level <= (e.pattern === 'balance' ? maxLevel : levelCap(maxLevel, f.permit))

export const usable = (e: Exercise, f: Fit, maxLevel: Level) =>
  inReach(e, f, maxLevel) && !f.excluded.has(e.id) && hasGear(e, f.equipment) && isSafe(e, f)

export function pool(pattern: Pattern, f: Fit, maxLevel: Level): Exercise[] {
  return EXERCISES.filter((e) => e.pattern === pattern && usable(e, f, maxLevel))
}

const RELATED: Partial<Record<Pattern, Pattern[]>> = {
  squat: ['lunge', 'hip'],
  lunge: ['squat', 'hip'],
  hinge: ['hip'],
  hip: ['hinge'],
  'push-v': ['push-h'],
  'push-h': ['push-v'],
  'pull-v': ['pull-h'],
  'pull-h': ['pull-v'],
  'core-front': ['core-side'],
  'core-side': ['core-front'],
}

/** ท่าที่ใช้แทนได้ เรียงจากกลุ่มเดียวกันก่อน แล้วจึงกลุ่มใกล้เคียง */
export function alternatives(id: string, f: Fit, maxLevel: Level): Exercise[] {
  const e = EXERCISE_BY_ID.get(id)
  if (!e) return []
  return [e.pattern, ...(RELATED[e.pattern] ?? [])].flatMap((p) => pool(p, f, maxLevel)).filter((x) => x.id !== id)
}
