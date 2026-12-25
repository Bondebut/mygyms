import type { CONDITIONS, FALLS, MEDS, Modality, Profile, SoreArea, SYMPTOMS, URGENT_SIGNS } from '../domain/schema'
import { healthFacts, type Intensity } from '../domain/screening'
import type { Equipment, Limitation, Muscle } from '../domain/types'

type Of<T extends readonly string[]> = Record<T[number], string>

export const URGENT_TEXT: Of<typeof URGENT_SIGNS> = {
  chestNow: 'เจ็บแน่นหน้าอก หรือหายใจไม่ทันทั้งที่นั่งอยู่เฉยๆ',
  stroke: 'หน้าเบี้ยว แขนขาอ่อนแรงข้างเดียว หรือพูดไม่ชัดที่เพิ่งเป็น แม้ตอนนี้หายแล้ว',
  cauda: 'อาการที่เพิ่งเริ่มเป็น ได้แก่ ชารอบก้นหรือขาหนีบ กลั้นปัสสาวะหรืออุจจาระไม่อยู่ หรือขาอ่อนแรง (ถ้าปัสสาวะเล็ดมานานแล้วไม่นับ)',
}

export const SYMPTOM_TEXT: Of<typeof SYMPTOMS> = {
  chest: 'เจ็บหรือแน่นหน้าอก คอ กราม หรือแขน เวลาออกแรงหรืออยู่เฉยๆ',
  breath: 'เหนื่อยหอบทั้งที่อยู่เฉยๆ หรือออกแรงนิดเดียว',
  dizzy: 'หน้ามืด เวียนหัว หรือเป็นลม',
  orthopnea: 'นอนราบแล้วหายใจไม่สะดวก หรือตื่นกลางดึกเพราะหอบ',
  swelling: 'ข้อเท้าบวมทั้งสองข้าง',
  palpitations: 'ใจสั่น หรือหัวใจเต้นเร็วโดยไม่มีสาเหตุ',
  claudication: 'ปวดหรือตึงน่อง หรือเป็นตะคริวที่น่องเวลาเดิน แต่พักแล้วหาย',
  murmur: 'แพทย์เคยบอกว่าเสียงหัวใจผิดปกติ ไม่ว่านานแค่ไหนแล้ว',
  fatigue: 'เหนื่อยกว่าเดิมมากเวลาทำงานบ้านหรือกิจวัตรปกติ',
}

export const CONDITION_TEXT: Of<typeof CONDITIONS> = {
  heart: 'โรคหัวใจ เส้นเลือดในสมองตีบหรือแตก (อัมพฤกษ์ อัมพาต) หรือเส้นเลือดที่ขาตีบ',
  diabetes: 'เบาหวาน',
  kidney: 'โรคไต',
  hypertension: 'ความดันโลหิตสูง',
  lung: 'หอบหืด ถุงลมโป่งพอง หรือโรคปอดอื่น',
  osteoporosis: 'กระดูกพรุนหรือกระดูกบาง',
  fracture: 'เคยกระดูกหักจากแรงเบาๆ หรือกระดูกสันหลังยุบ',
  eatingDisorder: 'กำลังเป็นหรือเคยเป็นโรคการกินผิดปกติ เช่น อดอาหารจนผอมมาก หรือกินแล้วล้วงคออาเจียน',
  surgery: 'ผ่าตัดหรือกระดูกหักภายใน 3 เดือนนี้',
  otherLimit: 'โรคหรืออาการอื่นที่แพทย์บอกให้จำกัดการออกแรง',
  unsure: 'ไม่แน่ใจว่ามีโรคหัวใจ เบาหวาน หรือโรคไตหรือไม่',
}

export const MED_TEXT: Of<typeof MEDS> = {
  heartRate: 'ยาหัวใจหรือยาความดันที่ทำให้หัวใจเต้นช้าลง เช่น อะทีโนลอล โพรพราโนลอล เมโทโพรลอล ถ้ากินยาหัวใจหรือยาความดันอยู่แต่ไม่แน่ใจ ให้เลือกข้อนี้',
  glucoseLowering: 'อินซูลิน หรือยาเบาหวานที่ทำให้น้ำตาลต่ำได้ เช่น ไกลเบนคลาไมด์ ไกลพิไซด์ ถ้ากินยาเบาหวานอยู่แต่ไม่แน่ใจ ให้เลือกข้อนี้',
}

/** ชื่อสั้นสำหรับหน้าสรุป */
export const MED_SHORT: Of<typeof MEDS> = { heartRate: 'ยาที่ทำให้หัวใจเต้นช้าลง', glucoseLowering: 'ยาที่ทำให้น้ำตาลต่ำได้' }

export const FALL_TEXT: Of<typeof FALLS> = {
  serious: 'ใน 12 เดือนที่ผ่านมา ล้มจนบาดเจ็บ ล้มเกินหนึ่งครั้ง ลุกเองไม่ไหว หรือหมดสติก่อนล้ม',
  fell: 'ล้มหนึ่งครั้งใน 12 เดือนที่ผ่านมา ไม่บาดเจ็บ',
  unsteady: 'รู้สึกไม่มั่นคงเวลายืนหรือเดิน',
  afraid: 'กังวลว่าจะหกล้ม',
}

export const LIMIT_TEXT: Record<Limitation, string> = {
  neck: 'คอ',
  shoulder: 'ไหล่',
  wrist: 'ข้อมือหรือข้อศอก',
  lowBack: 'หลังส่วนล่าง',
  hip: 'สะโพก',
  knee: 'เข่า',
  ankle: 'ข้อเท้าหรือเท้า',
}

export const GEAR_TEXT: Record<Equipment, string> = {
  household: 'เป้ใส่ของหรือขวดน้ำใช้แทนน้ำหนัก',
  step: 'ขั้นบันไดหรือแท่นสเต็ปที่มั่นคง',
  band: 'ยางยืด',
  dumbbell: 'ดัมเบล',
  kettlebell: 'เคตเทิลเบล',
  bench: 'ม้านั่งฝึก',
  barbell: 'บาร์เบลพร้อมแร็คและเซฟตี้บาร์',
  pullupBar: 'บาร์โหน',
  machine: 'เครื่องฝึกในยิม',
  treadmill: 'ลู่วิ่ง',
  bike: 'จักรยาน',
  elliptical: 'เครื่องเดินวงรี',
  rower: 'เครื่องกรรเชียงบก',
  pool: 'สระว่ายน้ำ',
}

export const MODALITY_TEXT: Record<Modality, string> = {
  walk: 'เดินเร็ว',
  jog: 'วิ่งเหยาะ',
  bike: 'ปั่นจักรยาน',
  elliptical: 'เดินวงรี',
  rower: 'กรรเชียงบก',
  swim: 'ว่ายน้ำ',
}

export const INTENSITY_TEXT: Record<Intensity, { name: string; feel: string; scale: string }> = {
  light: { name: 'เบา', feel: 'พูดคุยและร้องเพลงได้สบาย', scale: 'ความเหนื่อย 2 ถึง 4 จาก 10' },
  moderate: { name: 'ปานกลาง', feel: 'พูดเป็นประโยคได้ แต่ร้องเพลงไม่ไหว', scale: 'ความเหนื่อย 5 ถึง 6 จาก 10' },
  vigorous: { name: 'หนัก', feel: 'พูดได้ทีละไม่กี่คำ', scale: 'ความเหนื่อย 7 ถึง 8 จาก 10' },
}

export const SORE_TEXT: Record<SoreArea, string> = { legs: 'ขาและก้น', chest: 'อก', back: 'หลัง', shoulders: 'ไหล่', arms: 'แขน', core: 'แกนกลาง' }

export const MUSCLE_TEXT: Record<Muscle, string> = {
  quads: 'หน้าขา',
  hamstrings: 'หลังขา',
  glutes: 'ก้น',
  calves: 'น่อง',
  chest: 'อก',
  back: 'หลัง',
  shoulders: 'ไหล่',
  biceps: 'หน้าแขน',
  triceps: 'หลังแขน',
  core: 'แกนกลาง',
}

/** เรื่องที่ควรบอกแพทย์ ตรงกับสิ่งที่คำอนุญาตจะครอบคลุม */
export function factLines(p: Pick<Profile, 'body' | 'health'>): string[] {
  const eating = p.health.conditions.includes('eatingDisorder')
  const lines = healthFacts(p).map((f): string | null => {
    const [kind = '', name = ''] = f.split(':')
    if (kind === 'symptom') return SYMPTOM_TEXT[name as keyof typeof SYMPTOM_TEXT]
    if (kind === 'condition') return CONDITION_TEXT[name as keyof typeof CONDITION_TEXT]
    if (f === 'pregnant') return 'กำลังตั้งครรภ์'
    if (f === 'postpartum') return 'คลอดมาไม่เกิน 1 ปี'
    if (f === 'fallsSerious') return FALL_TEXT.serious
    if (f === 'bp140' || f === 'bp160') return p.body.bp ? `ความดัน ${p.body.bp.sys}/${p.body.bp.dia}` : null
    if (f === 'hr100') return `ชีพจรขณะพัก ${p.body.restingHr} ครั้งต่อนาที`
    if (f === 'bmi16') return eating ? null : 'น้ำหนักน้อยกว่าเกณฑ์มาก'
    return null
  })
  return [...new Set(lines.filter((x) => x !== null)), ...p.health.meds.map((m) => `ใช้${MED_SHORT[m]}`)]
}
