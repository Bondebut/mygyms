import { daysBetween } from './dates'
import { getExercise } from './exercises'
import { sessionDate, type Program } from './plan'

/** ไฟล์ปฏิทินมาตรฐาน iCalendar (RFC 5545) การเตือนจึงมาจากแอปปฏิทินของผู้ใช้เอง */

export interface CalendarOptions {
  start: string
  today: string
  done: ReadonlySet<string>
  /** ชช:นน ตามเวลาในเครื่อง */
  time: string
  /** เตือนก่อนกี่นาที null คือไม่เตือน */
  remind: number | null
  /** เวลาที่สร้างไฟล์ ISO */
  now: string
}

const escape = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** บรรทัดยาวไม่เกิน 75 ไบต์ ตัดโดยไม่ผ่ากลางตัวอักษร */
export function fold(line: string): string {
  const size = (c: string) => new TextEncoder().encode(c).length
  const out: string[] = []
  let current = ''
  let used = 0
  for (const c of line) {
    const n = size(c)
    if (used + n > 75) {
      out.push(current)
      current = ' '
      used = 1
    }
    current += c
    used += n
  }
  return [...out, current].join('\r\n')
}

const stamp = (iso: string) => `${iso.slice(0, 19).replace(/[-:]/g, '')}Z`

export function upcoming(program: Program, { start, today, done }: Pick<CalendarOptions, 'start' | 'today' | 'done'>) {
  return program.weeks
    .flatMap((w) => w.sessions.map((session) => ({ session, on: sessionDate(session, start) })))
    .filter((x) => daysBetween(today, x.on) >= 0 && !done.has(x.session.id))
    .toSorted((a, b) => a.on.localeCompare(b.on))
}

export function toCalendar(program: Program, o: CalendarOptions): string {
  const at = o.time.replace(':', '')
  const events = upcoming(program, o).flatMap(({ session, on }) => {
    const names = session.blocks.flatMap((b) => (b.type === 'strength' || b.type === 'balance' ? b.items.map((i) => getExercise(i.exerciseId).name.replaceAll('\u2060', '')) : []))
    return [
      'BEGIN:VEVENT',
      `UID:${program.goal.startOn}-${session.id}@mygyms`,
      `DTSTAMP:${stamp(o.now)}`,
      `DTSTART:${on.replaceAll('-', '')}T${at}00`,
      `DURATION:PT${session.minutes}M`,
      `SUMMARY:${escape(`ฝึก${session.title}`)}`,
      ...(names.length ? [`DESCRIPTION:${escape(names.join('\n'))}`] : []),
      ...(o.remind === null ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(`ใกล้ถึงเวลาฝึก${session.title}`)}`, `TRIGGER:-PT${o.remind}M`, 'END:VALARM']),
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyGyms//Plan//TH', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
