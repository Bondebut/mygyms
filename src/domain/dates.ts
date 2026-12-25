/** วันที่ทั้งหมดเก็บเป็นข้อความ ปปปป-ดด-วว ตามเวลาท้องถิ่นของผู้ใช้ และคิดเลขผ่าน UTC เพื่อไม่ให้เพี้ยนตามเขตเวลา */

const DAY = 86_400_000

export function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** วันตามเวลาท้องถิ่นที่เริ่มฝึก */
export const logDay = (l: { startedAt: string }) => toIsoDate(new Date(l.startedAt))

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

export const addDays = (iso: string, n: number) => new Date(utc(iso) + n * DAY).toISOString().slice(0, 10)

/** จำนวนวันจาก a ถึง b */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY)

export const weekday = (iso: string) => new Date(utc(iso)).getUTCDay()

export const DAY_NAMES = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'] as const
export const DAY_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'] as const
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'] as const

export function thaiDate(iso: string, withYear = false): string {
  const d = new Date(utc(iso))
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
  return withYear ? `${base} ${d.getUTCFullYear() + 543}` : base
}
