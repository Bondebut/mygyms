import type { Permit } from './screening'

/** ถามก่อนฝึกทุกครั้ง */
export const RED_FLAGS = ['chest', 'breath', 'faint', 'palpitations'] as const
export type RedFlag = (typeof RED_FLAGS)[number]
export const RED_FLAG_TEXT: Record<RedFlag, string> = {
  chest: 'เจ็บหรือแน่นหน้าอก ร้าวไปคอ กราม หรือแขน',
  breath: 'หายใจลำบากกว่าปกติ',
  faint: 'หน้ามืด เวียนหัว หรือเพิ่งเป็นลม',
  palpitations: 'ใจสั่นหรือหัวใจเต้นผิดจังหวะ',
}

export const PREGNANCY_FLAGS = ['bleeding', 'contractions', 'fluid', 'calf', 'headache'] as const
export type PregnancyFlag = (typeof PREGNANCY_FLAGS)[number]
export const PREGNANCY_FLAG_TEXT: Record<PregnancyFlag, string> = {
  bleeding: 'เลือดออกทางช่องคลอด',
  contractions: 'ท้องแข็งเป็นจังหวะหรือเจ็บครรภ์',
  fluid: 'มีน้ำใสไหลจากช่องคลอด',
  calf: 'ปวดหรือบวมที่น่อง',
  headache: 'ปวดหัวมาก',
}

export interface ReadinessAnswers {
  flags: (RedFlag | PregnancyFlag)[]
  /** มีไข้หรือไม่สบายอยู่ หรือเพิ่งหายไม่ถึง 48 ชั่วโมง */
  sick: boolean
  energy: 'good' | 'low'
}

export type Readiness = 'stop' | 'rest' | 'light' | 'go'

export function readiness(a: ReadinessAnswers): Readiness {
  if (a.flags.length) return 'stop'
  if (a.sick) return 'rest'
  return a.energy === 'low' ? 'light' : 'go'
}

/** เรื่องที่ต้องเตรียมก่อนฝึก แยกตามผู้ใช้และชนิดการฝึก */
export function preparations(permit: Permit, outdoorCardio: boolean): string[] {
  const out: string[] = []
  if (permit.checksGlucose) {
    out.push('ตรวจน้ำตาลก่อนฝึก ถ้าต่ำกว่า 90 มก./ดล. ให้กินคาร์โบไฮเดรต 15 ถึง 30 กรัมก่อน ถ้าสูงกว่า 250 ให้ตรวจคีโตนและทำตามที่แพทย์สั่ง เก็บน้ำหวานไว้ใกล้ตัว')
  }
  if (outdoorCardio) {
    out.push('ถ้าออกกลางแจ้ง เปิดดู Air4Thai ก่อน ถ้าเป็นสีส้มขึ้นไปให้ฝึกในอาคาร และเลี่ยงช่วงแดดจัด')
  }
  out.push('เตรียมน้ำดื่ม ใส่รองเท้าที่กระชับ และเคลียร์พื้นที่รอบตัว')
  return out
}
