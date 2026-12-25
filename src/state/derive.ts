import { useMemo } from 'react'
import { addDays, daysBetween, toIsoDate } from '../domain/dates'
import { buildProgram, programStart, sessionDate, type Program, type Session } from '../domain/plan'
import type { AppState, SessionLog } from '../domain/schema'
import { screen, type Permit, type Screening } from '../domain/screening'
import { fitFor, type Fit } from '../domain/select'

export const logDay = (l: Pick<SessionLog, 'startedAt'>) => toIsoDate(new Date(l.startedAt))

export interface View {
  today: string
  screening: Screening | null
  permit: Permit | null
  program: Program | null
  fit: Fit | null
  start: string | null
  /** 0 คือยังไม่ถึงวันเริ่ม มากกว่าจำนวนสัปดาห์คือจบแผนแล้ว */
  week: number
  done: ReadonlySet<string>
  /** เกิดข้อผิดพลาดตอนจัดแผน แอปจะไม่แสดงแผนใดๆ */
  failed: boolean
}

/** ลำดับสำคัญ: คัดกรองก่อนเสมอ ถ้าไม่ผ่านหรือคำนวณพลาดจะไม่มีแผนออกมา */
export function derive(s: AppState, today: string): View {
  const none: View = { today, screening: null, permit: null, program: null, fit: null, start: null, week: 0, done: new Set(), failed: false }
  if (!s.profile) return none
  try {
    const screening = screen({ profile: s.profile, clearance: s.clearance, holdSince: s.holdSince, today })
    if (screening.status !== 'ok') return { ...none, screening }
    const fit = fitFor(s.profile, screening, s.excluded)
    if (!s.goal) return { ...none, screening, permit: screening, fit }
    const program = buildProgram({ profile: s.profile, permit: screening, goal: s.goal, swaps: s.swaps, excluded: s.excluded })
    const start = programStart(s.goal, s.shiftDays)
    const since = s.goal.startOn
    const week = Math.floor(daysBetween(start, today) / 7) + 1
    // เมื่อถอยแผนกลับมาทำสัปดาห์เดิมซ้ำ บันทึกรอบก่อนต้องไม่นับว่าทำแล้ว
    const counts = (l: SessionLog) => logDay(l) >= (l.week < week ? since : addDays(start, (l.week - 1) * 7))
    return {
      today,
      screening,
      permit: screening,
      program,
      fit,
      start,
      week,
      done: new Set(s.logs.filter((l) => counts(l) && l.stopped !== 'symptom').map((l) => l.sessionId)),
      failed: false,
    }
  } catch (e) {
    console.error(e)
    return { ...none, failed: true }
  }
}

export const useView = (s: AppState, today: string) => useMemo(() => derive(s, today), [s, today])

/** การฝึกที่ควรทำวันนี้ และครั้งถัดไปหลังจากวันนี้ */
export function agenda(v: View): { today: Session | null; next: { session: Session; on: string } | null } {
  if (!v.program || !v.start) return { today: null, next: null }
  const start = v.start
  const all = v.program.weeks.flatMap((w) => w.sessions.map((session) => ({ session, on: sessionDate(session, start) }))).toSorted((a, b) => a.on.localeCompare(b.on))
  return {
    today: all.find((x) => x.on === v.today)?.session ?? null,
    next: all.find((x) => x.on > v.today && !v.done.has(x.session.id)) ?? null,
  }
}
