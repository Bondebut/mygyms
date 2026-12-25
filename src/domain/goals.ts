import { bmi } from './assessment'
import { daysBetween } from './dates'
import type { Body, Fitness, Goal, GoalType, Measure, Metric } from './schema'
import type { Permit } from './screening'
import type { SourceId } from './sources'
import type { Limitation } from './types'

export const GOAL_INFO: Record<GoalType, { name: string; about: string; metrics: Metric[] }> = {
  lose: { name: 'ลดน้ำหนัก', about: 'คาร์ดิโอสลับฝึกกล้ามเนื้อ เพื่อลดไขมันโดยรักษากล้ามเนื้อไว้', metrics: ['weight', 'waist'] },
  muscle: { name: 'เพิ่มกล้ามเนื้อ', about: 'ฝึกกล้ามเนื้อมัดใหญ่ให้ได้สัปดาห์ละสองครั้งเมื่อวันฝึกเว้นห่างกัน และเพิ่มจำนวนเซ็ตทีละน้อย', metrics: ['weight', 'pushups', 'chairStand'] },
  strength: { name: 'แข็งแรงขึ้น', about: 'เน้นท่าหลัก จำนวนครั้งน้อยลง พักนานขึ้น', metrics: ['pushups', 'chairStand', 'plank'] },
  cardio: { name: 'อึดขึ้น เหนื่อยช้าลง', about: 'เพิ่มเวลาคาร์ดิโอทีละไม่เกิน 10% พร้อมฝึกกล้ามเนื้อควบคู่ไปด้วย', metrics: ['continuous'] },
  health: { name: 'สุขภาพโดยรวม', about: 'คาร์ดิโอและฝึกกล้ามเนื้อตามที่ WHO แนะนำ พร้อมยืดเหยียดทุกครั้ง', metrics: ['waist', 'chairStand', 'continuous'] },
  mobility: { name: 'เคลื่อนไหวคล่อง ทรงตัวดี', about: 'ฝึกทรงตัว ยืดเหยียด และกล้ามเนื้อขา', metrics: ['singleLeg', 'chairStand'] },
}

export const METRIC_INFO: Record<Metric, { name: string; unit: string; how: string; step: number; min: number; max: number; down?: boolean; test?: boolean }> = {
  weight: { name: 'น้ำหนักตัว', unit: 'กก.', how: 'ชั่งตอนเช้าหลังเข้าห้องน้ำ ใส่เสื้อผ้าเบา สัปดาห์ละครั้งก็พอ', step: 0.1, min: 30, max: 250 },
  waist: { name: 'รอบเอว', unit: 'ซม.', how: 'ยืนหายใจออกปกติ วัดผ่านสะดือให้สายวัดขนานพื้น', step: 0.5, min: 45, max: 200, down: true },
  pushups: { name: 'วิดพื้นต่อเนื่อง', unit: 'ครั้ง', how: 'วิดพื้นหรือวิดพื้นวางเข่า ใช้แบบเดิมทุกครั้งที่วัด หยุดเมื่อท่าเริ่มเสีย', step: 1, min: 0, max: 100, test: true },
  chairStand: { name: 'ลุกนั่งเก้าอี้ใน 30 วินาที', unit: 'ครั้ง', how: 'วางเก้าอี้ที่ไม่มีล้อให้ชิดผนังก่อน นั่งกอดอก ลุกยืนจนสุดแล้วนั่งลง นับจำนวนครั้งที่ลุกได้ใน 30 วินาที', step: 1, min: 0, max: 50, test: true },
  plank: { name: 'แพลงก์ค้าง', unit: 'วินาที', how: 'ท่าแพลงก์ท่อนแขน หายใจปกติ หยุดเมื่อสะโพกตก', step: 5, min: 0, max: 600, test: true },
  continuous: { name: 'คาร์ดิโอต่อเนื่อง', unit: 'นาที', how: 'เดินเร็ว วิ่ง หรือปั่นโดยไม่หยุด ในระดับที่ยังพูดเป็นประโยคได้', step: 1, min: 0, max: 180, test: true },
  singleLeg: { name: 'ยืนขาเดียว', unit: 'วินาที', how: 'ยืนข้างผนัง ลืมตา จับเวลาจนเท้าแตะพื้นหรือมือแตะผนัง ใช้ข้างที่ทำได้น้อยกว่า', step: 1, min: 0, max: 120, test: true },
}

/** กก. ต่อสัปดาห์ */
export const LOSS_DEFAULT = 0.5
export const LOSS_MAX = 1
/** ค่าที่แอปเลือกเอง เพื่อไม่ให้น้ำหนักที่เพิ่มเป็นไขมันส่วนใหญ่ */
export const GAIN_MAX = 0.25
export const MIN_BMI = 18.5

export const lossLimitPerWeek = (weightKg: number) => Math.min(LOSS_MAX, weightKg * 0.01)

export const minHealthyWeight = (heightCm: number) => Math.ceil(MIN_BMI * (heightCm / 100) ** 2 * 10) / 10

export interface GoalOption {
  type: GoalType
  ok: boolean
  why?: string
}

export function goalOptions(body: Body, permit: Permit): GoalOption[] {
  const v = bmi(body)
  return (Object.keys(GOAL_INFO) as GoalType[]).map((type) => {
    if (type === 'lose') {
      if (!permit.weightTalkOk) return { type, ok: false, why: 'แอปไม่ตั้งเป้าน้ำหนักให้ผู้ที่เคยเป็นโรคการกินผิดปกติ เลือกเป้าหมายอื่นที่ไม่เกี่ยวกับน้ำหนักได้' }
      if (permit.maternity) return { type, ok: false, why: 'ไม่แนะนำให้ตั้งเป้าลดน้ำหนักช่วงตั้งครรภ์และปีแรกหลังคลอด' }
      if (v < MIN_BMI) return { type, ok: false, why: 'น้ำหนักน้อยกว่าเกณฑ์อยู่แล้ว ถ้าน้ำหนักลดโดยไม่ได้ตั้งใจควรพบแพทย์' }
      if (v < 23) return { type, ok: false, why: 'น้ำหนักอยู่ในเกณฑ์ปกติแล้ว ถ้าอยากกระชับขึ้นให้เลือกเพิ่มกล้ามเนื้อหรือแข็งแรงขึ้น' }
    }
    if ((type === 'muscle' || type === 'strength') && permit.maternity) {
      return { type, ok: false, why: 'ช่วงนี้เลือกสุขภาพโดยรวมหรือเคลื่อนไหวคล่องก่อน แผนยังมีการฝึกกล้ามเนื้อแบบเบาให้' }
    }
    return { type, ok: true }
  })
}

/** ส่วนที่ยังเจ็บอยู่ทำให้ทดสอบสมรรถภาพข้อนั้นไม่ได้ */
const TEST_LIMITS: Partial<Record<Metric, readonly Limitation[]>> = {
  pushups: ['shoulder', 'wrist'],
  plank: ['shoulder', 'wrist', 'lowBack'],
  chairStand: ['knee', 'hip'],
  continuous: [],
  singleLeg: ['ankle', 'knee', 'hip'],
}

/** ทดสอบสมรรถภาพข้อนี้ด้วยตัวเองได้หรือไม่ ใช้ทั้งตอนตั้งเป้าและตอนบันทึกค่า */
export function testOk(m: Metric, permit: Permit, limitations: Fitness['limitations']): boolean {
  if (!permit.selfTestOk || limitations.some((l) => l.now && TEST_LIMITS[m]?.includes(l.part))) return false
  if (m === 'pushups') return !permit.banned.has('floor')
  if (m === 'plank') return !permit.banned.has('floor') && !permit.banned.has('static-hold')
  return true
}

/** ตัววัดที่เลือกได้จริงสำหรับผู้ใช้คนนี้ */
export function metricOptions(type: GoalType, body: Body, permit: Permit, limitations: Fitness['limitations'] = []): Metric[] {
  return GOAL_INFO[type].metrics.filter((m) => {
    if (m === 'weight') return permit.weightTalkOk && !permit.maternity
    if (m === 'waist') return permit.weightTalkOk && !permit.maternity && bmi(body) >= 23
    return testOk(m, permit, limitations)
  })
}

export type Verdict = 'ok' | 'stretch' | 'no'
export interface GoalCheck {
  verdict: Verdict
  text: string
  /** ค่าหรือระยะเวลาที่แอปเสนอแทน */
  suggest?: { to?: number; weeks?: Goal['weeks'] }
  note?: string
  source?: SourceId
}

const WEEKS: Goal['weeks'][] = [8, 12, 16, 24]
const r1 = (n: number) => Math.round(n * 10) / 10

/** เป้าสูงสุดที่ถือว่าทำได้จริง สำหรับตัววัดที่ไม่ใช่น้ำหนัก */
function reachable(metric: Metric, from: number, weeks: number): { likely: number; max: number } {
  switch (metric) {
    case 'waist':
      return { likely: r1(from - weeks * 0.25), max: r1(from - weeks * 0.5) }
    case 'continuous': {
      // เพิ่มไม่เกิน 10% ต่อสัปดาห์
      const base = Math.max(from, 5)
      return { likely: Math.round(base * 1.06 ** weeks), max: Math.round(base * 1.1 ** weeks) }
    }
    case 'plank':
    case 'singleLeg':
      return { likely: Math.round(from + weeks * 2.5), max: Math.round(from + weeks * 5) }
    default:
      return { likely: Math.round(from + weeks * 0.5), max: Math.round(from + weeks) }
  }
}

/** ค่าเป้าหมายที่แอปเสนอไว้ก่อน */
export function suggestTarget(type: GoalType, metric: Metric, from: number, weeks: number, body: Body): number {
  const info = METRIC_INFO[metric]
  if (metric === 'weight') {
    if (type === 'lose') {
      const drop = Math.min(from * 0.05, weeks * LOSS_DEFAULT)
      return r1(Math.max(minHealthyWeight(body.heightCm), from - drop))
    }
    return r1(from + Math.min(weeks * 0.1, 2))
  }
  const t = reachable(metric, from, weeks).likely
  return Math.min(info.max, Math.max(info.min, t))
}

export function checkGoal(type: GoalType, outcome: NonNullable<Goal['outcome']>, weeks: Goal['weeks'], body: Body, permit: Permit, limitations: Fitness['limitations'] = []): GoalCheck {
  const { metric, from, to } = outcome
  const info = METRIC_INFO[metric]
  if (!metricOptions(type, body, permit, limitations).includes(metric)) return { verdict: 'no', text: 'ตัววัดนี้ใช้กับเป้าหมายหรือสุขภาพของคุณตอนนี้ไม่ได้' }
  if (to < info.min || to > info.max || from < info.min || from > info.max) {
    return { verdict: 'no', text: `ใส่ค่าระหว่าง ${info.min} ถึง ${info.max} ${info.unit}` }
  }

  if (metric === 'weight' && type === 'lose') {
    const floor = minHealthyWeight(body.heightCm)
    if (to >= from) return { verdict: 'no', text: 'น้ำหนักเป้าหมายต้องน้อยกว่าน้ำหนักตอนนี้' }
    if (to < floor) {
      return { verdict: 'no', text: `เป้านี้ต่ำกว่าเกณฑ์น้ำหนักปกติ ต่ำสุดที่ตั้งได้คือ ${floor} กก.`, suggest: { to: Math.max(floor, suggestTarget(type, metric, from, weeks, body)) }, source: 'thaiBmi' }
    }
    const drop = from - to
    if (bmi({ ...body, weightKg: from }) < 25 && drop > from * 0.05 + 0.05) {
      return { verdict: 'no', text: 'น้ำหนักเกินเพียงเล็กน้อย จึงตั้งเป้าลดได้ไม่เกิน 5% ของน้ำหนักตัว', suggest: { to: Math.max(floor, Math.ceil(from * 9.5 - 1e-9) / 10) } }
    }
    const rate = drop / weeks
    const limit = lossLimitPerWeek(from)
    if (rate > limit + 1e-9) {
      const longer = WEEKS.find((w) => w > weeks && drop / w <= limit)
      return {
        verdict: 'no',
        text: `ต้องลดสัปดาห์ละ ${r1(rate)} กก. ซึ่งเร็วเกินไป แอปรับได้ไม่เกิน ${r1(limit)} กก. ต่อสัปดาห์`,
        suggest: longer ? { weeks: longer } : { to: r1(Math.max(floor, from - weeks * LOSS_DEFAULT)) },
        source: 'weightRate',
      }
    }
    const note = drop > 3 ? 'การออกกำลังกายอย่างเดียวลดได้เฉลี่ยราว 2 ถึง 3 กก. เป้านี้ต้องปรับอาหารร่วมด้วย ปรึกษานักกำหนดอาหารได้' : undefined
    return {
      verdict: rate > LOSS_DEFAULT + 0.05 ? 'stretch' : 'ok',
      text: rate > LOSS_DEFAULT + 0.05 ? `สัปดาห์ละ ${r1(rate)} กก. ยังไม่เกินเกณฑ์ที่แนะนำ แต่ทำได้ยาก` : `สัปดาห์ละราว ${r1(rate)} กก. เป็นอัตราที่แนะนำ`,
      ...(note ? { note } : {}),
      source: note ? 'weightExercise' : 'weightRate',
    }
  }

  if (metric === 'weight') {
    if (to <= from) return { verdict: 'no', text: 'น้ำหนักเป้าหมายต้องมากกว่าน้ำหนักตอนนี้' }
    const rate = (to - from) / weeks
    if (rate > GAIN_MAX + 1e-9) {
      return { verdict: 'no', text: `เพิ่มเร็วเกินไป น้ำหนักที่ขึ้นจะเป็นไขมันมากกว่ากล้ามเนื้อ ตั้งได้ไม่เกิน ${r1(from + weeks * GAIN_MAX)} กก.`, suggest: { to: r1(from + weeks * GAIN_MAX) } }
    }
    const note = bmi({ ...body, weightKg: to }) >= 25 ? 'ที่น้ำหนักนี้ BMI จะเกิน 25 ให้วัดรอบเอวควบคู่ไปด้วย เพราะ BMI แยกกล้ามเนื้อกับไขมันไม่ได้' : undefined
    return { verdict: 'ok', text: `เพิ่มสัปดาห์ละราว ${Math.round(rate * 100) / 100} กก. ไม่เร็วเกินไปสำหรับการสร้างกล้ามเนื้อ`, ...(note ? { note } : {}) }
  }

  const { likely, max } = reachable(metric, from, weeks)
  const better = info.down ? to < from : to > from
  if (!better) return { verdict: 'no', text: info.down ? 'เป้าหมายต้องน้อยกว่าค่าตอนนี้' : 'เป้าหมายต้องมากกว่าค่าตอนนี้' }
  const beyond = (limit: number) => (info.down ? to < limit : to > limit)
  if (beyond(max)) return { verdict: 'no', text: `เป้านี้มากเกินไปสำหรับ ${weeks} สัปดาห์ ลองลดเป้าหรือขยายเวลา`, suggest: { to: likely } }
  if (beyond(likely)) return { verdict: 'stretch', text: 'ทำได้ถ้าฝึกครบเกือบทุกครั้ง' }
  return { verdict: 'ok', text: 'ถ้าฝึกสม่ำเสมอตามแผน แต่ผลของแต่ละคนต่างกัน' }
}

/** น้ำหนักลดเร็วกว่าเกณฑ์ปลอดภัย ดูจากค่าล่าสุดเทียบกับค่าที่ห่างไปอย่างน้อยสองสัปดาห์ */
export function lossTooFast(measures: readonly Measure[]): number | null {
  const list = measures.filter((m) => m.metric === 'weight').toSorted((a, b) => a.on.localeCompare(b.on))
  const last = list.at(-1)
  if (!last) return null
  const before = list.findLast((m) => daysBetween(m.on, last.on) >= 14)
  if (!before) return null
  const rate = ((before.value - last.value) / daysBetween(before.on, last.on)) * 7
  return rate > lossLimitPerWeek(before.value) + 0.05 ? r1(rate) : null
}
