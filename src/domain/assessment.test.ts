import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, person } from '../testing/profiles'
import { ageOn, bmi, bmiClass, hrZones, isRegular, waistHigh } from './assessment'
import { addDays, daysBetween, thaiDate, toIsoDate } from './dates'
import { exerciseTrend, weeklyStats } from './stats'
import type { SessionLog } from './schema'

describe('ร่างกาย', () => {
  it.each([[18.4, 'under'], [18.5, 'normal'], [22.9, 'normal'], [23, 'over'], [24.9, 'over'], [25, 'obese'], [30, 'severe']] as const)('BMI %f คือ %s', (v, c) => expect(bmiClass(v)).toBe(c))
  it('คำนวณ BMI และอายุ', () => {
    expect(bmi({ heightCm: 170, weightKg: 68 })).toBeCloseTo(23.53, 2)
    expect(ageOn({ birthYear: 1990 }, TODAY)).toBe(36)
  })
  it('รอบเอวใช้เกณฑ์ตามเพศและครึ่งหนึ่งของส่วนสูง', () => {
    const w = (sex: 'male' | 'female' | 'unspecified', waistCm: number, heightCm = 170) => waistHigh({ ...person().body, sex, waistCm, heightCm })
    expect(w('male', 84)).toBe(false)
    expect(w('male', 85)).toBe(true)
    expect(w('male', 90, 190)).toBe(true)
    expect(w('female', 80)).toBe(true)
    expect(w('unspecified', 80)).toBe(false)
    expect(waistHigh(person().body)).toBeNull()
  })
  it('ชีพจรตามสูตร Tanaka', () => {
    expect(hrZones(40).max).toBe(180)
    expect(hrZones(40).moderate).toEqual([115, 137])
    const own = hrZones(40, 60)
    expect(own.personal).toBe(true)
    expect(own.moderate).toEqual([108, 131])
  })
  it('สม่ำเสมอคือ 3 วัน วันละ 30 นาที ครบ 3 เดือน', () => {
    const base = person({ fitness: REGULAR }).fitness
    expect(isRegular(base)).toBe(true)
    expect(isRegular({ ...base, activeDays: 2 })).toBe(false)
    expect(isRegular({ ...base, activeMinutes: 29 })).toBe(false)
    expect(isRegular({ ...base, threeMonths: false })).toBe(false)
  })
})

describe('วันที่', () => {
  it('ข้ามปีและปีอธิกสุรทินถูกต้อง', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7)
    expect(thaiDate('2027-01-05', true)).toBe('5 ม.ค. 2570')
    expect(toIsoDate(new Date(2026, 0, 2, 23, 59))).toBe('2026-01-02')
  })
})

describe('สถิติ', () => {
  const day = (l: SessionLog) => l.startedAt.slice(0, 10)
  const log = (on: string, extra: Partial<SessionLog>): SessionLog => ({ id: on, sessionId: 's', week: 1, title: 't', startedAt: `${on}T05:00:00.000Z`, minutes: 30, light: false, entries: [], ...extra })
  it('นาทีหนักนับสองเท่า ระดับเบาไม่นับ และสัปดาห์ที่ไม่ได้ฝึกแสดงเป็นศูนย์', () => {
    const w = weeklyStats(
      [
        log('2026-12-08', { cardio: { modality: 'walk', intensity: 'light', minutes: 20, vigorousMinutes: 0 } }),
        log('2026-12-22', { cardio: { modality: 'jog', intensity: 'vigorous', minutes: 30, vigorousMinutes: 10 } }),
      ],
      day,
      TODAY,
    )
    expect(w.map((x) => [x.start, x.sessions, x.aerobic, x.easy])).toEqual([
      ['2026-12-07', 1, 0, 20],
      ['2026-12-14', 0, 0, 0],
      ['2026-12-21', 1, 40, 0],
    ])
    expect(weeklyStats([], day, TODAY)).toEqual([])
  })
  it('พัฒนาการรายท่าใช้หน่วยเดียวกันทั้งเส้น', () => {
    const e = (kg?: number) => [{ exerciseId: 'goblet-squat', sets: [{ reps: 10, ...(kg ? { kg } : {}) }] }]
    expect(exerciseTrend('goblet-squat', [log('2026-12-22', { entries: e(12) }), log('2026-12-20', { entries: e(10) }), log('2026-12-18', { entries: e() })], day)).toEqual([
      { on: '2026-12-20', value: 10, unit: 'กก.' },
      { on: '2026-12-22', value: 12, unit: 'กก.' },
    ])
  })
})
