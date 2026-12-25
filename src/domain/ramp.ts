import type { Exercise, Pattern } from './types'

/** เซ็ตอุ่นเครื่องและการใส่แผ่นน้ำหนัก สัดส่วนเป็นค่าที่แอปเลือก ไม่นับเป็นเซ็ตฝึก */

export interface RampSet {
  kg: number
  reps: number
}

export const BAR_CHOICES = [20, 15, 12.5, 10, 7.5, 5] as const
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const

const MAIN: ReadonlySet<Pattern> = new Set(['squat', 'lunge', 'hinge', 'push-h', 'push-v', 'pull-h', 'pull-v', 'hip'])

/** ท่าที่ใช้บาร์เบลเท่านั้น น้ำหนักที่บันทึกรวมน้ำหนักบาร์แล้ว */
export const isBarbell = (e: Exercise) => e.gear.length > 0 && e.gear.every((g) => g.includes('barbell'))

/** น้ำหนักเบากว่านี้ใช้เซ็ตแรกอุ่นเครื่องได้เลย */
const LEAST = 10

export function rampSets(kg: number, e: Exercise, bar = 20): RampSet[] {
  if (!e.loadable || e.minor || !MAIN.has(e.pattern)) return []
  const barbell = isBarbell(e)
  const step = barbell ? 2.5 : kg < 20 ? 1 : 2.5
  const down = (x: number) => Math.floor(x / step) * step
  const wanted: RampSet[] = barbell
    ? [
        { kg: bar, reps: 8 },
        { kg: Math.max(bar, bar + down(kg * 0.6 - bar)), reps: 5 },
        { kg: Math.max(bar, bar + down(kg * 0.8 - bar)), reps: 3 },
      ]
    : kg >= LEAST
      ? [
          { kg: down(kg * 0.5), reps: 8 },
          ...(kg >= 20 ? [{ kg: down(kg * 0.75), reps: 4 }] : []),
        ]
      : []
  // น้ำหนักซ้ำกันหรือใกล้น้ำหนักจริงเกินไปไม่ต้องทำ
  return wanted.filter((s, i, all) => s.kg > 0 && s.kg <= kg * 0.9 && s.kg > (all[i - 1]?.kg ?? 0))
}

export interface Loading {
  /** แผ่นที่ใส่ต่อข้าง หนักก่อน */
  side: number[]
  /** น้ำหนักที่ได้จริงเมื่อใส่แผ่นตามนี้ */
  total: number
}

/** null คือเบากว่าบาร์เปล่า */
export function platesFor(kg: number, bar = 20): Loading | null {
  if (kg < bar) return null
  let left = Math.round(((kg - bar) / 2) * 100) / 100
  const side: number[] = []
  for (const p of PLATES) {
    while (left >= p) {
      side.push(p)
      left = Math.round((left - p) * 100) / 100
    }
  }
  return { side, total: bar + side.reduce((t, p) => t + p, 0) * 2 }
}
