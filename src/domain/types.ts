/** ชนิดข้อมูลกลางของโปรแกรมฝึก ส่วนข้อมูลที่ผู้ใช้กรอกอยู่ใน schema.ts */

export type Muscle =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'

export type Pattern =
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'hip'
  | 'push-h'
  | 'push-v'
  | 'pull-h'
  | 'pull-v'
  | 'arm-front'
  | 'arm-back'
  | 'core-front'
  | 'core-side'
  | 'calf'
  | 'balance'
  | 'warmup'
  | 'stretch'

export const LIMITATIONS = ['neck', 'shoulder', 'wrist', 'lowBack', 'hip', 'knee', 'ankle'] as const
export type Limitation = (typeof LIMITATIONS)[number]

export const EQUIPMENT = [
  'household',
  'step',
  'band',
  'dumbbell',
  'kettlebell',
  'bench',
  'barbell',
  'pullupBar',
  'machine',
  'treadmill',
  'bike',
  'elliptical',
  'rower',
  'pool',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

/** ลักษณะของท่าที่ใช้ตัดออกตามโรคประจำตัว อายุ หรือการตั้งครรภ์ */
export type Trait =
  | 'floor' // ต้องลงไปอยู่กับพื้น
  | 'supine' // นอนหงาย
  | 'prone' // นอนคว่ำ
  | 'inverted' // ศีรษะต่ำกว่าหัวใจ
  | 'overhead' // ยกน้ำหนักเหนือศีรษะ
  | 'unsteady' // เสี่ยงเสียการทรงตัวถ้าไม่มีที่จับ
  | 'spinal-flexion' // งอหรือบิดหลังช่วงท้าย
  | 'static-hold' // เกร็งค้าง
  | 'heavy' // ใช้บาร์เบลหรือน้ำหนักมาก
  | 'impact' // มีแรงกระแทก

export type Level = 1 | 2 | 3

export interface Exercise {
  id: string
  name: string
  en: string
  pattern: Pattern
  muscles: Muscle[]
  also?: Muscle[]
  /** ทางเลือกอุปกรณ์ ใช้ชุดใดชุดหนึ่งก็ได้ ชุดว่างคือไม่ต้องใช้อุปกรณ์ */
  gear: Equipment[][]
  level: Level
  mode: 'reps' | 'time'
  /** ทำทีละข้าง เวลาจึงเป็นสองเท่า */
  perSide?: boolean
  /** เพิ่มน้ำหนักได้ทีละน้อย */
  loadable?: boolean
  /** ห้ามใช้ถ้าเคยมีปัญหาที่ส่วนนี้ แม้ตอนนี้ไม่เจ็บแล้ว */
  avoid?: Limitation[]
  /** ห้ามใช้ถ้าตอนนี้ยังเจ็บส่วนนี้อยู่ */
  caution?: Limitation[]
  traits?: Trait[]
  /** แบบเบาที่สุดของท่าในกลุ่มเดียวกัน เลือกก่อนสำหรับผู้สูงอายุหรือผู้ที่ต้องเริ่มเบามาก */
  gentle?: boolean
  /** ท่าเสริมที่ใช้น้ำหนักเบา ไม่ใช้เป็นท่าหลัก */
  minor?: boolean
  steps: string[]
  watch: string
}
