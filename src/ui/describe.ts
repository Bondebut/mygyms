import { getExercise } from '../domain/exercises'
import type { CardioPlan, Item, Session } from '../domain/plan'
import type { Entry } from '../domain/schema'
import type { Intensity } from '../domain/screening'
import { INTENSITY_TEXT, MODALITY_TEXT } from './text'

export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function amountText(i: Item): string {
  const side = getExercise(i.exerciseId).perSide ? ' ต่อข้าง' : ''
  if (i.reps) return `${i.reps[0]} ถึง ${i.reps[1]} ครั้ง${side}`
  const sec = i.seconds ?? 0
  return `${sec >= 90 ? `${clock(sec)} นาที` : `${sec} วินาที`}${side}`
}
/** จำนวนท่าฝึก ไม่นับอบอุ่นร่างกาย คาร์ดิโอ และยืดเหยียด */
export const countMoves = (s: Session) => s.blocks.reduce((n, b) => n + (b.type === 'strength' || b.type === 'balance' ? b.items.length : 0), 0)

export const itemText = (i: Item) => (i.sets > 1 ? `${i.sets} เซ็ต เซ็ตละ ${amountText(i)}` : amountText(i))

/** เดินที่ยังร้องเพลงได้ไม่ใช่เดินเร็ว ชื่อต้องตรงกับความหนัก */
export const paceName = (c: Pick<CardioPlan, 'modality'>, intensity: Intensity) => (c.modality === 'walk' && intensity === 'light' ? 'เดินสบายๆ' : MODALITY_TEXT[c.modality])

export function cardioText(c: CardioPlan): string {
  const name = c.modality === 'jog' && c.rounds ? 'เดินสลับวิ่งเหยาะ' : paceName(c, c.intensity)
  return `${name} ${c.minutes} นาที`
}
export function cardioDetail(c: CardioPlan): string {
  const { feel } = INTENSITY_TEXT[c.intensity]
  if (!c.rounds) return `ระดับ${INTENSITY_TEXT[c.intensity].name} ${feel}`
  const { count, hard, easy } = c.rounds
  return c.kind === 'walkjog' ? `เดิน ${easy} นาที สลับวิ่ง ${hard} นาที ทำ ${count} รอบ` : `เบา ${easy} นาที สลับหนัก ${hard} นาที ทำ ${count} รอบ`
}

export function setText(s: Entry['sets'][number]): string {
  const amount = s.sec !== undefined ? `${s.sec} วินาที` : `${s.reps ?? 0} ครั้ง`
  return s.kg ? `${amount} ที่ ${s.kg} กก.` : amount
}

/** ทุกเซ็ตของท่าในบรรทัดเดียว น้ำหนักเท่ากันทุกเซ็ตบอกครั้งเดียวพอ */
export function setsText(sets: Entry['sets']): string {
  const same = sets.every((s) => s.kg === sets[0]?.kg && (s.sec === undefined) === (sets[0]?.sec === undefined))
  if (!same || !sets[0]) return sets.map(setText).join(', ')
  const { kg, sec } = sets[0]
  return `${sets.map((s) => s.sec ?? s.reps ?? 0).join(', ')} ${sec !== undefined ? 'วินาที' : 'ครั้ง'}${kg ? ` ที่ ${kg} กก.` : ''}`
}
