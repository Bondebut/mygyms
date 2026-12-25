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

/** สัญญาณหยุดฝึกขณะตั้งครรภ์ (ACOG 2020) และข้อควรระวังหลังคลอด (CSEP 2025) */
export const PREGNANCY_FLAGS = ['bleeding', 'contractions', 'fluid', 'calf', 'headache', 'weak'] as const
export const POSTPARTUM_FLAGS = ['moreBleeding', 'wound', 'calf', 'headache'] as const
export type MaternityFlag = (typeof PREGNANCY_FLAGS)[number] | (typeof POSTPARTUM_FLAGS)[number]
export const maternityFlags = (p: Pick<Permit, 'pregnant' | 'maternity'>): readonly MaternityFlag[] => (p.pregnant ? PREGNANCY_FLAGS : p.maternity ? POSTPARTUM_FLAGS : [])
export const MATERNITY_FLAG_TEXT: Record<MaternityFlag, string> = {
  bleeding: 'เลือดออกทางช่องคลอด',
  contractions: 'ปวดท้อง หรือท้องแข็งเป็นจังหวะ',
  fluid: 'มีน้ำใสไหลจากช่องคลอด',
  calf: 'ปวดหรือบวมที่น่อง',
  headache: 'ปวดหัวมาก',
  weak: 'กล้ามเนื้ออ่อนแรงจนทรงตัวไม่ดี',
  moreBleeding: 'เลือดออกหรือน้ำคาวปลามากขึ้น',
  wound: 'เจ็บแผลผ่าคลอดหรือแผลฝีเย็บมากขึ้น',
}

export interface ReadinessAnswers {
  flags: (RedFlag | MaternityFlag)[]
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
    out.push(
      'ตรวจน้ำตาลก่อนฝึก ถ้าต่ำกว่า 90 มก./ดล. ให้กินของหวาน เช่น น้ำหวานหรือน้ำผลไม้ครึ่งแก้ว หรือกล้วย 1 ผล (คาร์โบไฮเดรต 15 ถึง 30 กรัม) แล้วตรวจซ้ำ เริ่มฝึกได้เมื่อถึง 90',
      'ถ้าน้ำตาลตั้งแต่ 250 ขึ้นไป ให้ตรวจคีโตน ถ้ามีคีโตน ไม่มีที่ตรวจ หรือรู้สึกไม่สบาย วันนี้ไม่ฝึก และทำตามที่แพทย์สั่ง',
      'เก็บน้ำหวานหรือลูกอมไว้ใกล้ตัว และระวังน้ำตาลต่ำในคืนหลังฝึก',
    )
  }
  if (outdoorCardio) {
    out.push('ถ้าออกกลางแจ้ง เปิดดู Air4Thai ก่อน ถ้าเป็นสีส้มขึ้นไปให้ฝึกในอาคาร และเลี่ยงช่วงแดดจัด')
  }
  out.push('เตรียมน้ำดื่ม ใส่รองเท้าที่กระชับ และเคลียร์พื้นที่รอบตัว')
  return out
}
