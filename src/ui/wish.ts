import type { GoalType } from '../domain/schema'

/** เป้าหมายที่แตะไว้ในหน้าแรก จำไว้ในหน่วยความจำของหน้านี้เท่านั้น ยังไม่บันทึกก่อนได้รับความยินยอม */
let wish: GoalType | null = null
export const setWish = (g: GoalType | null) => {
  wish = g
}
export const getWish = () => wish
