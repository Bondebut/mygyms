import { ageOn, bmi, isRegular } from './assessment'
import { daysBetween } from './dates'
import type { Clearance, Profile } from './schema'
import type { SourceId } from './sources'
import type { Trait } from './types'

/**
 * คัดกรองก่อนออกกำลังกาย
 *
 * ใช้โครงของ ACSM ปี 2015: ออกกำลังกายสม่ำเสมออยู่หรือไม่ มีโรคหัวใจ เบาหวาน หรือโรคไตหรือไม่
 * มีอาการเตือนหรือไม่ แล้วเพิ่มด่านความดัน ชีพจร การตั้งครรภ์ และอายุ
 * คำถามเขียนขึ้นใหม่ ไม่ได้คัดลอก PAR-Q+ ซึ่งห้ามดัดแปลง
 */

const DISEASES = ['heart', 'diabetes', 'kidney', 'unsure'] as const

export type Intensity = 'light' | 'moderate' | 'vigorous'
const RANK: Record<Intensity, number> = { light: 0, moderate: 1, vigorous: 2 }
export const lower = (a: Intensity, b: Intensity): Intensity => (RANK[a] <= RANK[b] ? a : b)
export const within = (i: Intensity, cap: Intensity) => RANK[i] <= RANK[cap]

export interface Reason {
  id: string
  text: string
  source?: SourceId
}

export interface Permit {
  status: 'ok'
  ceiling: Intensity
  /** สัปดาห์แรกที่ใช้ความหนักระดับหนักได้ null คือไม่ใช้เลย */
  vigorousFromWeek: number | null
  /** สลับหนักเบาได้ เมื่อถึงสัปดาห์ที่อนุญาต */
  intervalsOk: boolean
  banned: ReadonlySet<Trait>
  /** ต้องมีช่วงฝึกทรงตัวทุกครั้งที่ฝึก */
  needsBalance: boolean
  /** แสดงช่วงชีพจรเป้าหมายได้ */
  heartRateOk: boolean
  selfTestOk: boolean
  /** ตั้งเป้าหรือบันทึกน้ำหนักตัวได้ */
  weightTalkOk: boolean
  pregnant: boolean
  maternity: boolean
  checksGlucose: boolean
  regular: boolean
  age: number
  notes: Reason[]
}

export type Screening =
  /** ต้องไปโรงพยาบาลหรือโทร 1669 */
  | { status: 'emergency'; reasons: Reason[] }
  /** ห้ามออกกำลังกายจนกว่าค่าที่วัดจะลดลง ใบอนุญาตจากแพทย์ก็ปลดไม่ได้ */
  | { status: 'blocked'; reasons: Reason[] }
  /** ต้องให้แพทย์ประเมินก่อน `renew` คือเคยมีคำอนุญาตแล้วแต่ใช้กับเรื่องนี้ไม่ได้ */
  | { status: 'clearance'; reasons: Reason[]; renew: boolean }
  /** คำตอบเก่าเกิน 12 เดือน */
  | { status: 'expired'; reasons: Reason[] }
  | Permit

export interface ScreeningInput {
  profile: Pick<Profile, 'body' | 'health' | 'fitness'>
  clearance: Clearance | null
  holdSince: string | null
  today: string
}

export const VALID_DAYS = 365
/** ต่ำกว่านี้ถือว่าผอมมาก ให้แพทย์ดูก่อนฝึก เป็นค่าที่แอปเลือกจากเกณฑ์ของ WHO */
const THIN = 16
const LOW = 18.5

/**
 * เรื่องสุขภาพทีละข้อ เก็บไว้กับคำอนุญาตของแพทย์
 * ถ้ามีข้อใหม่เพิ่มมาทีหลัง คำอนุญาตเดิมจะใช้กับข้อนั้นไม่ได้
 */
export function healthFacts({ body, health }: Pick<Profile, 'body' | 'health'>): string[] {
  const { bp, restingHr } = body
  const v = bmi(body)
  return [
    ...health.symptoms.map((x) => `symptom:${x}`),
    ...health.conditions.map((x) => `condition:${x}`),
    ...(health.maternity === 'none' ? [] : [health.maternity]),
    ...(health.falls.includes('serious') ? ['fallsSerious'] : []),
    ...(bp && (bp.sys >= 140 || bp.dia >= 90) ? ['bp140'] : []),
    ...(bp && (bp.sys >= 160 || bp.dia >= 100) ? ['bp160'] : []),
    ...(restingHr !== undefined && restingHr > 100 ? ['hr100'] : []),
    ...(v < THIN ? ['bmi16'] : []),
    ...(v < LOW && health.conditions.includes('eatingDisorder') ? ['lowEnergy'] : []),
  ]
}

export function clearanceValid(c: Clearance | null, today: string, holdSince: string | null): boolean {
  if (!c) return false
  const age = daysBetween(c.on, today)
  return age >= 0 && age <= VALID_DAYS && (holdSince === null || c.on >= holdSince)
}

export function screen({ profile, clearance, holdSince, today }: ScreeningInput): Screening {
  const { body, health, fitness } = profile
  const has = (c: (typeof health.conditions)[number]) => health.conditions.includes(c)

  if (health.urgent.length > 0) {
    return {
      status: 'emergency',
      reasons: health.urgent.map((u) => ({
        chestNow: { id: 'chestNow', text: 'กำลังเจ็บแน่นหน้าอกหรือหายใจไม่ทันอยู่ตอนนี้', source: 'niems' as const },
        stroke: { id: 'stroke', text: 'หน้าเบี้ยว แขนขาอ่อนแรงข้างเดียว หรือพูดไม่ชัดที่เพิ่งเป็น แม้ตอนนี้หายแล้ว', source: 'niems' as const },
        cauda: { id: 'cauda', text: 'เพิ่งเริ่มชารอบก้นหรือขาหนีบ กลั้นปัสสาวะหรืออุจจาระไม่อยู่ หรือขาอ่อนแรง', source: 'backpain' as const },
      })[u]),
    }
  }

  const blocked: Reason[] = []
  const { bp, restingHr } = body
  if (bp && (bp.sys >= 180 || bp.dia >= 110)) {
    blocked.push({ id: 'bp180', text: `ความดัน ${bp.sys}/${bp.dia} สูงเกินกว่าจะออกกำลังกายได้ นั่งพัก 5 นาทีแล้ววัดใหม่ ถ้ายังสูงให้พบแพทย์วันนี้`, source: 'bp' })
  }
  if (restingHr !== undefined && restingHr > 120) {
    blocked.push({ id: 'hr120', text: `ชีพจรขณะพัก ${restingHr} ครั้งต่อนาทีเร็วเกินกว่าจะออกกำลังกายได้ ให้พบแพทย์โดยเร็ว`, source: 'cardiacRehab' })
  }
  if (blocked.length) return { status: 'blocked', reasons: blocked }

  if (daysBetween(health.answeredOn, today) > VALID_DAYS) {
    return { status: 'expired', reasons: [{ id: 'expired', text: 'คำตอบเรื่องสุขภาพเก่าเกิน 12 เดือนแล้ว ตอบใหม่ก่อนฝึกต่อ', source: 'acsmScreen' }] }
  }

  const age = ageOn(body, today)
  const regular = isRegular(fitness)
  const cleared = clearanceValid(clearance, today, holdSince)
  const known = new Set(cleared ? clearance?.covers : [])
  /** แพทย์อนุญาตระดับหนัก โดยรู้เรื่องนี้แล้ว */
  const vigorousFor = (...facts: string[]) => cleared && clearance?.upTo === 'vigorous' && facts.every((f) => known.has(f))
  const knownDisease = has('heart') || has('diabetes') || has('kidney') || has('unsure')
  const pregnant = health.maternity === 'pregnant'
  const maternity = health.maternity !== 'none'
  const bpHigh = bp !== undefined && (bp.sys >= 160 || bp.dia >= 100)
  const bpRaised = bp !== undefined && (bp.sys >= 140 || bp.dia >= 90)

  const v = bmi(body)
  const thin = v < THIN || (v < LOW && has('eatingDisorder'))

  const need: (Reason & { facts: string[] })[] = []
  if (holdSince) need.push({ id: 'hold', facts: [], text: 'มีอาการเตือนก่อนหรือระหว่างฝึกครั้งก่อน ต้องให้แพทย์ประเมินก่อนกลับมาฝึก', source: 'acsmScreen' })
  if (health.symptoms.length) need.push({ id: 'symptoms', facts: health.symptoms.map((x) => `symptom:${x}`), text: 'มีอาการที่ควรให้แพทย์ดูก่อนเริ่มออกกำลังกาย', source: 'acsmScreen' })
  if (knownDisease && !regular) {
    need.push({
      id: 'disease',
      facts: DISEASES.filter(has).map((x) => `condition:${x}`),
      text: has('unsure') && !has('heart') && !has('diabetes') && !has('kidney')
        ? 'ยังไม่แน่ใจว่ามีโรคหัวใจ เบาหวาน หรือโรคไตหรือไม่ และยังไม่ได้ออกกำลังกายสม่ำเสมอ'
        : 'มีโรคหัวใจ เบาหวาน หรือโรคไต และยังไม่ได้ออกกำลังกายสม่ำเสมอ',
      source: 'acsmScreen',
    })
  }
  if (pregnant) need.push({ id: 'pregnant', facts: ['pregnant'], text: 'กำลังตั้งครรภ์ แพทย์ต้องดูก่อนว่าไม่มีข้อห้าม', source: 'pregnancy' })
  if (health.maternity === 'postpartum') need.push({ id: 'postpartum', facts: ['postpartum'], text: 'คลอดมาไม่เกิน 1 ปี ต้องแน่ใจว่าแผลหายและไม่มีข้อห้าม', source: 'postpartum' })
  if (health.falls.includes('serious')) need.push({ id: 'fallsHigh', facts: ['fallsSerious'], text: 'ล้มจนบาดเจ็บ ล้มซ้ำ ลุกเองไม่ไหว หรือหมดสติก่อนล้ม ควรตรวจหาสาเหตุก่อนเริ่มฝึก', source: 'falls' })
  if (has('surgery')) need.push({ id: 'surgery', facts: ['condition:surgery'], text: 'ผ่าตัดหรือกระดูกหักภายใน 3 เดือนที่ผ่านมา' })
  if (has('fracture')) need.push({ id: 'fracture', facts: ['condition:fracture'], text: 'เคยกระดูกหักจากแรงเบาๆ หรือกระดูกสันหลังยุบ', source: 'osteoporosis' })
  if (has('otherLimit')) need.push({ id: 'otherLimit', facts: ['condition:otherLimit'], text: 'แพทย์เคยบอกให้จำกัดการออกกำลังกาย' })
  if (bpHigh) need.push({ id: 'bp160', facts: ['bp160'], text: `ความดัน ${bp.sys}/${bp.dia} สูง ควรให้แพทย์ปรับการรักษาก่อน`, source: 'bp' })
  if (restingHr !== undefined && restingHr > 100) {
    need.push({ id: 'hr100', facts: ['hr100'], text: `ชีพจรขณะพัก ${restingHr} ครั้งต่อนาที ถ้านั่งพักแล้ววัดใหม่ยังเกิน 100 ให้พบแพทย์`, source: 'cardiacRehab' })
  }
  if (thin) {
    need.push(
      has('eatingDisorder')
        ? { id: 'lowEnergy', facts: v < THIN ? ['bmi16', 'lowEnergy'] : ['lowEnergy'], text: 'กำลังเป็นหรือเคยเป็นโรคการกินผิดปกติ และร่างกายอาจได้พลังงานไม่พอสำหรับการฝึก' }
        : { id: 'thin', facts: ['bmi16'], text: 'น้ำหนักน้อยกว่าเกณฑ์มาก ร่างกายอาจได้พลังงานไม่พอสำหรับการฝึก', source: 'thaiBmi' },
    )
  }
  const ask = (reasons: Reason[]): Screening => ({ status: 'clearance', reasons, renew: clearance !== null })
  if (need.length && !(cleared && need.every((n) => n.facts.every((f) => known.has(f))))) return ask(need.map(({ facts: _drop, ...r }) => r))

  // ───────── ผ่านด่านแล้ว กำหนดเพดานความหนักและท่าที่ห้าม ─────────
  const notes: Reason[] = []
  const banned = new Set<Trait>()
  const ban = (...t: Trait[]) => t.forEach((x) => banned.add(x))
  let ceiling: Intensity = 'vigorous'

  if (cleared && clearance) ceiling = lower(ceiling, clearance.upTo)
  if (need.length) ceiling = lower(ceiling, 'moderate')

  if (knownDisease && !vigorousFor(...DISEASES.filter(has).map((x) => `condition:${x}`))) {
    ceiling = lower(ceiling, 'moderate')
    if (need.length === 0) {
      notes.push({ id: 'disease-active', text: 'มีโรคประจำตัวแต่ฝึกสม่ำเสมออยู่แล้ว จึงฝึกระดับเบาถึงปานกลางต่อได้ ถ้าไม่ได้พบแพทย์เกิน 12 เดือน ควรนัดตรวจ', source: 'acsmScreen' })
    }
  }
  if (has('heart')) ban('heavy', 'static-hold', 'impact')
  if (has('diabetes')) {
    // แอปไม่รู้ว่ามีเบาหวานขึ้นตาหรือไม่ จึงกันท่ายกหนักและท่าหัวต่ำไว้จนกว่าแพทย์จะอนุญาตระดับหนัก
    if (!vigorousFor('condition:diabetes')) ban('heavy', 'inverted')
    notes.push({ id: 'diabetes', text: 'ใส่รองเท้าที่พอดีและตรวจเท้าหลังฝึก ถ้ามีเบาหวานขึ้นตา แผลที่เท้า หรือเท้าชา ให้ถามแพทย์ก่อนฝึก', source: 'diabetes' })
  }
  if (has('hypertension') || bpRaised) {
    ban('inverted')
    if (!vigorousFor(...(has('hypertension') ? ['condition:hypertension'] : []), ...(bpRaised ? ['bp140'] : []))) {
      ban('heavy')
      ceiling = lower(ceiling, 'moderate')
    }
    notes.push({ id: 'bp-breath', text: 'หายใจออกทุกครั้งที่ออกแรง ห้ามกลั้นหายใจเบ่ง และวัดความดันสม่ำเสมอ', source: 'bpTraining' })
  }
  if (has('lung')) {
    if (!regular) ceiling = lower(ceiling, 'moderate')
    notes.push({ id: 'lung', text: 'วางยาพ่นไว้ใกล้ตัวทุกครั้ง และย้ายเข้าในอาคารเมื่อฝุ่นสูง', source: 'pm25' })
  }
  if (has('osteoporosis') || has('fracture')) {
    ban('spinal-flexion', 'heavy', 'unsteady')
    if (has('fracture')) ban('impact')
    notes.push({ id: 'bone', text: 'แผนไม่มีท่าก้มงอหลังหรือบิดตัวแบบมีน้ำหนัก และมีช่วงฝึกทรงตัว', source: 'osteoporosis' })
  }
  if (pregnant) {
    ban('supine', 'prone', 'impact', 'unsteady', 'heavy', 'static-hold', 'inverted')
    notes.push({ id: 'pregnant-ok', text: 'แผนไม่มีท่านอนหงาย ท่านอนคว่ำ แรงกระแทก หรือยกหนัก และเหนื่อยไม่เกินระดับที่ยังพูดเป็นประโยคได้', source: 'pregnancy' })
  }
  if (health.maternity === 'postpartum') {
    ban('impact', 'heavy', 'static-hold')
    notes.push({ id: 'postpartum-ok', text: 'เริ่มเบาแล้วค่อยเพิ่ม และขมิบกล้ามเนื้ออุ้งเชิงกรานทุกวันตามที่แพทย์หรือพยาบาลแนะนำ', source: 'postpartum' })
  }

  const fallRisk = health.falls.length > 0
  if (age >= 65) {
    if (fitness.strength !== 'regular') ban('heavy')
    if (!regular) ban('impact')
    notes.push({ id: 'age65', text: 'ทุกครั้งที่ฝึกมีช่วงฝึกทรงตัว เพื่อลดโอกาสหกล้ม', source: 'who' })
  }
  if (fallRisk) {
    ban('unsteady', 'impact', 'inverted', 'heavy')
    ceiling = lower(ceiling, 'moderate')
    notes.push({ id: 'falls', text: 'เสี่ยงหกล้ม แผนตัดท่าที่เสียการทรงตัวง่ายออกแล้ว ฝึกข้างผนังหรือเคาน์เตอร์ที่จับได้ทันทีทุกท่า และควรให้นักกายภาพประเมินการทรงตัว', source: 'falls' })
  }
  if (!health.floorOk) ban('floor')

  if (v < LOW && !thin && !pregnant) {
    notes.push({ id: 'low', text: 'น้ำหนักน้อยกว่าเกณฑ์ กินให้พอกับแรงที่ใช้ ถ้าน้ำหนักลดโดยไม่ได้ตั้งใจควรพบแพทย์', source: 'thaiBmi' })
  }
  if (v >= 30) {
    ban('impact')
    notes.push({ id: 'bmi30', text: 'ใช้คาร์ดิโอแรงกระแทกต่ำก่อน เพื่อถนอมเข่าและข้อเท้า' })
  }
  if (age > 45 && !regular) {
    ceiling = lower(ceiling, 'moderate')
    notes.push({ id: 'age45', text: 'อายุเกิน 45 และยังไม่ชินกับการฝึกหนัก แผนจึงอยู่ที่ระดับปานกลาง ถ้าอยากฝึกหนักควรปรึกษาแพทย์ก่อน', source: 'parq' })
  }
  if (!regular && need.length === 0 && ceiling !== 'light') {
    notes.push({ id: 'ramp', text: 'เริ่มที่ระดับเบาถึงปานกลาง แล้วค่อยเพิ่มทีละน้อย', source: 'acsmScreen' })
  }

  // คำอนุญาตหมดอายุแล้ว ข้อจำกัดเดิมของแพทย์ต้องไม่หายไปเองเงียบๆ
  if (clearance && daysBetween(clearance.on, today) > VALID_DAYS && ceiling !== clearance.upTo && within(clearance.upTo, ceiling)) {
    return ask([{ id: 'limit', text: 'แพทย์เคยให้ออกแรงได้จำกัด และผ่านมาเกิน 12 เดือนแล้ว ถามแพทย์อีกครั้งว่าตอนนี้ทำได้ถึงระดับไหน' }])
  }

  return {
    status: 'ok',
    ceiling,
    // ให้คนที่ยังไม่ฝึกสม่ำเสมอผ่านช่วงปานกลาง 6 สัปดาห์ก่อน เป็นค่าที่แอปเลือกเผื่อไว้
    vigorousFromWeek: ceiling === 'vigorous' ? (regular ? 1 : 7) : null,
    intervalsOk: ceiling === 'vigorous' && v < 25,
    banned,
    needsBalance: age >= 65 || fallRisk || has('osteoporosis') || has('fracture'),
    heartRateOk: !health.meds.includes('heartRate') && !pregnant,
    selfTestOk: !bpHigh && !pregnant && need.length === 0,
    weightTalkOk: !has('eatingDisorder'),
    pregnant,
    maternity,
    checksGlucose: health.meds.includes('glucoseLowering'),
    regular,
    age,
    notes,
  }
}
