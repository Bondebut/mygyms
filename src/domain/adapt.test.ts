import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, anyGoal, anyProfile, anyUpTo, cleared, goalOf, permitOf, person } from '../testing/profiles'
import { adaptSession, fitToday, isAdapted } from './adapt'
import { getExercise } from './exercises'
import { buildProgram, itemSeconds, type Block, type CardioPlan, type Item, type Session } from './plan'
import { advise } from './progression'
import { SORE_AREAS, type Adapt, type Profile, type SessionLog } from './schema'
import { screen } from './screening'
import { fitFor, needsEasy, usable, type Fit } from './select'
import type { Level } from './types'

const itemsOf = (blocks: readonly Block[], ...types: Block['type'][]): Item[] => blocks.flatMap((b) => (b.type !== 'cardio' && types.includes(b.type) ? b.items : []))
const cardioOf = (s: Session): CardioPlan | undefined => s.blocks.find((b) => b.type === 'cardio')?.cardio
const seconds = (s: Session, type: Block['type']) => itemsOf(s.blocks, type).reduce((t, i) => t + itemSeconds(i), 0)
const RANK = { light: 0, moderate: 1, vigorous: 2 }

const anyAdapt: fc.Arbitrary<Adapt> = fc
  .record({
    minutes: fc.option(fc.constantFrom(15 as const, 20 as const, 30 as const, 45 as const, 60 as const), { nil: undefined }),
    bodyweight: fc.option(fc.constant(true as const), { nil: undefined }),
    sore: fc.option(fc.uniqueArray(fc.constantFrom(...SORE_AREAS), { minLength: 1, maxLength: 3 }), { nil: undefined }),
  })
  .map(({ minutes, bodyweight, sore }) => ({ ...(minutes ? { minutes } : {}), ...(bodyweight ? { bodyweight } : {}), ...(sore ? { sore } : {}) }))

async function forAny(test: (x: { s: Session; adapt: Adapt; fit: Fit; level: Level; profile: Profile }) => void) {
  let checked = 0
  await fc.assert(
    fc.property(anyProfile, anyGoal, anyUpTo, anyAdapt, fc.nat(), (profile, goal, upTo, adapt, pick) => {
      const permit = screen({ profile, clearance: upTo && cleared(profile, upTo).clearance, holdSince: null, today: TODAY })
      if (permit.status !== 'ok') return
      const program = buildProgram({ profile, permit, goal })
      const all = program.weeks.flatMap((w) => w.sessions)
      const s = all[pick % all.length] as Session
      checked++
      test({ s, adapt, fit: fitFor(profile, permit), level: program.level, profile })
    }),
    { numRuns: 1500 },
  )
  expect(checked).toBeGreaterThan(300)
}

describe('การฝึกที่ปรับเฉพาะวัน', () => {
  it('ไม่เกินเวลาที่เลือก และไม่ยาวกว่าแผน', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session } = adaptSession(s, adapt, fit, level)
      expect(session.minutes).toBeLessThanOrEqual(Math.min(s.minutes, adapt.minutes ?? s.minutes))
    })
  })
  it('ทุกท่ายังผ่านกฎสุขภาพ และไม่ใช้อุปกรณ์เมื่อบอกว่าไม่มี', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session, changes } = adaptSession(s, adapt, fit, level)
      const now = fitToday(fit, adapt)
      for (const i of itemsOf(session.blocks, 'warmup', 'strength', 'balance', 'cooldown')) {
        expect(usable(getExercise(i.exerciseId), { ...now, excluded: fit.excluded }, 3), i.exerciseId).toBe(true)
      }
      for (const c of changes) if (c.to) expect(usable(getExercise(c.to), now, 3), c.to).toBe(true)
      const m = cardioOf(session)?.modality
      if (adapt.bodyweight && m) expect(['walk', 'jog']).toContain(m)
    })
  })
  it('ไม่มีท่าที่ใช้ส่วนที่ปวดเมื่อยเป็นหลัก', async () => {
    const parts = { legs: ['quads', 'hamstrings', 'glutes', 'calves'], chest: ['chest'], back: ['back'], shoulders: ['shoulders'], arms: ['biceps', 'triceps'], core: ['core'] } as const
    await forAny(({ s, adapt, fit, level }) => {
      const sore = new Set<string>((adapt.sore ?? []).flatMap((a) => parts[a]))
      const { session } = adaptSession(s, adapt, fit, level)
      for (const i of itemsOf(session.blocks, 'strength')) expect(getExercise(i.exerciseId).muscles.filter((m) => sore.has(m)), i.exerciseId).toEqual([])
      if (adapt.sore?.includes('legs')) expect(cardioOf(session)?.intensity ?? 'light').toBe('light')
    })
  })
  it('อบอุ่นร่างกายอย่างน้อย 5 นาทีเสมอ และยังมีช่วงผ่อนแรง', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session } = adaptSession(s, adapt, fit, level)
      expect(session.blocks[0]?.type).toBe('warmup')
      expect(seconds(session, 'warmup')).toBeGreaterThanOrEqual(Math.min(300, seconds(s, 'warmup')))
      expect(session.blocks.at(-1)?.type).toBe('cooldown')
    })
  })
  it('ไม่มีท่าซ้ำ เซ็ตไม่เพิ่ม และคาร์ดิโอไม่หนักหรือนานกว่าแผน', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session } = adaptSession(s, adapt, fit, level)
      const lifts = itemsOf(session.blocks, 'strength', 'balance')
      expect(new Set(lifts.map((i) => i.exerciseId)).size).toBe(lifts.length)
      for (const i of itemsOf(session.blocks, 'strength')) expect(i.sets).toBeLessThanOrEqual(i.full ?? 0)
      const total = (x: Session) => itemsOf(x.blocks, 'strength', 'balance').reduce((t, i) => t + i.sets, 0)
      expect(total(session)).toBeLessThanOrEqual(total(s))
      const [a, b] = [cardioOf(s), cardioOf(session)]
      if (b) {
        expect(a).toBeDefined()
        expect(b.minutes).toBeLessThanOrEqual(a?.minutes ?? 0)
        expect(b.vigorousMinutes).toBeLessThanOrEqual(a?.vigorousMinutes ?? 0)
        expect(RANK[b.intensity]).toBeLessThanOrEqual(RANK[a?.intensity ?? 'light'])
        if (b.rounds) expect(b.rounds.count * (b.rounds.hard + b.rounds.easy)).toBeLessThanOrEqual(Math.max(b.minutes, (a?.rounds?.count ?? 0) * ((a?.rounds?.hard ?? 0) + (a?.rounds?.easy ?? 0))))
      }
    })
  })
  it('รายการที่บอกว่าเปลี่ยนตรงกับที่เปลี่ยนจริง', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session, changes, fewerSets } = adaptSession(s, adapt, fit, level)
      const before = itemsOf(s.blocks, 'strength').map((i) => i.exerciseId)
      const after = itemsOf(session.blocks, 'strength').map((i) => i.exerciseId)
      const gone = new Map(changes.map((c) => [c.from, c.to]))
      expect(before.flatMap((id) => (gone.has(id) ? (gone.get(id) ?? []) : id))).toEqual(after)
      expect(fewerSets).toBeGreaterThanOrEqual(0)
    })
  })
  it('ปวดหลังแล้วไม่มีเดดลิฟต์ที่ถือน้ำหนักหรือสควอทบาร์เบล เพราะหลังต้องรับน้ำหนัก', async () => {
    await forAny(({ s, fit, level }) => {
      const { session } = adaptSession(s, { sore: ['back'] }, fit, level)
      for (const i of itemsOf(session.blocks, 'strength')) {
        const e = getExercise(i.exerciseId)
        expect(e.loadable === true && (e.also?.includes('back') === true || i.exerciseId === 'barbell-back-squat'), i.exerciseId).toBe(false)
      }
    })
  })
  it('ผู้ที่ต้องเลือกแบบเบาก่อนไม่ได้ท่าแทนที่ยากกว่าท่าในแผน', async () => {
    let seen = 0
    await forAny(({ s, fit, level }) => {
      if (!needsEasy(fit.permit)) return
      for (const c of adaptSession(s, { bodyweight: true }, fit, level).changes) {
        if (!c.to) continue
        seen++
        expect(getExercise(c.to).level, `${c.from} เป็น ${c.to}`).toBeLessThanOrEqual(getExercise(c.from).level)
      }
    })
    expect(seen).toBeGreaterThan(20)
  })
  it('ชื่อการฝึกตรงกับสิ่งที่เหลือ และบอกครบว่าช่วงไหนสั้นลง', async () => {
    await forAny(({ s, adapt, fit, level }) => {
      const { session, cardio, shorter, empty } = adaptSession(s, adapt, fit, level)
      const has = (t: Block['type']) => session.blocks.some((b) => b.type === t)
      if (!empty) {
        expect(session.title.includes('คาร์ดิโอ')).toBe(has('cardio'))
        if (!has('strength') && itemsOf(s.blocks, 'strength').length) expect(session.title).toMatch(/^(ทรงตัว|คาร์ดิโอ)/)
      }
      for (const t of ['warmup', 'balance', 'cooldown'] as const) expect(shorter.includes(t), t).toBe(seconds(session, t) < seconds(s, t))
      const [a, b] = [cardioOf(s), cardioOf(session)]
      expect(cardio === 'cut').toBe(a !== undefined && b === undefined)
      if (a && b) expect(cardio === 'changed').toBe(a.intensity !== b.intensity || a.modality !== b.modality || a.kind !== b.kind)
      if (cardio === 'same') expect(b?.minutes).toBe(a?.minutes)
    })
  })
  it('ผู้ที่ต้องฝึกทรงตัวยังได้ฝึกทรงตัวแม้เวลาน้อย', async () => {
    await forAny(({ s, fit, level }) => {
      if (!itemsOf(s.blocks, 'balance').length) return
      expect(itemsOf(adaptSession(s, { minutes: 15 }, fit, level).session.blocks, 'balance').length).toBeGreaterThan(0)
    })
  })
})

describe('ตัวอย่างการปรับ', () => {
  const gym = person({ fitness: REGULAR, setup: { equipment: ['dumbbell', 'barbell', 'bench', 'machine', 'pullupBar'], minutes: 60, days: [1, 3, 5] } })
  const permit = permitOf(gym)
  const program = buildProgram({ profile: gym, permit, goal: goalOf('muscle') })
  const s = program.weeks[0]?.sessions[0] as Session
  const fit = fitFor(gym, permit)

  it('ค่าว่างไม่นับว่าปรับ และได้แผนเดิม', () => {
    expect(isAdapted({})).toBe(false)
    expect(isAdapted({ sore: [] })).toBe(false)
    expect(isAdapted({ minutes: 20 })).toBe(true)
    const same = adaptSession(s, {}, fit, program.level)
    expect(same.changes).toEqual([])
    expect(same.session.minutes).toBe(s.minutes)
  })
  it('เหลือ 20 นาทียังได้ฝึกอย่างน้อยสองท่า', () => {
    const { session } = adaptSession(s, { minutes: 20 }, fit, program.level)
    expect(itemsOf(session.blocks, 'strength').length).toBeGreaterThanOrEqual(2)
    expect(session.minutes).toBeGreaterThanOrEqual(15)
  })
  it('ไม่มีอุปกรณ์ได้ท่าน้ำหนักตัวที่จำนวนครั้งไม่ต่ำ', () => {
    const { session, changes } = adaptSession(s, { bodyweight: true }, fit, program.level)
    expect(changes.some((c) => c.why === 'gear' && c.to)).toBe(true)
    for (const i of itemsOf(session.blocks, 'strength')) if (i.reps) expect(i.reps[1]).toBeGreaterThanOrEqual(8)
  })
  it('ปวดทุกส่วนแล้วไม่เหลืออะไรให้ฝึก', () => {
    expect(adaptSession(s, { sore: [...SORE_AREAS] }, fit, program.level).empty).toBe(true)
  })
  it('ทำครบแบบย่อสองครั้งยังไม่ถูกเร่งให้เพิ่มน้ำหนัก แต่ทำครบตามแผนจึงเพิ่ม', () => {
    const item = itemsOf(s.blocks, 'strength').find((i) => i.sets === 3 && i.reps) as Item
    const log = (sets: number, planned: number, on: string): SessionLog => ({
      id: on, sessionId: s.id, week: 1, title: 'x', startedAt: `${on}T03:00:00.000Z`, minutes: 20, light: false,
      entries: [{ exerciseId: item.exerciseId, target: item.reps, planned, sets: Array.from({ length: sets }, () => ({ reps: item.reps?.[1] ?? 0, kg: 20 })) }],
    })
    const ask = (logs: SessionLog[]) => advise({ item, logs, fit, today: TODAY, light: false }).kind
    expect(ask([log(2, 3, '2026-12-20'), log(2, 3, '2026-12-22')])).toBe('keep')
    expect(ask([log(3, 3, '2026-12-20'), log(3, 3, '2026-12-22')])).toBe('up')
  })
})
