import * as fc from 'fast-check'
import {
  CONDITIONS, FALLS, GOALS, MEDS, MODALITIES, SYMPTOMS, URGENT_SIGNS, profileSchema,
  type Clearance, type Goal, type Profile,
} from '../domain/schema'
import { healthFacts, screen, type Permit, type Screening } from '../domain/screening'
import { EQUIPMENT, LIMITATIONS } from '../domain/types'

export const TODAY = '2026-12-25'

export interface Tweak {
  body?: Partial<Profile['body']>
  health?: Partial<Profile['health']>
  fitness?: Partial<Profile['fitness']>
  setup?: Partial<Profile['setup']>
}

/** ผู้ใหญ่สุขภาพดีอายุ 36 ที่ยังไม่เคยฝึก */
export function person(t: Tweak = {}): Profile {
  return profileSchema.parse({
    body: { birthYear: 1990, sex: 'female', heightCm: 162, weightKg: 60, ...t.body },
    health: { urgent: [], symptoms: [], conditions: [], meds: [], maternity: 'none', falls: [], floorOk: true, answeredOn: TODAY, ...t.health },
    fitness: { activeDays: 1, activeMinutes: 20, threeMonths: false, strength: 'none', limitations: [], ...t.fitness },
    setup: { equipment: [], modality: 'walk', days: [1, 3, 5], minutes: 45, ...t.setup },
  })
}
export const REGULAR = { activeDays: 4, activeMinutes: 40, threeMonths: true, strength: 'regular' } as const

export const check = (p: Profile, extra: Partial<Parameters<typeof screen>[0]> = {}): Screening => screen({ profile: p, clearance: null, holdSince: null, today: TODAY, ...extra })

/** แพทย์อนุญาตโดยรู้เรื่องสุขภาพของคนนี้ครบ */
export const cleared = (p: Profile, upTo: Clearance['upTo'], on = TODAY): { clearance: Clearance } => ({ clearance: { on, upTo, covers: healthFacts(p) } })

export function permitOf(p: Profile, extra: Partial<Parameters<typeof screen>[0]> = {}): Permit {
  const s = check(p, extra)
  if (s.status !== 'ok') throw new Error(`ไม่ผ่านคัดกรอง: ${s.reasons.map((r) => r.id).join(',')}`)
  return s
}

export const goalOf = (type: Goal['type'], weeks: Goal['weeks'] = 12, outcome?: Goal['outcome']): Goal => ({ type, weeks, startOn: TODAY, ...(outcome ? { outcome } : {}) })

const some = <T,>(list: readonly T[], maxLength = 3) => fc.uniqueArray(fc.constantFrom(...list), { maxLength })

const none = <T,>(): fc.Arbitrary<T[]> => fc.constant([])

export const anyBody: fc.Arbitrary<Profile['body']> = fc
  .record({
    birthYear: fc.integer({ min: 1928, max: 2006 }),
    sex: fc.constantFrom('male' as const, 'female' as const, 'unspecified' as const),
    heightCm: fc.integer({ min: 140, max: 200 }),
    weightKg: fc.integer({ min: 38, max: 160 }),
    bp: fc.option(fc.record({ sys: fc.integer({ min: 100, max: 200 }), dia: fc.integer({ min: 50, max: 99 }) }), { nil: undefined }),
    restingHr: fc.option(fc.integer({ min: 45, max: 130 }), { nil: undefined }),
  })
  .map(({ bp, restingHr, ...b }) => ({ ...b, ...(bp ? { bp } : {}), ...(restingHr ? { restingHr } : {}) }))

export const anySetup: fc.Arbitrary<Profile['setup']> = fc.record({
  equipment: some(EQUIPMENT, EQUIPMENT.length),
  modality: fc.constantFrom(...MODALITIES),
  days: fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 2, maxLength: 6 }),
  minutes: fc.constantFrom(20 as const, 30 as const, 45 as const, 60 as const, 75 as const),
})

export const anyFitness: fc.Arbitrary<Profile['fitness']> = fc.record({
  activeDays: fc.integer({ min: 0, max: 7 }),
  activeMinutes: fc.integer({ min: 0, max: 120 }),
  threeMonths: fc.boolean(),
  strength: fc.constantFrom('none' as const, 'some' as const, 'regular' as const),
  limitations: fc.uniqueArray(fc.record({ part: fc.constantFrom(...LIMITATIONS), now: fc.boolean() }), { selector: (l) => l.part, maxLength: 3 }),
})

export const anyProfile: fc.Arbitrary<Profile> = fc.record({
  body: anyBody,
  health: fc.record({
    urgent: fc.oneof({ weight: 9, arbitrary: none<Profile['health']['urgent'][number]>() }, { weight: 1, arbitrary: some(URGENT_SIGNS, 1) }),
    symptoms: fc.oneof({ weight: 4, arbitrary: none<Profile['health']['symptoms'][number]>() }, { weight: 1, arbitrary: some(SYMPTOMS) }),
    conditions: fc.oneof({ weight: 2, arbitrary: none<Profile['health']['conditions'][number]>() }, { weight: 3, arbitrary: some(CONDITIONS) }),
    meds: some(MEDS, 2),
    maternity: fc.oneof({ weight: 6, arbitrary: fc.constant('none' as const) }, { weight: 1, arbitrary: fc.constant('pregnant' as const) }, { weight: 1, arbitrary: fc.constant('postpartum' as const) }),
    falls: fc.oneof({ weight: 3, arbitrary: none<Profile['health']['falls'][number]>() }, { weight: 1, arbitrary: some(FALLS) }),
    floorOk: fc.boolean(),
    answeredOn: fc.constant(TODAY),
  }),
  fitness: anyFitness,
  setup: anySetup,
})

export const anyGoal: fc.Arbitrary<Goal> = fc.record({
  type: fc.constantFrom(...GOALS),
  weeks: fc.constantFrom(8 as const, 12 as const, 16 as const, 24 as const),
  startOn: fc.constant(TODAY),
})

export const anyUpTo = fc.option(fc.constantFrom('light' as const, 'moderate' as const, 'vigorous' as const), { nil: null })
