import { describe, expect, it } from 'vitest'
import { addDays, logDay } from './dates'
import type { Entry, SessionLog } from './schema'
import { newRecords, records, steadyWeeks, trainedSets, weeklyStats } from './stats'

const log = (on: string, entries: Entry[]): SessionLog => ({ id: on, sessionId: 'w1-d1', week: 1, title: 'ทั้งตัว', startedAt: `${on}T03:00:00.000Z`, minutes: 30, light: false, entries })
const squat = (...sets: Entry['sets']): Entry => ({ exerciseId: 'goblet-squat', sets })

describe('สถิติที่ดีที่สุด', () => {
  const logs = [log('2026-12-01', [squat({ reps: 10, kg: 10 }, { reps: 8, kg: 12 })]), log('2026-12-04', [squat({ reps: 12, kg: 10 })]), log('2026-12-08', [squat({ reps: 9, kg: 12 }, { reps: 9, kg: 12 })])]
  it('น้ำหนักมาก่อนจำนวนครั้ง และเก็บวันที่ทำได้ครั้งแรก', () => {
    expect(records(logs, logDay)).toEqual([{ exerciseId: 'goblet-squat', set: { reps: 9, kg: 12 }, on: '2026-12-08' }])
    expect(records([...logs, log('2026-12-10', [squat({ reps: 9, kg: 12 })])], logDay)[0]?.on).toBe('2026-12-08')
  })
  it('ครั้งแรกของท่าและครั้งที่เท่าเดิมไม่ใช่สถิติใหม่', () => {
    expect(newRecords([squat({ reps: 9, kg: 12 })], [])).toEqual([])
    expect(newRecords([squat({ reps: 9, kg: 12 })], logs)).toEqual([])
    expect(newRecords([squat({ reps: 10, kg: 12 })], logs)).toHaveLength(1)
    expect(newRecords([{ exerciseId: 'plank', sets: [{ sec: 40 }] }], [log('2026-12-01', [{ exerciseId: 'plank', sets: [{ sec: 30 }] }])])[0]?.before).toEqual({ sec: 30 })
  })
  it('เซ็ตที่ทำได้ศูนย์ครั้งไม่นับ', () => {
    expect(records([log('2026-12-01', [squat({ reps: 0, kg: 50 })])], logDay)).toEqual([])
  })
})

describe('ความสม่ำเสมอ', () => {
  const days = (...on: string[]) => weeklyStats(on.map((d) => log(d, [])), logDay, '2026-12-25')
  it('นับสัปดาห์ที่ฝึกอย่างน้อยสองครั้ง สัปดาห์นี้ที่ยังไม่จบไม่ทำให้ขาดช่วง', () => {
    expect(steadyWeeks(days('2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17'))).toBe(2)
    expect(steadyWeeks(days('2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-21', '2026-12-23'))).toBe(3)
    expect(steadyWeeks(days('2026-12-08', '2026-12-10', '2026-12-15'))).toBe(0)
    expect(steadyWeeks([])).toBe(0)
  })
  it('ฝึกต่อเนื่องเกินสามเดือนแล้วตัวเลขไม่หยุดอยู่ที่ความยาวกราฟ', () => {
    const on = Array.from({ length: 20 }, (_, i) => i * 7).flatMap((n) => [addDays('2026-12-14', -n), addDays('2026-12-16', -n)])
    const logs = on.map((d) => log(d, []))
    expect(weeklyStats(logs, logDay, '2026-12-25').length).toBeLessThan(20)
    expect(steadyWeeks(weeklyStats(logs, logDay, '2026-12-25', Infinity))).toBe(20)
  })
})

it('นับเซ็ตของกล้ามเนื้อแบบเดียวกับแผน มัดที่ช่วยนับครึ่ง', () => {
  const sets = trainedSets([log('2026-12-01', [squat({ reps: 10 }, { reps: 0 }, { reps: 10 }), { exerciseId: 'tandem-stand', sets: [{ sec: 30 }] }])])
  expect(sets.get('quads')).toBe(2)
  expect([...sets.values()].every((n) => n <= 2)).toBe(true)
})
