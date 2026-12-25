import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { TODAY, goalOf, permitOf, person } from '../testing/profiles'
import { fold, toCalendar, upcoming } from './calendar'
import { addDays } from './dates'
import { buildProgram } from './plan'

const profile = person()
const program = buildProgram({ profile, permit: permitOf(profile), goal: goalOf('health', 8) })
const first = program.weeks[0]?.sessions.find((s) => s.weekday === 5)
const o = { start: TODAY, today: TODAY, done: new Set<string>(), time: '18:30', remind: 30, now: `${TODAY}T03:00:00.000Z` }

describe('ไฟล์ปฏิทิน', () => {
  it('มีทุกครั้งที่ยังไม่ถึงและยังไม่ได้ทำ เรียงตามวัน', () => {
    const all = upcoming(program, o)
    expect(all).toHaveLength(24)
    expect(all[0]?.on).toBe(TODAY)
    expect(upcoming(program, { ...o, done: new Set([first?.id ?? '']) })).toHaveLength(23)
    expect(upcoming(program, { ...o, today: addDays(TODAY, 8) }).every((x) => x.on >= addDays(TODAY, 8))).toBe(true)
  })
  it('รูปแบบถูกตามมาตรฐาน เวลาเป็นเวลาในเครื่อง และรหัสไม่ซ้ำ', () => {
    const text = toCalendar(program, o)
    const lines = text.split('\r\n')
    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(lines.at(-1)).toBe('')
    expect(lines.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
    expect(text.replaceAll('\r\n', '')).not.toContain('\n')
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(24)
    expect(lines.filter((l) => l === 'TRIGGER:-PT30M')).toHaveLength(24)
    expect(lines).toContain('DTSTART:20261225T183000')
    expect(lines).toContain('DTSTAMP:20261225T030000Z')
    expect(new Set(lines.filter((l) => l.startsWith('UID:'))).size).toBe(24)
  })
  it('ไม่เตือนก็ไม่มีการเตือนในไฟล์', () => {
    expect(toCalendar(program, { ...o, remind: null })).not.toContain('VALARM')
  })
  it('ตัดบรรทัดแล้วต่อกลับได้ข้อความเดิม', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 300 }).filter((s) => !/[\r\n]/.test(s)), (s) => {
        const folded = fold(s)
        expect(folded.replaceAll('\r\n ', '')).toBe(s)
        expect(folded.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
      }),
    )
  })
})
