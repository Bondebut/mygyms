import type { CONDITIONS, FALLS, MEDS, Modality, SYMPTOMS, URGENT_SIGNS } from '../domain/schema'
import type { Intensity } from '../domain/screening'
import type { Equipment, Limitation, Muscle } from '../domain/types'

type Of<T extends readonly string[]> = Record<T[number], string>

export const URGENT_TEXT: Of<typeof URGENT_SIGNS> = {
  chestNow: 'เจ็บแน่นหน้าอก หรือหายใจไม่ทันทั้งที่นั่งอยู่เฉยๆ',
  stroke: 'หน้าเบี้ยว แขนขาอ่อนแรงข้างเดียว หรือพูดไม่ชัด ที่เพิ่งเป็น',
  cauda: 'ชารอบก้นหรือขาหนีบ กลั้นปัสสาวะหรืออุจจาระไม่ได้ หรือขาอ่อนแรงขึ้นใหม่',
}

export const SYMPTOM_TEXT: Of<typeof SYMPTOMS> = {
  chest: 'เจ็บหรือแน่นหน้าอก คอ กราม หรือแขน เวลาออกแรงหรืออยู่เฉยๆ',
  breath: 'เหนื่อยหอบทั้งที่อยู่เฉยๆ หรือออกแรงนิดเดียว',
  dizzy: 'หน้ามืด เวียนหัว หรือเป็นลม',
  orthopnea: 'นอนราบแล้วหายใจไม่สะดวก หรือตื่นกลางดึกเพราะหอบ',
  swelling: 'ข้อเท้าบวมทั้งสองข้าง',
  palpitations: 'ใจสั่น หรือหัวใจเต้นเร็วโดยไม่มีสาเหตุ',
  claudication: 'ปวดน่องเป็นตะคริวเวลาเดิน พักแล้วหาย',
  murmur: 'แพทย์เคยบอกว่ามีเสียงหัวใจผิดปกติ',
  fatigue: 'เหนื่อยกว่าเดิมมากเวลาทำงานบ้านหรือกิจวัตรปกติ',
}

export const CONDITION_TEXT: Of<typeof CONDITIONS> = {
  heart: 'โรคหัวใจ หลอดเลือดสมอง หรือหลอดเลือดส่วนปลาย',
  diabetes: 'เบาหวาน',
  kidney: 'โรคไต',
  hypertension: 'ความดันโลหิตสูง',
  lung: 'หอบหืด ถุงลมโป่งพอง หรือโรคปอดอื่น',
  osteoporosis: 'กระดูกพรุนหรือกระดูกบาง',
  fracture: 'เคยกระดูกหักจากแรงเบาๆ หรือกระดูกสันหลังยุบ',
  eatingDisorder: 'กำลังมีหรือเคยมีภาวะการกินผิดปกติ',
  surgery: 'ผ่าตัดหรือกระดูกหักภายใน 3 เดือนนี้',
  otherLimit: 'โรคหรืออาการอื่นที่แพทย์บอกให้จำกัดการออกแรง',
  unsure: 'ไม่แน่ใจว่ามีโรคหัวใจ เบาหวาน หรือโรคไตหรือไม่',
}

export const MED_TEXT: Of<typeof MEDS> = {
  heartRate: 'ยาที่ทำให้หัวใจเต้นช้าลง เช่น เบต้าบล็อกเกอร์',
  glucoseLowering: 'อินซูลิน หรือยาเบาหวานที่ทำให้น้ำตาลต่ำได้',
}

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
