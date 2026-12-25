import type { GoalType } from '../domain/schema'
import type { PlanTemplate } from '../domain/templates'
import { FigureStill } from './figure/Figure'

/** ท่าที่ใช้เป็นภาพหน้าปก เลือกให้แต่ละแผนดูออกว่าต่างกันอย่างไร */
const COVER: Record<string, readonly string[]> = {
  'home-start': ['bodyweight-squat', 'incline-pushup'],
  'daily-20': ['knee-pushup', 'hip-hinge'],
  'band-3': ['band-row', 'band-shoulder-press'],
  'lose-4': ['march', 'goblet-squat'],
  'walk-run': ['march', 'calf-raise'],
  'balance-3': ['single-leg-stand', 'sit-to-stand'],
  'dumbbell-3': ['db-shoulder-press', 'db-rdl'],
  'gym-start': ['leg-press', 'lat-pulldown'],
  'upper-lower-4': ['db-bench-press', 'cable-row'],
  'barbell-3': ['barbell-back-squat', 'barbell-deadlift'],
  'push-pull-legs': ['pullup', 'barbell-press'],
}
export const coverOf = (t: PlanTemplate): readonly string[] => COVER[t.id] ?? []

/** แผงไล่สีประจำเป้าหมาย มีภาพท่าวางเป็นอาร์ตบอร์ดสีขาว เป็นภาพประกอบ ไม่ต้องอ่านออกเสียง */
export function Boards({ tone, ids }: { tone: GoalType | 'auto'; ids: readonly string[] }) {
  return (
    <span className={`mesh boards ${tone}`} aria-hidden="true">
      {ids.map((id) => (
        <FigureStill key={id} id={id} />
      ))}
    </span>
  )
}
