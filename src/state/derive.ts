import { useMemo } from 'react'
import { adaptSession, isAdapted } from '../domain/adapt'
import { addDays, daysBetween, logDay } from '../domain/dates'
import { buildProgram, lightSession, programStart, sessionDate, type Program, type Session } from '../domain/plan'
import { earnVigorous } from '../domain/progression'
import type { ActiveSession, AppState, Goal, SessionLog, Setup } from '../domain/schema'
import { screen, type Permit, type Screening } from '../domain/screening'
import { fitFor, type Fit } from '../domain/select'
import { finish, hasWork } from './actions'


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
    const start = programStart(s.goal, s.shiftDays)
    const since = s.goal.startOn
    const week = Math.floor(daysBetween(start, today) / 7) + 1
    const permit = earnVigorous(screening, s.logs, today, week)
    const program = buildProgram({ profile: s.profile, permit, goal: s.goal, swaps: s.swaps, excluded: s.excluded })
    // เมื่อถอยแผนกลับมาทำสัปดาห์เดิมซ้ำ บันทึกรอบก่อนต้องไม่นับว่าทำแล้ว
    const counts = (l: SessionLog) => logDay(l) >= (l.week < week ? since : addDays(start, (l.week - 1) * 7))
    return {
      today,
      screening,
      permit,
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

/** การฝึกที่ทำจริงวันนี้ หลังปรับเฉพาะวันและลดเป็นแบบเบาแล้ว */
export function inPlay(v: Pick<View, 'fit' | 'program'>, s: Session, how: Partial<Pick<ActiveSession, 'light' | 'adapt'>>): Session {
  const adapted = v.fit && v.program && isAdapted(how.adapt) ? adaptSession(s, how.adapt, v.fit, v.program.level).session : s
  return how.light ? lightSession(adapted) : adapted
}

/** การฝึกที่ทำค้างอยู่ ตามแผนปัจจุบัน */
export function activeSession(v: View, a: AppState['active']): Session | null {
  const found = v.program?.weeks.flatMap((w) => w.sessions).find((x) => x.id === a?.sessionId)
  return found && a ? inPlay(v, found, a) : null
}

/** ปิดการฝึกที่ค้างอยู่ก่อนแก้ข้อมูลที่เปลี่ยนแผน เซ็ตที่บันทึกไปแล้วต้องไม่หาย */
export function settle(s: AppState, today: string): AppState {
  if (!s.active) return s
  const session = activeSession(derive(s, today), s.active)
  return session && hasWork(s.active) ? finish(s, session, { now: new Date().toISOString(), today, stopped: 'time', late: true }) : { ...s, active: null }
}

/** เริ่มแผนใหม่ setup คือวันและเวลาฝึกที่เลือกไว้กับแผนสำเร็จรูป */
export function startPlan(s: AppState, today: string, goal: Goal, setup: Partial<Setup> = {}): AppState {
  const next = settle(s, today)
  return { ...next, goal, shiftDays: 0, profile: next.profile && { ...next.profile, setup: { ...next.profile.setup, ...setup } } }
}

/** จำนวนครั้งที่ฝึกเทียบกับแผน เปลี่ยนวันฝึกกลางแผนแล้วตัวเลขต้องไม่เกินทั้งหมด */
export function tally(v: View): { done: number; total: number } {
  const total = (v.program?.weeks ?? []).reduce((t, w) => t + Math.max(w.sessions.length, [...v.done].filter((id) => id.startsWith(`w${w.index}-`)).length), 0)
  return { done: v.done.size, total }
}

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
