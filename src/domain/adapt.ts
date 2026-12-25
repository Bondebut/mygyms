import { EXERCISES, getExercise } from './exercises'
import { blockSeconds, itemSeconds, retarget, type Block, type CardioPlan, type Item, type Session } from './plan'
import type { Adapt, SoreArea } from './schema'
import { alternatives, levelCap, needsEasy, type Fit } from './select'
import type { Exercise, Level, Muscle } from './types'

/**
 * ปรับการฝึกเฉพาะวันนี้ ตามเวลาที่มี อุปกรณ์ที่ไม่มี และส่วนที่ยังปวดเมื่อย
 * แผนหลักไม่เปลี่ยน เวลา จำนวนเซ็ต และความหนักของคาร์ดิโอไม่เกินแผน
 */

export interface AdaptChange {
  from: string
  /** null คือตัดออก */
  to: string | null
  why: 'gear' | 'sore' | 'time'
}

export interface Adapted {
  session: Session
  changes: AdaptChange[]
  /** จำนวนเซ็ตที่ลดลงของท่าที่ยังอยู่ */
  fewerSets: number
  cardio: 'same' | 'shorter' | 'changed' | 'cut'
  /** ช่วงอื่นที่สั้นลง */
  shorter: ('warmup' | 'balance' | 'cooldown')[]
  /** ไม่เหลืออะไรให้ฝึกแล้ว */
  empty: boolean
}

const AREA_MUSCLES: Record<SoreArea, readonly Muscle[]> = {
  legs: ['quads', 'hamstrings', 'glutes', 'calves'],
  chest: ['chest'],
  back: ['back'],
  shoulders: ['shoulders'],
  arms: ['biceps', 'triceps'],
  core: ['core'],
}

const WARM_LEAST = 300
const CARDIO_LEAST = 5
/** ท่าทรงตัวหนึ่งเซ็ตครบสองข้างรวมเวลาเปลี่ยนท่า */
const ONE_BALANCE = 90
const NO_GEAR: ReadonlySet<never> = new Set()

const isFree = (e: Exercise) => e.gear.some((g) => g.length === 0)

const soreMuscles = (adapt: Adapt): ReadonlySet<Muscle> => new Set((adapt.sore ?? []).flatMap((a) => AREA_MUSCLES[a]))

/**
 * ท่านี้หนักกับส่วนที่ปวดเมื่อยหรือไม่
 * หลังเป็นส่วนเดียวที่นับแม้เป็นมัดที่ช่วยออกแรง เพราะเดดลิฟต์และสควอทบาร์เบลใช้หลังรับน้ำหนักทั้งหมด
 */
const strains = (e: Exercise, sore: ReadonlySet<Muscle>) =>
  e.muscles.some((m) => sore.has(m)) || (sore.has('back') && e.loadable === true && (e.also?.includes('back') === true || (e.pattern === 'squat' && e.traits?.includes('heavy') === true)))

/** ข้อจำกัดของวันนี้ ท่าที่เสนอแทนระหว่างฝึกต้องไม่ใช้อุปกรณ์ที่ไม่มีและไม่ลงส่วนที่ปวดเมื่อยเหมือนกัน */
export function fitToday(fit: Fit, adapt: Adapt | undefined): Fit {
  if (!isAdapted(adapt)) return fit
  const sore = soreMuscles(adapt)
  const skip = EXERCISES.filter((e) => strains(e, sore)).map((e) => e.id)
  return { ...fit, equipment: adapt.bodyweight ? NO_GEAR : fit.equipment, excluded: new Set([...fit.excluded, ...skip]) }
}

function freeVersion(e: Exercise, fit: Fit, level: Level, used: ReadonlySet<string>, sore: ReadonlySet<Muscle>): Exercise | undefined {
  // ผู้ที่ต้องเลือกแบบเบาก่อนได้ท่าเบา และไม่ยากกว่าท่าเดิมในแผน
  const easy = needsEasy(fit.permit)
  const cap = easy ? (Math.min(level, e.level) as Level) : level
  const gentle = easy ? 3 : cap > 1 ? -4 : -1
  const score = (x: Exercise) => (x.pattern === e.pattern ? 10 : 0) - Math.abs(x.level - cap) * 2 + (x.gentle ? gentle : 0)
  return alternatives(e.id, { ...fit, equipment: NO_GEAR }, cap)
    .filter((x) => !used.has(x.id) && !strains(x, sore))
    .map((x, i) => ({ x, i, s: score(x) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)[0]?.x
}

/** ท่าน้ำหนักตัวใช้จำนวนครั้งที่สูงกว่าท่าที่ถือน้ำหนักหนัก และพักสั้นลงได้ */
function withoutLoad(item: Item, e: Exercise, x: Exercise): Item {
  const next = retarget(item, x.id)
  if (!e.loadable || x.loadable || !next.reps) return next
  return { ...next, reps: next.reps[1] < 12 && !x.perSide ? [8, 12] : next.reps[1] < 8 ? [6, 10] : next.reps, rest: Math.min(next.rest, 75) }
}

/** เลือกท่าต้นรายการก่อน ท่าละไม่เกินสองเซ็ต แล้วจึงเติมเซ็ตกลับถ้ายังมีเวลา */
function fitItems(items: readonly Item[], budget: number): Item[] {
  let left = budget
  const kept: { item: Item; most: number }[] = []
  for (const i of items) {
    const two = { ...i, sets: Math.min(2, i.sets) }
    const one = { ...i, sets: 1 }
    const pick = itemSeconds(two) <= left ? two : kept.length < 2 && itemSeconds(one) <= left ? one : null
    if (!pick) continue
    kept.push({ item: pick, most: i.sets })
    left -= itemSeconds(pick)
  }
  for (let grew = true; grew; ) {
    grew = false
    for (const k of kept) {
      if (k.item.sets >= k.most) continue
      const more = { ...k.item, sets: k.item.sets + 1 }
      const extra = itemSeconds(more) - itemSeconds(k.item)
      if (extra > left) continue
      k.item = more
      left -= extra
      grew = true
    }
  }
  return kept.map((k) => k.item)
}

function shorterCardio(c: CardioPlan, minutes: number): CardioPlan {
  if (minutes >= c.minutes) return c
  if (!c.rounds) return { ...c, minutes, vigorousMinutes: Math.min(c.vigorousMinutes, minutes) }
  const { hard, easy } = c.rounds
  const count = Math.max(1, Math.floor((c.rounds.count * minutes) / c.minutes))
  if (count * (hard + easy) <= minutes) return { ...c, minutes, rounds: { count, hard, easy }, vigorousMinutes: count * hard }
  return easyCardio({ ...c, minutes }, 'moderate')
}

function easyCardio(c: CardioPlan, intensity: 'light' | 'moderate'): CardioPlan {
  const { rounds: _drop, ...rest } = c
  return { ...rest, kind: 'steady', modality: rest.modality === 'jog' ? 'walk' : rest.modality, intensity, vigorousMinutes: 0 }
}

const secondsOf = (blocks: readonly Block[], type: Block['type']) => blocks.reduce((t, b) => (b.type === type ? t + blockSeconds(b) : t), 0)

/** ย่อให้จบในเวลาที่มี อบอุ่นร่างกายอย่างน้อย 5 นาทีเสมอ */
function fitTime(blocks: readonly Block[], minutes: number): Block[] {
  const limit = minutes * 60
  if (blocks.reduce((t, b) => t + blockSeconds(b), 0) <= limit) return [...blocks]

  const warm0 = secondsOf(blocks, 'warmup')
  const warmCut = Math.max(0, warm0 - (minutes >= 45 ? Math.max(WARM_LEAST, 480) : WARM_LEAST))
  const coolMost = minutes <= 20 ? 120 : minutes <= 30 ? 180 : 300
  const edges = blocks.map((b): Block => {
    if (b.type === 'warmup') return { ...b, items: b.items.map((i, k) => (k === 0 && i.seconds !== undefined ? { ...i, seconds: Math.max(40, i.seconds - warmCut) } : i)) }
    if (b.type === 'cooldown') return { ...b, items: fitItems(b.items, coolMost) }
    return b
  })
  const main = limit - secondsOf(edges, 'warmup') - secondsOf(edges, 'cooldown')
  const [balance, strength, cardio] = [secondsOf(blocks, 'balance'), secondsOf(blocks, 'strength'), secondsOf(blocks, 'cardio')]
  const all = balance + strength + cardio
  if (all <= main) return edges

  // คนที่ต้องฝึกทรงตัวต้องได้ฝึกอย่างน้อยหนึ่งเซ็ตเสมอ
  const steady = Math.min(balance, ONE_BALANCE)
  const share = Math.floor(Math.min((main * cardio) / all, main - steady) / 60)
  // คาร์ดิโอสั้นกว่า 5 นาทีแทบไม่มีประโยชน์ เอาเวลาไปให้ท่าฝึกดีกว่า
  const cardioMinutes = strength > 0 && share < CARDIO_LEAST ? 0 : Math.max(CARDIO_LEAST, share)
  const rest = main - (cardio > 0 ? cardioMinutes * 60 : 0)
  const balanceItems = edges.flatMap((b) => (b.type === 'balance' ? fitItems(b.items, strength > 0 ? Math.max(steady, (rest * balance) / (balance + strength)) : rest) : []))
  const left = rest - balanceItems.reduce((t, i) => t + itemSeconds(i), 0)
  return edges.flatMap((b): Block[] => {
    if (b.type === 'cardio') return cardioMinutes > 0 ? [{ ...b, cardio: shorterCardio(b.cardio, cardioMinutes) }] : []
    if (b.type === 'balance') return [{ ...b, items: balanceItems }]
    if (b.type === 'strength') return [{ ...b, items: fitItems(b.items, left) }]
    return [b]
  })
}

/** ชื่อการฝึกต้องตรงกับสิ่งที่เหลืออยู่ */
function titleOf(s: Session, blocks: readonly Block[]): string {
  const has = (list: readonly Block[], type: Block['type']) => list.some((b) => b.type === type)
  const cardio = has(blocks, 'cardio')
  if (has(blocks, 'strength') || !has(s.blocks, 'strength')) return cardio ? s.title : s.title.replace(/ ?และคาร์ดิโอ$/, '')
  return has(blocks, 'balance') ? `ทรงตัว${cardio ? 'และคาร์ดิโอ' : ''}` : cardio ? 'คาร์ดิโอ' : s.title
}

export const isAdapted = (a: Adapt | undefined): a is Adapt => a !== undefined && (a.minutes !== undefined || a.bodyweight === true || (a.sore?.length ?? 0) > 0)

export function adaptSession(s: Session, adapt: Adapt, fit: Fit, level: Level): Adapted {
  const sore = soreMuscles(adapt)
  const cap = levelCap(level, fit.permit)
  const changes: AdaptChange[] = []
  const planned = new Map<string, number>()
  const used = new Set(s.blocks.flatMap((b) => (b.type === 'cardio' ? [] : b.items.map((i) => i.exerciseId))))

  const chosen = s.blocks.map((b): Block => {
    if (b.type === 'cardio') {
      const gym = adapt.bodyweight && b.cardio.modality !== 'walk' && b.cardio.modality !== 'jog'
      const cardio: CardioPlan = gym ? { ...b.cardio, modality: 'walk' } : b.cardio
      return { ...b, cardio: sore.has('quads') ? easyCardio(cardio, 'light') : cardio }
    }
    if (b.type !== 'strength') return b
    const items = b.items.flatMap((i): Item[] => {
      const e = getExercise(i.exerciseId)
      if (strains(e, sore)) {
        changes.push({ from: e.id, to: null, why: 'sore' })
        return []
      }
      if (!adapt.bodyweight || isFree(e)) {
        planned.set(e.id, i.sets)
        return [i]
      }
      const x = freeVersion(e, fit, cap, used, sore)
      changes.push({ from: e.id, to: x?.id ?? null, why: 'gear' })
      if (!x) return []
      used.add(x.id)
      planned.set(x.id, i.sets)
      return [withoutLoad(i, e, x)]
    })
    return { ...b, items }
  })

  const fitted = fitTime(chosen, Math.min(adapt.minutes ?? s.minutes, s.minutes))
  const blocks = fitted
    .map((b): Block => (b.type === 'strength' ? { ...b, items: b.items.map((i) => ({ ...i, full: planned.get(i.exerciseId) ?? i.sets })) } : b))
    .filter((b) => b.type === 'cardio' || b.items.length > 0)

  const kept = new Map(blocks.flatMap((b) => (b.type === 'strength' ? b.items.map((i) => [i.exerciseId, i.sets] as const) : [])))
  let fewerSets = 0
  for (const [id, sets] of planned) {
    const now = kept.get(id)
    if (now !== undefined) fewerSets += sets - now
    else {
      const known = changes.find((c) => c.to === id)
      if (known) Object.assign(known, { to: null })
      else changes.push({ from: id, to: null, why: 'time' })
    }
  }

  const before = s.blocks.find((b) => b.type === 'cardio')?.cardio
  const after = blocks.find((b) => b.type === 'cardio')?.cardio
  const cardio = !before ? 'same' : !after ? 'cut' : after.intensity !== before.intensity || after.modality !== before.modality || after.kind !== before.kind ? 'changed' : after.minutes < before.minutes ? 'shorter' : 'same'
  return {
    session: {
      ...s,
      blocks,
      title: titleOf(s, blocks),
      minutes: Math.ceil(blocks.reduce((t, b) => t + blockSeconds(b), 0) / 60),
    },
    changes,
    fewerSets,
    cardio,
    shorter: (['warmup', 'balance', 'cooldown'] as const).filter((t) => secondsOf(blocks, t) < secondsOf(s.blocks, t)),
    empty: !blocks.some((b) => b.type === 'strength' || b.type === 'balance' || b.type === 'cardio'),
  }
}
