import * as z from 'zod'
import { EQUIPMENT, LIMITATIONS } from './types'

/**
 * รูปแบบข้อมูลที่ผู้ใช้กรอกและที่เก็บในเครื่อง
 * ไฟล์สำรองที่นำเข้าก็ต้องผ่านการตรวจชุดเดียวกันนี้
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}, 'วันที่ไม่ถูกต้อง')

/** อายุบรรลุนิติภาวะตามกฎหมายไทย เพราะต้องให้ความยินยอมเรื่องข้อมูลสุขภาพด้วยตัวเองได้ (PDPA มาตรา 20) */
export const MIN_AGE = 20
export const MAX_AGE = 100
export const LIMITS = {
  heightCm: [120, 220],
  weightKg: [30, 250],
  waistCm: [45, 200],
  restingHr: [35, 180],
  systolic: [70, 250],
  diastolic: [40, 160],
} as const

const between = ([lo, hi]: readonly [number, number]) => z.number().min(lo).max(hi)

export const bodySchema = z.object({
  birthYear: z.number().int().min(1900).max(2100),
  sex: z.enum(['male', 'female', 'unspecified']),
  heightCm: between(LIMITS.heightCm),
  weightKg: between(LIMITS.weightKg),
  waistCm: between(LIMITS.waistCm).optional(),
  restingHr: between(LIMITS.restingHr).optional(),
  bp: z.object({ sys: between(LIMITS.systolic), dia: between(LIMITS.diastolic) }).refine((b) => b.sys > b.dia).optional(),
})
export type Body = z.infer<typeof bodySchema>

export const SYMPTOMS = ['chest', 'breath', 'dizzy', 'orthopnea', 'swelling', 'palpitations', 'claudication', 'murmur', 'fatigue'] as const
export const URGENT_SIGNS = ['chestNow', 'stroke', 'cauda'] as const
export const CONDITIONS = [
  'heart', 'diabetes', 'kidney', 'hypertension', 'lung', 'osteoporosis', 'fracture', 'eatingDisorder', 'surgery', 'otherLimit', 'unsure',
] as const
export const MEDS = ['heartRate', 'glucoseLowering'] as const
export const FALLS = ['serious', 'fell', 'unsteady', 'afraid'] as const

export const healthSchema = z.object({
  urgent: z.array(z.enum(URGENT_SIGNS)),
  symptoms: z.array(z.enum(SYMPTOMS)),
  conditions: z.array(z.enum(CONDITIONS)),
  meds: z.array(z.enum(MEDS)),
  maternity: z.enum(['none', 'pregnant', 'postpartum']),
  falls: z.array(z.enum(FALLS)),
  /** ลงไปนั่งหรือนอนกับพื้นแล้วลุกเองได้ */
  floorOk: z.boolean(),
  answeredOn: isoDate,
})
export type Health = z.infer<typeof healthSchema>

/** ผู้ใช้ยืนยันว่าพบแพทย์แล้ว และแพทย์อนุญาตถึงระดับไหน */
export const clearanceSchema = z.object({
  on: isoDate,
  upTo: z.enum(['light', 'moderate', 'vigorous']),
  /** เรื่องสุขภาพที่แพทย์รู้ตอนอนุญาต เรื่องที่เพิ่มมาทีหลังต้องยืนยันใหม่ */
  covers: z.array(z.string().min(1).max(40)).max(60),
})
export type Clearance = z.infer<typeof clearanceSchema>

export const MODALITIES = ['walk', 'jog', 'bike', 'elliptical', 'rower', 'swim'] as const
export type Modality = (typeof MODALITIES)[number]

export const fitnessSchema = z.object({
  activeDays: z.number().int().min(0).max(7),
  activeMinutes: z.number().int().min(0).max(300),
  /** ทำต่อเนื่องแบบนี้มาครบ 3 เดือนแล้ว */
  threeMonths: z.boolean(),
  strength: z.enum(['none', 'some', 'regular']),
  limitations: z.array(z.object({ part: z.enum(LIMITATIONS), now: z.boolean() })).max(LIMITATIONS.length),
})
export type Fitness = z.infer<typeof fitnessSchema>

export const setupSchema = z.object({
  equipment: z.array(z.enum(EQUIPMENT)),
  modality: z.enum(MODALITIES),
  /** 0 คือวันอาทิตย์ */
  days: z.array(z.number().int().min(0).max(6)).min(2).max(6).refine((d) => new Set(d).size === d.length),
  minutes: z.union([z.literal(20), z.literal(30), z.literal(45), z.literal(60), z.literal(75)]),
})
export type Setup = z.infer<typeof setupSchema>

export const profileSchema = z.object({ body: bodySchema, health: healthSchema, fitness: fitnessSchema, setup: setupSchema })
export type Profile = z.infer<typeof profileSchema>

export const GOALS = ['lose', 'muscle', 'strength', 'cardio', 'health', 'mobility'] as const
export type GoalType = (typeof GOALS)[number]

export const METRICS = ['weight', 'waist', 'pushups', 'chairStand', 'plank', 'continuous', 'singleLeg'] as const
export type Metric = (typeof METRICS)[number]

export const goalSchema = z.object({
  type: z.enum(GOALS),
  weeks: z.union([z.literal(8), z.literal(12), z.literal(16), z.literal(24)]),
  startOn: isoDate,
  /** แผนสำเร็จรูปที่เลือก ไม่มีคือให้แอปจัดให้ */
  template: z.string().min(1).max(40).optional(),
  /** เป้าหมายที่วัดเป็นตัวเลข ถ้าไม่ตั้งจะนับจำนวนครั้งที่ฝึกแทน */
  outcome: z.object({ metric: z.enum(METRICS), from: z.number().min(0).max(1000), to: z.number().min(0).max(1000) }).optional(),
})
export type Goal = z.infer<typeof goalSchema>

const id = z.string().min(1).max(60)

export const setLogSchema = z.object({
  reps: z.number().int().min(0).max(200).optional(),
  sec: z.number().int().min(0).max(3600).optional(),
  kg: z.number().min(0).max(500).optional(),
})
export const entrySchema = z.object({
  exerciseId: id,
  /** ช่วงจำนวนครั้งที่แผนกำหนดในวันนั้น */
  target: z.tuple([z.number(), z.number()]).optional(),
  /** จำนวนเซ็ตที่แผนกำหนด ใช้ดูว่าทำครบจริงก่อนเพิ่มน้ำหนัก */
  planned: z.number().int().min(1).max(12).optional(),
  sets: z.array(setLogSchema).max(12),
  feel: z.enum(['easy', 'right', 'hard']).optional(),
  pain: z.number().int().min(0).max(10).optional(),
})
export type Entry = z.infer<typeof entrySchema>

export const logSchema = z.object({
  id,
  sessionId: id,
  week: z.number().int().min(1).max(60),
  title: z.string().max(80),
  startedAt: z.iso.datetime(),
  minutes: z.number().min(0).max(600),
  light: z.boolean(),
  entries: z.array(entrySchema).max(30),
  cardio: z.object({ modality: z.enum(MODALITIES), intensity: z.enum(['light', 'moderate', 'vigorous']), minutes: z.number().min(0).max(600), vigorousMinutes: z.number().min(0).max(600) }).optional(),
  /** ความเหนื่อยรวม 0 ถึง 10 */
  effort: z.number().int().min(0).max(10).optional(),
  stopped: z.enum(['symptom', 'pain', 'time']).optional(),
})
export type SessionLog = z.infer<typeof logSchema>

export const measureSchema = z.object({ id, on: isoDate, metric: z.enum(METRICS), value: z.number().min(0).max(1000) })
export type Measure = z.infer<typeof measureSchema>

export const SORE_AREAS = ['legs', 'chest', 'back', 'shoulders', 'arms', 'core'] as const
export type SoreArea = (typeof SORE_AREAS)[number]

/** ปรับการฝึกเฉพาะครั้งเดียว แผนหลักไม่เปลี่ยน */
export const adaptSchema = z.object({
  /** มีเวลาแค่กี่นาที */
  minutes: z.union([z.literal(15), z.literal(20), z.literal(30), z.literal(45), z.literal(60)]).optional(),
  /** วันนี้ไม่มีอุปกรณ์ */
  bodyweight: z.literal(true).optional(),
  /** ส่วนที่ยังปวดเมื่อยจากการฝึก */
  sore: z.array(z.enum(SORE_AREAS)).max(SORE_AREAS.length).optional(),
})
export type Adapt = z.infer<typeof adaptSchema>

export const activeSchema = z.object({
  sessionId: id,
  startedAt: z.iso.datetime(),
  light: z.boolean(),
  step: z.number().int().min(0).max(100),
  entries: z.array(entrySchema).max(30),
  /** ท่าที่เปลี่ยนระหว่างฝึกครั้งนี้ มีผลกับแผนเมื่อจบการฝึก รายการท่าจึงไม่ขยับกลางคัน */
  swaps: z.record(id, id),
  /** ท่าใน swaps ที่เปลี่ยนเฉพาะครั้งนี้ แผนยังใช้ท่าเดิม */
  once: z.array(id).max(60).optional(),
  /** ท่าที่เลือกไว้ให้ทั้งแผน แล้วเปลี่ยนอีกทีเฉพาะครั้งนี้ */
  kept: z.record(id, id).optional(),
  /** ขั้นที่ผู้ใช้ตั้งใจจบหรือข้าม แอปจะไม่พากลับไปและไม่เตือน */
  closed: z.array(z.number().int().min(0).max(100)).max(100).optional(),
  adapt: adaptSchema.optional(),
  cardioDone: z.number().min(0).max(600).optional(),
  /** เวลาที่บันทึกผลล่าสุด ใช้เป็นเวลาจบเมื่อกลับมาปิดการฝึกทีหลัง */
  touchedAt: z.iso.datetime().optional(),
  /** นาฬิกาคาร์ดิโอ โหลดหน้าใหม่แล้วเวลายังเดินต่อ */
  timer: z.object({ step: z.number().int().min(0).max(100), done: z.number().min(0).max(86_400), since: z.iso.datetime().nullable() }).optional(),
})
export type ActiveSession = z.infer<typeof activeSchema>

export const stateSchema = z.object({
  v: z.literal(1),
  consentAt: z.iso.datetime().nullable(),
  profile: profileSchema.nullable(),
  clearance: clearanceSchema.nullable(),
  goal: goalSchema.nullable(),
  /** วันที่เลื่อนแผนเมื่อหยุดฝึกไปนาน */
  shiftDays: z.number().int().min(0).max(1000),
  /** ท่าที่ผู้ใช้เปลี่ยนเอง จากท่าเดิมไปท่าใหม่ */
  swaps: z.record(id, id),
  /** ท่าที่ทำแล้วเจ็บ แผนจะไม่เลือกอีก */
  excluded: z.array(id).max(200),
  logs: z.array(logSchema).max(5000),
  measures: z.array(measureSchema).max(5000),
  active: activeSchema.nullable(),
  /** ล็อกแผนไว้จนกว่าจะพบแพทย์ */
  holdSince: isoDate.nullable(),
  /** การฝึกที่ปรับไว้สำหรับวันเดียว ใช้ได้เฉพาะวันที่ระบุ */
  tweak: adaptSchema.extend({ sessionId: id, on: isoDate }).optional(),
  /** น้ำหนักบาร์ที่ใช้คิดแผ่นน้ำหนัก */
  barKg: z.number().min(1).max(50).optional(),
})
export type AppState = z.infer<typeof stateSchema>
