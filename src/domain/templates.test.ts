import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, anyProfile, anyUpTo, cleared, goalOf, permitOf, person } from '../testing/profiles'
import { daysBetween } from './dates'
import { EXERCISES, getExercise } from './exercises'
import { buildProgram, checkTemplate, clashes, layoutTemplate, sessionDate, tooSoon, type Block } from './plan'
import { goalSchema, type Profile } from './schema'
import { screen } from './screening'
import { fitFor, usable } from './select'
import { TEMPLATES, TEMPLATE_BY_ID, type PlanTemplate } from './templates'
import { EQUIPMENT } from './types'

const itemsOf = (blocks: Block[]) => blocks.flatMap((b) => (b.type === 'cardio' ? [] : b.items))
const using = (p: Profile, t: PlanTemplate, days: readonly number[] = t.suggested): Profile => ({ ...p, setup: { ...p.setup, days: [...days], minutes: t.minutes, ...(t.modality ? { modality: t.modality } : {}) } })
const goalFor = (t: PlanTemplate) => ({ ...goalOf(t.goal, t.weeks), template: t.id })

describe('รายการแผนสำเร็จรูป', () => {
  it('อ้างถึงท่าที่มีจริง กลุ่มถูกต้อง และไม่มีรหัสซ้ำ', () => {
    const ids = new Set(EXERCISES.map((e) => e.id))
    expect(TEMPLATE_BY_ID.size).toBe(TEMPLATES.length)
    for (const t of TEMPLATES) {
      expect(goalSchema.safeParse(goalFor(t)).success, t.id).toBe(true)
      for (const d of t.days) {
        expect(clashes(d.focus, d.focus) ? d.moves.length : 0, `${t.id} ${d.name}`).toBe(d.moves.length)
        for (const [, ...moves] of d.moves) for (const id of moves) expect(ids.has(id), `${t.id}:${id}`).toBe(true)
        expect(new Set(d.moves.map((m) => m[1])).size, `${t.id} ${d.name}`).toBe(d.moves.length)
      }
    }
  })
  it('วันที่แนะนำวางได้ตามลำดับที่ออกแบบไว้ และเว้นให้กล้ามเนื้อได้พัก', () => {
    for (const t of TEMPLATES) expect(layoutTemplate(t, t.suggested)?.map((d) => d.plan.name), t.id).toEqual(t.days.map((d) => d.name))
  })
  it('เริ่มแผนกลางสัปดาห์ การฝึกครั้งแรกยังเป็นวันแรกของแผน', () => {
    for (const t of TEMPLATES)
      for (const start of t.suggested) {
        const first = layoutTemplate(t, t.suggested, start)?.[0]
        expect(first?.day, t.id).toBe(start)
        expect(first?.focus, t.id).toBe(t.days[0]?.focus)
      }
  })
  it('คนที่มีอุปกรณ์ครบและพื้นฐานตรง ได้ท่าตามที่ออกแบบไว้ทุกท่า', () => {
    for (const t of TEMPLATES) {
      const p = person({ body: { weightKg: 68 }, fitness: { ...REGULAR }, setup: { equipment: [...t.needs] } })
      const fit = checkTemplate(t, p, permitOf(p))
      expect(fit.ok, `${t.id} ${fit.why}`).toBe(true)
      expect(fit.changes.filter((c) => c.reason === 'gear' || c.reason === 'health'), t.id).toEqual([])
    }
  })
})

describe('แผนที่ได้จากแผนสำเร็จรูป', () => {
  it('ผ่านกฎความปลอดภัยชุดเดียวกัน ไม่ว่าใครเลือกแผนไหนและวันไหน', async () => {
    let checked = 0
    await fc.assert(
      fc.property(anyProfile, fc.constantFrom(...TEMPLATES), anyUpTo, (base, t, upTo) => {
        // ครึ่งหนึ่งใช้วันของผู้ใช้เอง ซึ่งอาจไม่ตรงกับแผน
        const profile = base.setup.days.length === t.days.length ? using(base, t, base.setup.days) : using(base, t)
        const permit = screen({ profile, clearance: upTo && cleared(profile, upTo).clearance, holdSince: null, today: TODAY })
        if (permit.status !== 'ok' || !checkTemplate(t, profile, permit).ok) return
        checked++
        const program = buildProgram({ profile, permit, goal: goalFor(t) })
        const fit = fitFor(profile, permit)
        const sessions = program.weeks.flatMap((w) => w.sessions).map((s) => ({ s, on: sessionDate(s, TODAY) })).toSorted((a, b) => a.on.localeCompare(b.on))
        for (const [i, { s, on }] of sessions.entries()) {
          expect(s.minutes, `${t.id} ${s.id}`).toBeLessThanOrEqual(profile.setup.minutes)
          expect(s.minutes, `${t.id} ${s.id}`).toBeGreaterThanOrEqual(12)
          expect(s.blocks[0]?.type).toBe('warmup')
          expect(s.blocks.at(-1)?.type).toBe('cooldown')
          if (permit.needsBalance) expect(s.blocks.some((b) => b.type === 'balance' && b.items.length > 0)).toBe(true)
          const ids = itemsOf(s.blocks).map((x) => x.exerciseId)
          expect(new Set(ids).size, ids.join(',')).toBe(ids.length)
          for (const id of ids) expect(usable(getExercise(id), fit, 3), `${t.id} ${id}`).toBe(true)
          for (const b of s.blocks) if (b.type === 'cardio' && b.cardio.modality === 'jog') expect(permit.banned.has('impact')).toBe(false)
          const next = sessions[i + 1]
          if (next && daysBetween(on, next.on) < 2) expect(clashes(s.focus, next.s.focus), t.id).toBe(false)
        }
      }),
      { numRuns: 500 },
    )
    expect(checked).toBeGreaterThan(80)
  })
  it('ดัน ดึง ขา ฝึกติดกันหกวันได้โดยไม่ใช้มัดเดิมในวันถัดไป แม้อุปกรณ์ไม่ครบ', () => {
    const t = TEMPLATE_BY_ID.get('push-pull-legs') as PlanTemplate
    for (const equipment of [[...t.needs], ['dumbbell' as const], ['band' as const], [...EQUIPMENT]]) {
      const p = using(person({ fitness: REGULAR, setup: { equipment } }), t)
      const permit = permitOf(p)
      if (!checkTemplate(t, p, permit).ok) continue
      const week = buildProgram({ profile: p, permit, goal: goalFor(t) }).weeks[9]
      for (const [i, s] of (week?.sessions ?? []).entries()) {
        const next = week?.sessions[i + 1]
        if (next) expect(tooSoon(next, itemsOf(s.blocks).map((x) => x.exerciseId)), `${equipment.join('+')} ${s.title}`).toEqual([])
      }
    }
  })
  it('ใช้ชื่อวันและลำดับท่าตามแผน และบอกที่มาของแผน', () => {
    const t = TEMPLATE_BY_ID.get('dumbbell-3') as PlanTemplate
    const p = using(person({ fitness: REGULAR, setup: { equipment: ['dumbbell'] } }), t)
    const program = buildProgram({ profile: p, permit: permitOf(p), goal: goalFor(t) })
    expect(program.template?.id).toBe('dumbbell-3')
    expect(program.why[0]?.id).toBe('template')
    expect(program.weeks[0]?.sessions.map((s) => s.title)).toEqual(['ทั้งตัว 1', 'ทั้งตัว 2', 'ทั้งตัว 3'])
    const first = program.weeks[0]?.sessions[0]?.blocks.find((b) => b.type === 'strength')
    expect(first?.type === 'strength' && first.items.slice(0, 4).map((i) => i.exerciseId)).toEqual(['goblet-squat', 'db-floor-press', 'one-arm-row', 'db-rdl'])
  })
  it('เปลี่ยนวันจนวางแผนเดิมไม่ได้ แอปจัดแผนตามเป้าหมายเดิมให้และบอกเหตุผล', () => {
    const t = TEMPLATE_BY_ID.get('dumbbell-3') as PlanTemplate
    for (const days of [[1, 4], [1, 2, 3]]) {
      const p = using(person({ fitness: REGULAR, setup: { equipment: ['dumbbell'] } }), t, days)
      const program = buildProgram({ profile: p, permit: permitOf(p), goal: goalFor(t) })
      expect(program.template).toBeUndefined()
      expect(program.why[0]?.id).toBe('templateDays')
    }
  })
  it('แผนสำเร็จรูปที่ไม่รู้จักในไฟล์สำรองไม่ทำให้แอปพัง', () => {
    const p = person()
    expect(() => buildProgram({ profile: p, permit: permitOf(p), goal: { ...goalOf('health'), template: 'ไม่มีจริง' } })).not.toThrow()
  })
})

describe('คำแนะนำก่อนใช้แผนสำเร็จรูป', () => {
  const by = (id: string) => TEMPLATE_BY_ID.get(id) as PlanTemplate
  it('มือใหม่ยังเลือกแผนหนักไม่ได้ และคนที่ห้ามตั้งเป้าลดน้ำหนักเลือกแผนลดน้ำหนักไม่ได้', () => {
    const p = person()
    expect(checkTemplate(by('push-pull-legs'), p, permitOf(p)).ok).toBe(false)
    expect(checkTemplate(by('upper-lower-4'), p, permitOf(p)).ok).toBe(false)
    expect(checkTemplate(by('lose-4'), p, permitOf(p)).ok).toBe(false)
    expect(checkTemplate(by('home-start'), p, permitOf(p)).ok).toBe(true)
  })
  it('ผู้สูงอายุไม่ได้แผนหนัก แม้ฝึกมานาน', () => {
    const p = person({ body: { birthYear: 1955 }, fitness: REGULAR, setup: { equipment: [...EQUIPMENT] } })
    expect(checkTemplate(by('barbell-3'), p, permitOf(p)).ok).toBe(false)
    expect(checkTemplate(by('balance-3'), p, permitOf(p)).ok).toBe(true)
  })
  it('บอกว่าท่าไหนถูกเปลี่ยนและเพราะอะไร', () => {
    const p = person({ fitness: { limitations: [{ part: 'knee', now: true }] }, setup: { equipment: [] } })
    const { ok, changes } = checkTemplate(by('dumbbell-3'), p, permitOf(p))
    expect(ok).toBe(true)
    expect(changes.find((c) => c.from === 'one-arm-row')?.reason).toBe('gear')
    expect(changes.find((c) => c.from === 'split-squat')?.reason).toBe('health')
    const q = person({ setup: { equipment: ['dumbbell'] } })
    expect(checkTemplate(by('dumbbell-3'), q, permitOf(q)).changes.find((c) => c.from === 'goblet-squat')).toEqual({ from: 'goblet-squat', to: 'bodyweight-squat', reason: 'level' })
  })
})
