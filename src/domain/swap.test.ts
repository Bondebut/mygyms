import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { withSwap } from '../state/actions'
import { REGULAR, TODAY, anyGoal, anyProfile, anyUpTo, cleared, goalOf, permitOf, person } from '../testing/profiles'
import { getExercise } from './exercises'
import { buildProgram, checkTemplate, swapChoices, type Program, type Session } from './plan'
import { advise } from './progression'
import type { Goal, Profile, SessionLog } from './schema'
import { screen, type Permit } from './screening'
import { fitFor, needsEasy } from './select'
import { TEMPLATES } from './templates'
import type { Level } from './types'

const lifts = (s: Session) => s.blocks.flatMap((b) => (b.type === 'strength' ? b.items : []))
const idsOf = (s: Session) => lifts(s).map((i) => i.exerciseId)
const sessionsOf = (p: Program) => p.weeks.flatMap((w) => w.sessions)
const most = (p: Permit): Level => (p.ceiling === 'light' || p.maternity ? 1 : needsEasy(p) ? 2 : 3)

/** เลือกเปลี่ยนท่าหนึ่งแบบสุ่มจากที่หน้าแผนเสนอ แล้วจัดแผนใหม่ */
function swapOnce(x: { profile: Profile; permit: Permit; goal: Goal }, pick: number) {
  const before = buildProgram(x)
  const fit = fitFor(x.profile, x.permit)
  const all = sessionsOf(before).flatMap((s) => idsOf(s).flatMap((from) => swapChoices(from, { fit, level: before.level, taken: idsOf(s), focus: s.focus }).map((e) => ({ s, from, to: e.id }))))
  const chosen = all[pick % all.length]
  return chosen && { ...chosen, before, after: buildProgram({ ...x, swaps: withSwap({}, chosen.from, chosen.to) }) }
}

function verify(x: { profile: Profile; permit: Permit; goal: Goal }, pick: number): boolean {
  const r = swapOnce(x, pick)
  if (!r) return false
  const now = sessionsOf(r.after).find((s) => s.id === r.s.id) as Session
  const what = `${r.from} เป็น ${r.to} ใน ${r.s.id} (${idsOf(r.s).join(' ')}) ได้ (${idsOf(now).join(' ')})`
  expect(idsOf(now), what).toContain(r.to)
  expect(idsOf(now), what).not.toContain(r.from)
  expect(now.minutes, what).toBeLessThanOrEqual(x.profile.setup.minutes)
  expect(new Set(idsOf(now)).size, what).toBe(idsOf(now).length)
  expect(getExercise(r.to).level, what).toBeLessThanOrEqual(most(x.permit))
  for (const s of sessionsOf(r.after)) if (s.focus !== 'pull') expect(idsOf(s), `${what} ที่ ${s.id}`).not.toContain(r.from)
  return true
}

describe('เปลี่ยนท่าทั้งแผน', () => {
  it('ท่าใหม่เข้าแทนท่าเดิมจริงทุกครั้ง ไม่เกินเวลา และไม่เกินระดับที่ผลประเมินให้', async () => {
    let checked = 0
    await fc.assert(
      fc.property(anyProfile, anyGoal, anyUpTo, fc.nat(), (profile, goal, upTo, pick) => {
        const permit = screen({ profile, clearance: upTo && cleared(profile, upTo).clearance, holdSince: null, today: TODAY })
        if (permit.status === 'ok' && verify({ profile, permit, goal }, pick)) checked++
      }),
      { numRuns: 1000 },
    )
    expect(checked).toBeGreaterThan(200)
  })
  it('แผนสำเร็จรูปก็เช่นกัน และวันดึงไม่มีท่าที่ลงไหล่ต่อจากวันดัน', async () => {
    let checked = 0
    await fc.assert(
      fc.property(fc.constantFrom(...TEMPLATES), fc.constantFrom(30 as const, 45 as const, 60 as const), fc.nat(), (t, minutes, pick) => {
        const profile = person({ fitness: REGULAR, setup: { equipment: ['dumbbell', 'barbell', 'bench', 'machine', 'pullupBar', 'band'], minutes, days: [1, 2, 3, 4, 5, 6].slice(0, t.days.length) } })
        const permit = permitOf(profile)
        if (!checkTemplate(t, profile, permit).ok) return
        const goal = { ...goalOf(t.goal), template: t.id }
        if (!verify({ profile, permit, goal }, pick)) return
        checked++
        const r = swapOnce({ profile, permit, goal }, pick)
        for (const w of r?.after.weeks ?? []) for (const s of w.sessions) if (s.focus === 'pull') for (const id of idsOf(s)) expect(getExercise(id).muscles, id).not.toContain('shoulders')
      }),
      { numRuns: 400 },
    )
    expect(checked).toBeGreaterThan(150)
  })
  it('เปลี่ยนจากไฟล์สำรองหรือของเดิมที่เกินระดับไม่มีผล', () => {
    const old = person({ body: { birthYear: 1958 }, fitness: REGULAR, setup: { equipment: ['dumbbell', 'barbell', 'bench', 'machine'] } })
    const x = { profile: old, permit: permitOf(old), goal: goalOf('health') }
    const first = idsOf(sessionsOf(buildProgram(x))[0] as Session)
    const swaps = Object.fromEntries(first.map((id) => [id, 'barbell-deadlift']))
    expect(sessionsOf(buildProgram({ ...x, swaps })).flatMap(idsOf)).not.toContain('barbell-deadlift')
  })
  it('ทำท่าเดิมได้ครบแล้วก็ไม่ถูกชวนให้เลื่อนเกินระดับที่ผลประเมินให้', () => {
    const log = (on: string): SessionLog => ({
      id: on, sessionId: 'w1-d1', week: 1, title: 'x', startedAt: `${on}T03:00:00.000Z`, minutes: 20, light: false,
      entries: [{ exerciseId: 'knee-pushup', target: [8, 12], planned: 2, feel: 'right', sets: [{ reps: 12 }, { reps: 12 }] }],
    })
    const ask = (p: Profile, upTo?: 'light') => {
      const fit = fitFor(p, permitOf(p, upTo ? cleared(p, upTo) : {}))
      const a = advise({ item: { exerciseId: 'knee-pushup', reps: [8, 12] }, logs: [log('2026-12-20'), log('2026-12-22')], fit, today: TODAY, light: false })
      return 'to' in a ? a.to : null
    }
    expect(ask(person())).toBe('pushup')
    expect(ask(person({ health: { conditions: ['otherLimit'] } }), 'light')).toBeNull()
  })
})
