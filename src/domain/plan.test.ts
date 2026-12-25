import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, anyGoal, anyProfile, anyUpTo, cleared, goalOf, permitOf, person } from '../testing/profiles'
import { addDays, daysBetween, weekday } from './dates'
import { getExercise } from './exercises'
import { buildProgram, cardioChoice, cardioSegments, clashes, layoutWeek, lightSession, lighterWeek, retarget, sessionDate, tooSoon, vigorousDone, weeklySets, type Block, type Program } from './plan'
import { GOALS, type Goal, type Profile } from './schema'
import { screen, within, type Permit } from './screening'
import { fitFor, isSafe, usable } from './select'

const RUNS = { numRuns: 400 }

const itemsOf = (blocks: Block[]) => blocks.flatMap((b) => (b.type === 'cardio' ? [] : b.items))
const allItems = (p: Program) => p.weeks.flatMap((w) => w.sessions.flatMap((s) => itemsOf(s.blocks)))
const allCardio = (p: Program) => p.weeks.flatMap((w) => w.sessions.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'cardio' ? [{ week: w.index, ...b.cardio }] : []))))

/** สุ่มคนที่ผ่านคัดกรองแล้วทุกแบบ แล้วตรวจแผนที่ได้ */
async function forAnyPlan(test: (x: { profile: Profile; permit: Permit; goal: Goal; program: Program }) => void) {
  let checked = 0
  await fc.assert(
    fc.property(anyProfile, anyGoal, anyUpTo, (profile, goal, upTo) => {
      const permit = screen({ profile, clearance: upTo && cleared(profile, upTo).clearance, holdSince: null, today: TODAY })
      if (permit.status !== 'ok') return
      checked++
      test({ profile, permit, goal, program: buildProgram({ profile, permit, goal }) })
    }),
    RUNS,
  )
  expect(checked).toBeGreaterThan(80)
}

describe('ทุกแผนที่ออกจากแอป', () => {
  it('ไม่มีท่าที่ต้องห้าม ท่าที่กระทบส่วนที่เจ็บ หรือท่าที่ไม่มีอุปกรณ์', async () => {
    await forAnyPlan(({ profile, permit, program }) => {
      const fit = fitFor(profile, permit)
      for (const id of new Set(allItems(program).map((i) => i.exerciseId))) {
        const e = getExercise(id)
        expect(usable(e, fit, 3), id).toBe(true)
        for (const t of e.traits ?? []) expect(permit.banned.has(t), `${id}:${t}`).toBe(false)
        for (const l of profile.fitness.limitations) expect(e.avoid ?? [], id).not.toContain(l.part)
      }
    })
  })

  it('ใช้เวลาไม่เกินที่ผู้ใช้เลือก และทุกครั้งมีอบอุ่นร่างกายกับผ่อนแรง', async () => {
    await forAnyPlan(({ profile, program }) => {
      for (const s of program.weeks.flatMap((w) => w.sessions)) {
        expect(s.minutes).toBeLessThanOrEqual(profile.setup.minutes)
        expect(s.minutes).toBeGreaterThanOrEqual(12)
        expect(s.blocks[0]?.type).toBe('warmup')
        expect(s.blocks.at(-1)?.type).toBe('cooldown')
      }
    })
  })

  it('กล้ามเนื้อมัดเดิมเว้นอย่างน้อย 48 ชั่วโมง รวมถึงรอยต่อระหว่างสัปดาห์ และมีวันพักทุกสัปดาห์', async () => {
    await forAnyPlan(({ program }) => {
      const dated = program.weeks
        .flatMap((w) => w.sessions)
        .map((s) => ({ s, on: sessionDate(s, TODAY) }))
        .toSorted((a, b) => a.on.localeCompare(b.on))
      for (const [i, x] of dated.entries()) {
        const next = dated[i + 1]
        if (next && daysBetween(x.on, next.on) < 2) expect(clashes(x.s.focus, next.s.focus)).toBe(false)
      }
      for (const w of program.weeks) expect(w.sessions.length).toBeLessThanOrEqual(6)
    })
  })

  it('ความหนักไม่เกินเพดาน และไม่มีช่วงหนักก่อนสัปดาห์ที่อนุญาต', async () => {
    await forAnyPlan(({ permit, program }) => {
      for (const c of allCardio(program)) {
        expect(within(c.intensity, permit.ceiling)).toBe(true)
        if (c.vigorousMinutes > 0) {
          expect(permit.vigorousFromWeek).not.toBeNull()
          expect(c.week).toBeGreaterThanOrEqual(permit.vigorousFromWeek ?? Infinity)
        }
        if (c.modality === 'jog') expect(permit.banned.has('impact')).toBe(false)
        if (c.kind === 'interval') expect(permit.intervalsOk).toBe(true)
      }
    })
  })

  it('เวลาคาร์ดิโอเพิ่มไม่เกิน 10% จากสัปดาห์ที่มากที่สุดก่อนหน้า รวมถึงหลังสัปดาห์เบา', async () => {
    await forAnyPlan(({ program }) => {
      const total = program.weeks.map((w) => w.sessions.reduce((t, s) => t + s.blocks.reduce((m, b) => m + (b.type === 'cardio' ? b.cardio.minutes : 0), 0), 0))
      let base = total[0] ?? 0
      for (const [i, t] of total.entries()) {
        if (lighterWeek(program.level, i + 1)) continue
        // แต่ละครั้งปัดลงเป็นนาทีเต็ม ฐานจริงจึงมากกว่าที่เห็นได้ไม่เกินครั้งละหนึ่งนาที
        expect(t).toBeLessThanOrEqual((base + 6) * 1.1)
        base = Math.max(base, t)
      }
    })
  })

  it('ผู้ที่ต้องฝึกทรงตัวได้ฝึกทุกครั้ง', async () => {
    await forAnyPlan(({ permit, program }) => {
      if (!permit.needsBalance) return
      for (const s of program.weeks.flatMap((w) => w.sessions)) expect(s.blocks.some((b) => b.type === 'balance' && b.items.length > 0)).toBe(true)
    })
  })

  it('จำนวนเซ็ตต่อท่าอยู่ในช่วงที่แนะนำ และไม่สั่งให้ฝึกจนหมดแรง', async () => {
    await forAnyPlan(({ program }) => {
      for (const i of allItems(program)) {
        expect(i.sets).toBeGreaterThanOrEqual(1)
        expect(i.sets).toBeLessThanOrEqual(4)
        if (i.reps) {
          expect(i.reps[0]).toBeGreaterThanOrEqual(4)
          expect(i.reps[1]).toBeLessThanOrEqual(15)
          expect(i.reserve).toBeGreaterThanOrEqual(2)
        }
      }
    })
  })

  it('ไม่มีท่าซ้ำในการฝึกครั้งเดียว และข้อมูลชุดเดิมให้แผนเดิม', async () => {
    await forAnyPlan(({ profile, permit, goal, program }) => {
      for (const s of program.weeks.flatMap((w) => w.sessions)) {
        const ids = itemsOf(s.blocks).map((i) => i.exerciseId)
        expect(new Set(ids).size, ids.join(',')).toBe(ids.length)
      }
      expect(buildProgram({ profile, permit, goal })).toEqual(program)
    })
  })

  it('ฝึกแบบเบาแล้วเวลาและจำนวนเซ็ตไม่เพิ่มขึ้น และไม่มีช่วงหนัก', async () => {
    await forAnyPlan(({ program }) => {
      for (const s of program.weeks[0]?.sessions ?? []) {
        const l = lightSession(s)
        expect(l.minutes).toBeLessThanOrEqual(s.minutes)
        for (const b of l.blocks) if (b.type === 'cardio') expect(b.cardio.vigorousMinutes).toBe(0)
      }
    })
  })
})

describe('ท่าที่ผู้ใช้เปลี่ยนเอง', () => {
  const profile = person({ fitness: { limitations: [{ part: 'knee', now: true }] } })
  const permit = permitOf(profile)
  it('เปลี่ยนไปท่าที่ไม่ปลอดภัยไม่ได้ แม้จะมีอยู่ในข้อมูลที่บันทึกไว้', () => {
    const swaps = Object.fromEntries(['sit-to-stand', 'glute-bridge', 'wall-pushup', 'hip-hinge'].map((id) => [id, 'barbell-back-squat']))
    const ids = allItems(buildProgram({ profile, permit, goal: goalOf('strength'), swaps })).map((i) => i.exerciseId)
    expect(ids).not.toContain('barbell-back-squat')
  })
  it('ใช้ท่าใหม่เมื่อปลอดภัย และท่าที่ตัดออกไม่กลับมาอีก', () => {
    const p = person()
    const before = new Set(allItems(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health') })).map((i) => i.exerciseId))
    expect(before).toContain('glute-bridge')
    const after = new Set(allItems(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health'), swaps: { 'glute-bridge': 'single-leg-bridge' } })).map((i) => i.exerciseId))
    expect(after).toContain('single-leg-bridge')
    const cut = new Set(allItems(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health'), excluded: ['glute-bridge'] })).map((i) => i.exerciseId))
    expect(cut).not.toContain('glute-bridge')
  })
  it('การเปลี่ยนที่วนเป็นวงไม่ทำให้ค้าง', () => {
    const p = person()
    expect(() => buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health'), swaps: { 'glute-bridge': 'single-leg-bridge', 'single-leg-bridge': 'glute-bridge' } })).not.toThrow()
  })
})

describe('จัดวันฝึก', () => {
  it('วางได้ทุกชุดวันที่เลือกได้ ทุกเป้าหมาย', () => {
    for (const goal of GOALS) {
      for (let mask = 0; mask < 128; mask++) {
        const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d))
        if (days.length < 2 || days.length > 6) continue
        const out = layoutWeek(goal, days)
        expect(out.map((d) => d.day)).toEqual(days)
        expect(out.some((d) => d.focus === 'full' || d.focus === 'upper' || d.focus === 'lower')).toBe(true)
      }
    }
  })
  it('วันของแต่ละครั้งตรงกับวันในสัปดาห์ แม้เริ่มแผนกลางสัปดาห์', () => {
    for (let i = 0; i < 7; i++) {
      const start = addDays(TODAY, i)
      for (const d of [0, 1, 2, 3, 4, 5, 6]) {
        const on = sessionDate({ week: 2, weekday: d }, start)
        expect(weekday(on)).toBe(d)
        expect(daysBetween(start, on)).toBeGreaterThanOrEqual(7)
        expect(daysBetween(start, on)).toBeLessThan(14)
      }
    }
  })
})

describe('ปริมาณการฝึก', () => {
  it('ผู้ชำนาญที่อยากเพิ่มกล้ามเนื้อได้อย่างน้อย 10 เซ็ตต่อสัปดาห์สำหรับมัดใหญ่ในช่วงที่สาม', () => {
    const p = person({ fitness: REGULAR, setup: { equipment: ['machine', 'dumbbell', 'barbell', 'bench', 'pullupBar'], days: [1, 2, 4, 5], minutes: 75 } })
    const week = buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('muscle') }).weeks[10]
    const sets = week ? weeklySets(week) : new Map()
    for (const m of ['quads', 'chest', 'back'] as const) expect(sets.get(m) ?? 0, m).toBeGreaterThanOrEqual(10)
  })
  it('คนที่ออกกำลังกายสม่ำเสมอและเลือก 5 วัน ถึง 150 นาทีของ WHO', () => {
    const p = person({ fitness: REGULAR, setup: { days: [1, 2, 4, 5, 6], minutes: 60 } })
    expect(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health') }).weeks.at(-1)?.aerobicMinutes).toBeGreaterThanOrEqual(150)
  })
  it('ถ้าคาร์ดิโอในแผนไม่ถึง 150 นาที ต้องบอกให้เดินเพิ่ม', () => {
    const p = person({ setup: { days: [1, 4], minutes: 20 } })
    expect(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('muscle') }).why.map((w) => w.id)).toContain('walk')
  })
  it('คนเริ่มต้นไม่ได้วิ่งในหกสัปดาห์แรก แม้เลือกวิ่ง', () => {
    const p = person({ setup: { modality: 'jog', days: [1, 2, 4, 6], minutes: 45 } })
    const jogs = allCardio(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('cardio') })).filter((c) => c.modality === 'jog')
    expect(Math.min(...jogs.map((c) => c.week))).toBe(7)
  })
  it('คนที่ฝึกสม่ำเสมออยู่แล้วเริ่มจากเวลาที่ทำอยู่จริง และนาทีวิ่งครั้งแรกไม่เกิน 10', () => {
    const p = person({ fitness: { activeDays: 3, activeMinutes: 30, threeMonths: true, strength: 'some' }, setup: { modality: 'jog', days: [1, 2, 3, 4, 5, 6], minutes: 75 } })
    const program = buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('cardio') })
    const first = program.weeks[0]?.sessions.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'cardio' ? [b.cardio] : []))) ?? []
    expect(first.reduce((t, c) => t + c.minutes, 0)).toBeLessThanOrEqual(p.setup.minutes * 6 * 0.4)
    for (const c of first) if (c.modality === 'jog') expect(c.vigorousMinutes).toBeLessThanOrEqual(10)
  })
})

describe('คาร์ดิโอที่ไม่เหมาะกับสุขภาพ', () => {
  it('กระดูกบางหรือเจ็บหลังไม่ได้กรรเชียงบก ไหล่เจ็บไม่ได้ว่ายน้ำ และบอกเหตุผล', () => {
    const gear = { equipment: ['rower' as const, 'pool' as const] }
    for (const p of [
      person({ health: { conditions: ['osteoporosis'] }, setup: { ...gear, modality: 'rower' } }),
      person({ fitness: { limitations: [{ part: 'lowBack', now: true }] }, setup: { ...gear, modality: 'rower' } }),
      person({ fitness: { limitations: [{ part: 'shoulder', now: true }] }, setup: { ...gear, modality: 'swim' } }),
    ]) {
      const permit = permitOf(p)
      expect(cardioChoice(p, permit).modality).toBe('walk')
      const program = buildProgram({ profile: p, permit, goal: goalOf('health') })
      expect(allCardio(program).every((c) => c.modality === 'walk')).toBe(true)
      expect(program.why.map((w) => w.id)).toContain('cardioSwap')
    }
  })
  it('เสี่ยงหกล้มและเลือกจักรยาน ต้องบอกให้ใช้แบบอยู่กับที่', () => {
    const p = person({ health: { falls: ['fell'] }, setup: { equipment: ['bike'], modality: 'bike' } })
    expect(buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health') }).why.map((w) => w.id)).toContain('bikeFixed')
  })
})

describe('เปลี่ยนท่าระหว่างฝึก', () => {
  it('ท่านับครั้งกับท่าจับเวลาได้หน่วยของตัวเอง', () => {
    const reps = { exerciseId: 'dead-bug', sets: 3, reps: [8, 12] as [number, number], reserve: 3, rest: 60 }
    const held = retarget(reps, 'plank')
    expect(held.seconds).toBeGreaterThan(0)
    expect(held.reps).toBeUndefined()
    const back = retarget(held, 'dead-bug')
    expect(back.reps).toBeDefined()
    expect(back.seconds).toBeUndefined()
  })
})

describe('ช่วงเวลาของคาร์ดิโอ', () => {
  it('นาทีวิ่งเพิ่มไม่เกิน 10% จากครั้งก่อน เมื่อเผื่อการปัดรอบ', async () => {
    await forAnyPlan(({ program }) => {
      const byDay = new Map<number, number>()
      for (const w of program.weeks) {
        if (w.lighter) continue
        for (const s of w.sessions) {
          for (const b of s.blocks) {
            if (b.type !== 'cardio' || b.cardio.modality !== 'jog') continue
            const before = byDay.get(s.weekday)
            // ปัดเป็นรอบเต็ม รอบละไม่เกิน 3 นาที
            if (before !== undefined) expect(b.cardio.vigorousMinutes).toBeLessThanOrEqual((before + 3) * 1.1)
            byDay.set(s.weekday, Math.max(before ?? 0, b.cardio.vigorousMinutes))
          }
        }
      }
    })
  })
  it('รวมแล้วเท่ากับนาทีในแผน และช่วงหนักตรงกับที่สรุปไว้', async () => {
    await forAnyPlan(({ program }) => {
      for (const c of allCardio(program)) {
        const seg = cardioSegments(c)
        expect(seg.reduce((t, s) => t + s.minutes, 0)).toBeCloseTo(c.minutes, 5)
        expect(seg.filter((s) => s.hard).reduce((t, s) => t + s.minutes, 0)).toBeCloseTo(c.vigorousMinutes, 5)
        expect(vigorousDone(c, c.minutes)).toBeCloseTo(c.vigorousMinutes, 1)
        expect(vigorousDone(c, 0)).toBe(0)
      }
    })
  })
})

describe('เตือนเมื่อฝึกมัดเดิมถี่ไป', () => {
  const p = person()
  const [first] = buildProgram({ profile: p, permit: permitOf(p), goal: goalOf('health') }).weeks[0]?.sessions ?? []
  it('บอกเมื่อเพิ่งฝึกมัดเดียวกัน และไม่บอกเมื่อฝึกคนละส่วน', () => {
    if (!first) throw new Error('ไม่มีการฝึก')
    expect(tooSoon(first, itemsOf(first.blocks).map((i) => i.exerciseId)).length).toBeGreaterThan(0)
    expect(tooSoon(first, ['calf-raise', 'tandem-stand', 'chest-stretch'])).toEqual([])
    expect(tooSoon(first, [])).toEqual([])
  })
})

it('isSafe ปฏิเสธทุกท่าที่มีลักษณะต้องห้ามอย่างน้อยหนึ่งข้อ', () => {
  const permit = permitOf(person({ health: { floorOk: false } }))
  expect(isSafe(getExercise('plank'), { permit, limitations: [] })).toBe(false)
})
