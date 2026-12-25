import type { Body, Fitness } from './schema'
import type { Level } from './types'

/** นับแบบเผื่อไว้ก่อน คือถือว่าผ่านวันเกิดของปีนี้แล้ว */
export const ageOn = (body: Pick<Body, 'birthYear'>, today: string) => Number(today.slice(0, 4)) - body.birthYear

export const bmi = (b: Pick<Body, 'heightCm' | 'weightKg'>) => b.weightKg / (b.heightCm / 100) ** 2

export type BmiClass = 'under' | 'normal' | 'over' | 'obese' | 'severe'
/** เกณฑ์ผู้ใหญ่ไทยของกระทรวงสาธารณสุข */
export function bmiClass(v: number): BmiClass {
  if (v < 18.5) return 'under'
  if (v < 23) return 'normal'
  if (v < 25) return 'over'
  if (v < 30) return 'obese'
  return 'severe'
}
export const BMI_LABEL: Record<BmiClass, string> = {
  under: 'น้ำหนักน้อย',
  normal: 'ปกติ',
  over: 'น้ำหนักเกิน',
  obese: 'อ้วน',
  severe: 'อ้วนมาก',
}

/** รอบเอวเกินเกณฑ์ไทย หรือเกินครึ่งหนึ่งของส่วนสูง อย่างใดอย่างหนึ่ง */
export function waistHigh(b: Body): boolean | null {
  if (b.waistCm === undefined) return null
  const byHeight = b.waistCm / b.heightCm >= 0.5
  if (b.sex === 'male') return byHeight || b.waistCm >= 90
  if (b.sex === 'female') return byHeight || b.waistCm >= 80
  return byHeight
}

/** ออกกำลังกายสม่ำเสมอตามนิยามของ ACSM: อย่างน้อย 30 นาที 3 วันต่อสัปดาห์ มาแล้ว 3 เดือน */
export const isRegular = (f: Fitness) => f.activeDays >= 3 && f.activeMinutes >= 30 && f.threeMonths

export const weeklyActiveMinutes = (f: Fitness) => f.activeDays * f.activeMinutes

export function strengthLevel(f: Fitness): Level {
  return f.strength === 'regular' ? 3 : f.strength === 'some' ? 2 : 1
}
export const LEVEL_LABEL: Record<Level, string> = { 1: 'เริ่มต้น', 2: 'มีพื้นฐาน', 3: 'ชำนาญ' }

export interface HrZones {
  max: number
  light: [number, number]
  moderate: [number, number]
  vigorous: [number, number]
  /** คิดจากชีพจรขณะพักที่วัดได้ */
  personal: boolean
}

/** สูตร Tanaka 208 − 0.7 × อายุ คลาดเคลื่อนได้ราว 10 ครั้งต่อนาที จึงแสดงเป็นช่วงเสมอ */
export function hrZones(age: number, restingHr?: number): HrZones {
  const max = Math.round(208 - 0.7 * age)
  if (restingHr !== undefined && restingHr < max - 40) {
    const at = (f: number) => Math.round(restingHr + (max - restingHr) * f)
    return { max, light: [at(0.3), at(0.39)], moderate: [at(0.4), at(0.59)], vigorous: [at(0.6), at(0.85)], personal: true }
  }
  const at = (f: number) => Math.round(max * f)
  return { max, light: [at(0.57), at(0.63)], moderate: [at(0.64), at(0.76)], vigorous: [at(0.77), at(0.92)], personal: false }
}
