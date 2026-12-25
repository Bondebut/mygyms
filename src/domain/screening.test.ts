import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { REGULAR, TODAY, anyProfile, check, permitOf, person } from '../testing/profiles'
import { addDays } from './dates'
import { SYMPTOMS, URGENT_SIGNS } from './schema'
import { screen } from './screening'

const cleared = (upTo: 'light' | 'moderate' | 'vigorous') => ({ clearance: { on: TODAY, upTo } })
const ids = (s: ReturnType<typeof check>) => (s.status === 'ok' ? s.notes : s.reasons).map((r) => r.id)

describe('ด่านที่ต้องหยุดเสมอ', () => {
  it.each(URGENT_SIGNS)('อาการฉุกเฉิน %s ใบอนุญาตจากแพทย์ก็ปลดไม่ได้', (u) => {
    expect(check(person({ health: { urgent: [u] } }), cleared('vigorous')).status).toBe('emergency')
  })
  it.each([
    [180, 80, 'blocked'],
    [150, 110, 'blocked'],
    [179, 109, 'clearance'],
    [160, 80, 'clearance'],
    [140, 100, 'clearance'],
    [159, 99, 'ok'],
  ] as const)('ความดัน %i/%i ได้ผล %s', (sys, dia, status) => {
    expect(check(person({ body: { bp: { sys, dia } } })).status).toBe(status)
  })
  it('ความดันเกิน 180 ใบอนุญาตจากแพทย์ก็ปลดไม่ได้', () => {
    expect(check(person({ body: { bp: { sys: 185, dia: 90 } } }), cleared('vigorous')).status).toBe('blocked')
  })
  it.each([
    [100, 'ok'],
    [101, 'clearance'],
    [120, 'clearance'],
    [121, 'blocked'],
  ] as const)('ชีพจรขณะพัก %i ได้ผล %s', (restingHr, status) => {
    expect(check(person({ body: { restingHr } })).status).toBe(status)
  })
})

describe('ต้องพบแพทย์ก่อน', () => {
  it.each(SYMPTOMS)('อาการ %s แม้ฝึกสม่ำเสมออยู่แล้ว', (symptom) => {
    expect(check(person({ health: { symptoms: [symptom] }, fitness: REGULAR })).status).toBe('clearance')
  })
  it.each(['heart', 'diabetes', 'kidney', 'unsure'] as const)('%s และไม่ได้ฝึกสม่ำเสมอ', (c) => {
    expect(check(person({ health: { conditions: [c] } })).status).toBe('clearance')
    expect(permitOf(person({ health: { conditions: [c] }, fitness: REGULAR })).ceiling).toBe('moderate')
  })
  it.each(['pregnant', 'postpartum'] as const)('%s', (maternity) => {
    expect(check(person({ health: { maternity } })).status).toBe('clearance')
  })
  it.each(['surgery', 'fracture', 'otherLimit'] as const)('%s แม้ฝึกสม่ำเสมออยู่แล้ว', (c) => {
    expect(check(person({ health: { conditions: [c] }, fitness: REGULAR })).status).toBe('clearance')
  })
  it('ใบอนุญาตเก่ากว่า 12 เดือน วันที่ในอนาคต หรือก่อนวันที่มีอาการ ใช้ไม่ได้', () => {
    const p = person({ health: { conditions: ['heart'] } })
    expect(check(p, { clearance: { on: addDays(TODAY, -365), upTo: 'moderate' } }).status).toBe('ok')
    expect(check(p, { clearance: { on: addDays(TODAY, -366), upTo: 'moderate' } }).status).toBe('clearance')
    expect(check(p, { clearance: { on: addDays(TODAY, 1), upTo: 'moderate' } }).status).toBe('clearance')
    expect(check(p, { clearance: { on: addDays(TODAY, -3), upTo: 'moderate' }, holdSince: addDays(TODAY, -1) }).status).toBe('clearance')
    expect(check(p, { clearance: { on: addDays(TODAY, -1), upTo: 'moderate' }, holdSince: addDays(TODAY, -1) }).status).toBe('ok')
  })
  it('หยุดเพราะมีอาการระหว่างฝึก แผนถูกล็อกแม้สุขภาพดีทุกข้อ', () => {
    expect(ids(check(person({ fitness: REGULAR }), { holdSince: TODAY }))).toEqual(['hold'])
  })
  it('คำตอบเก่ากว่า 12 เดือนต้องตอบใหม่', () => {
    expect(check(person({ health: { answeredOn: addDays(TODAY, -366) } })).status).toBe('expired')
  })
})

describe('เพดานและข้อห้ามหลังผ่านด่าน', () => {
  it('ไม่เกินระดับที่แพทย์อนุญาต', () => {
    const p = person({ health: { conditions: ['heart'] } })
    expect(permitOf(p, cleared('light')).ceiling).toBe('light')
    expect(permitOf(p, cleared('vigorous')).ceiling).toBe('moderate')
  })
  it('อายุเกิน 45 ที่ยังไม่ฝึกสม่ำเสมอไม่มีช่วงหนัก', () => {
    expect(permitOf(person({ body: { birthYear: 1980 } })).vigorousFromWeek).toBeNull()
    expect(permitOf(person({ body: { birthYear: 1980 }, fitness: REGULAR })).vigorousFromWeek).toBe(1)
  })
  it('ตั้งครรภ์ไม่มีท่านอนหงาย นอนคว่ำ แรงกระแทก และไม่แสดงชีพจร', () => {
    const p = permitOf(person({ health: { maternity: 'pregnant' } }), cleared('vigorous'))
    for (const t of ['supine', 'prone', 'impact', 'heavy', 'inverted'] as const) expect(p.banned.has(t)).toBe(true)
    expect(p.ceiling).toBe('moderate')
    expect(p.heartRateOk).toBe(false)
    expect(p.selfTestOk).toBe(false)
  })
  it('กระดูกพรุนไม่มีท่างอหลังและต้องฝึกทรงตัว', () => {
    const p = permitOf(person({ health: { conditions: ['osteoporosis'] } }))
    expect(p.banned.has('spinal-flexion')).toBe(true)
    expect(p.needsBalance).toBe(true)
  })
  it('ยากดชีพจรทำให้ไม่แสดงช่วงชีพจร และภาวะการกินผิดปกติทำให้ไม่พูดเรื่องน้ำหนัก', () => {
    const p = permitOf(person({ health: { meds: ['heartRate'], conditions: ['eatingDisorder'] } }))
    expect(p.heartRateOk).toBe(false)
    expect(p.weightTalkOk).toBe(false)
  })
  it('อายุ 65 ขึ้นไปหรือเคยหกล้มต้องฝึกทรงตัว', () => {
    expect(permitOf(person({ body: { birthYear: 1961 } })).needsBalance).toBe(true)
    const p = permitOf(person({ health: { falls: ['fell'] } }))
    expect(p.needsBalance).toBe(true)
    expect(p.banned.has('unsteady')).toBe(true)
  })
  it('ล้มจนบาดเจ็บหรือล้มซ้ำต้องพบแพทย์ก่อน', () => {
    expect(ids(check(person({ health: { falls: ['serious'] } })))).toEqual(['fallsHigh'])
    expect(permitOf(person({ health: { falls: ['serious'] } }), cleared('moderate')).needsBalance).toBe(true)
  })
  it('เบาหวานไม่มีท่ายกหนักหรือท่าหัวต่ำ จนกว่าแพทย์จะอนุญาตระดับหนัก', () => {
    const p = person({ health: { conditions: ['diabetes'] }, fitness: REGULAR })
    expect(permitOf(p).banned.has('heavy')).toBe(true)
    expect(permitOf(p, cleared('vigorous')).banned.has('heavy')).toBe(false)
  })
})

it('ผู้ที่มีอาการ ความดันสูงมาก หรือถูกล็อก ไม่มีทางได้ใบอนุญาตจากแอปโดยไม่มีแพทย์', async () => {
  await fc.assert(
    fc.property(anyProfile, (profile) => {
      const s = screen({ profile, clearance: null, holdSince: null, today: TODAY })
      if (s.status !== 'ok') return
      expect(profile.health.urgent).toEqual([])
      expect(profile.health.symptoms).toEqual([])
      expect(profile.health.maternity).toBe('none')
      expect(profile.health.falls).not.toContain('serious')
      expect(profile.body.bp?.sys ?? 0).toBeLessThan(160)
      expect(profile.body.restingHr ?? 0).toBeLessThanOrEqual(100)
    }),
    { numRuns: 1000 },
  )
})
