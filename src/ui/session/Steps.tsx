import { getExercise } from '../../domain/exercises'
import type { Block, CardioPlan, Item } from '../../domain/plan'
import type { ActiveSession } from '../../domain/schema'
import { cardioText } from '../describe'
import { Button, Icon } from '../kit'

export type Step =
  | { kind: 'flow'; type: 'warmup' | 'cooldown'; items: Item[] }
  | { kind: 'move'; item: Item }
  | { kind: 'cardio'; cardio: CardioPlan }

export const toSteps = (blocks: readonly Block[]): Step[] =>
  blocks.flatMap((b): Step[] => {
    if (b.type === 'cardio') return [{ kind: 'cardio', cardio: b.cardio }]
    if (b.type === 'warmup' || b.type === 'cooldown') return [{ kind: 'flow', type: b.type, items: b.items }]
    return b.items.map((item) => ({ kind: 'move', item }))
  })

type Going = Pick<ActiveSession, 'step' | 'entries' | 'swaps' | 'cardioDone'>

const doingNow = (item: Item, a: Going) => a.swaps[item.exerciseId] ?? item.exerciseId
const entryOf = (item: Item, a: Going) => a.entries.find((e) => e.exerciseId === doingNow(item, a))
const isDone = (s: Step, a: Going) => (s.kind === 'move' ? (entryOf(s.item, a)?.sets.length ?? 0) >= s.item.sets : s.kind === 'cardio' && (a.cardioDone ?? 0) > 0)

/** ขั้นถัดไปที่ยังไม่เสร็จ ท่าที่ทำครบไปแล้วเพราะสลับลำดับจะถูกข้ามให้ */
export function nextOpen(steps: readonly Step[], a: Going): number {
  const at = steps.findIndex((s, i) => i > a.step && !isDone(s, a))
  return at === -1 ? steps.length : at
}

/** ท่าที่ผ่านมาแล้วแต่ยังไม่ได้ทำเลย ท่าที่ข้ามเพราะเจ็บไม่นับ */
export function isSkipped(s: Step, a: Going): boolean {
  if (s.kind !== 'move') return false
  const e = entryOf(s.item, a)
  return !e?.sets.length && e?.pain === undefined
}

const nameOf = (s: Step, a: Going) => (s.kind === 'flow' ? (s.type === 'warmup' ? 'อบอุ่นร่างกาย' : 'ผ่อนแรงและยืดเหยียด') : s.kind === 'cardio' ? cardioText(s.cardio) : getExercise(doingNow(s.item, a)).name)

/** ทุกขั้นของการฝึกครั้งนี้ แตะเพื่อข้ามไปทำก่อน */
export function StepList({ steps, active, onPick }: { steps: readonly Step[]; active: Going; onPick: (i: number) => void }) {
  return (
    <ol className="step-list">
      {steps.map((s, i) => (
        <li key={i}>
          <button type="button" aria-current={i === active.step ? 'step' : undefined} onClick={() => onPick(i)}>
            <span className="move-name">{nameOf(s, active)}</span>
            {isDone(s, active) ? (
              <span className="did">
                <Icon name="check" />
                ทำแล้ว
              </span>
            ) : (
              <span className="soft">{s.kind === 'move' ? `${entryOf(s.item, active)?.sets.length ?? 0} จาก ${s.item.sets} เซ็ต` : i === active.step ? 'กำลังทำ' : ''}</span>
            )}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** เตือนก่อนจบว่ายังมีท่าที่ข้ามไว้ เลือกไม่ทำก็ได้ */
export function Skipped({ steps, active, onJump }: { steps: readonly Step[]; active: Going; onJump: (i: number) => void }) {
  const left = steps.flatMap((s, i) => (isSkipped(s, active) ? [{ i, name: nameOf(s, active) }] : []))
  const first = left[0]
  if (!first) return null
  return (
    <div className="note">
      <p>
        ยังไม่ได้ทำ {left.length} ท่า: {left.map((x) => x.name).join(', ')}
      </p>
      <Button tone="plain" onClick={() => onJump(first.i)}>
        กลับไปทำ{first.name}
      </Button>
    </div>
  )
}
