import { getExercise } from '../../domain/exercises'
import type { Block, CardioPlan, Item } from '../../domain/plan'
import { PAIN_OK } from '../../domain/progression'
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

type Going = Pick<ActiveSession, 'step' | 'entries' | 'swaps' | 'cardioDone' | 'closed' | 'timer'>

const doingNow = (item: Item, a: Going) => a.swaps[item.exerciseId] ?? item.exerciseId
const entryOf = (item: Item, a: Going) => a.entries.find((e) => e.exerciseId === doingNow(item, a))
const isDone = (s: Step, a: Going) => (s.kind === 'move' ? (entryOf(s.item, a)?.sets.length ?? 0) >= s.item.sets : s.kind === 'cardio' && (a.cardioDone ?? 0) > 0)
/** ผู้ใช้ตั้งใจจบหรือข้ามไปแล้ว รวมถึงท่าที่ข้ามเพราะเจ็บ */
const isClosed = (s: Step, i: number, a: Going) => a.closed?.includes(i) === true || (s.kind === 'move' && (entryOf(s.item, a)?.pain ?? 0) > PAIN_OK)

/** ขั้นถัดไปที่ยังไม่เสร็จ ท่าที่ทำครบแล้วหรือตั้งใจจบแล้วเพราะสลับลำดับจะถูกข้ามให้ */
export function nextOpen(steps: readonly Step[], a: Going): number {
  const at = steps.findIndex((s, i) => i > a.step && !isDone(s, a) && !isClosed(s, i, a))
  return at === -1 ? steps.length : at
}

/** ท่าหรือคาร์ดิโอที่ยังทำไม่ครบ และผู้ใช้ไม่ได้ตั้งใจจบไว้ */
export const isLeft = (s: Step, i: number, a: Going): boolean => s.kind !== 'flow' && !isDone(s, a) && !isClosed(s, i, a)

const nameOf = (s: Step, a: Going) => (s.kind === 'flow' ? (s.type === 'warmup' ? 'อบอุ่นร่างกาย' : 'ผ่อนแรงและยืดเหยียด') : s.kind === 'cardio' ? cardioText(s.cardio) : getExercise(doingNow(s.item, a)).name)

function stateOf(s: Step, i: number, a: Going): string {
  if (s.kind === 'move') {
    const e = entryOf(s.item, a)
    return (e?.pain ?? 0) > PAIN_OK && !e?.sets.length ? 'ข้ามเพราะเจ็บ' : `${e?.sets.length ?? 0} จาก ${s.item.sets} เซ็ต`
  }
  return i === a.step ? 'กำลังทำ' : isClosed(s, i, a) ? 'ข้ามแล้ว' : ''
}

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
              <span className="soft">{stateOf(s, i, active)}</span>
            )}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** เตือนก่อนจบว่ายังเหลืออะไร เลือกไม่ทำก็ได้ */
export function Skipped({ steps, active, onJump }: { steps: readonly Step[]; active: Going; onJump: (i: number) => void }) {
  const left = steps.flatMap((s, i) => (isLeft(s, i, active) ? [{ s, i, name: nameOf(s, active) }] : []))
  const timedAt = (i: number) => (active.timer?.step === i ? Math.floor(active.timer.done / 60) : 0)
  // ทำไปแล้วแต่ยังไม่ได้บันทึกสำคัญกว่าท่าที่ยังไม่ได้ทำ
  const first = left.find((x) => timedAt(x.i) > 0) ?? left[0]
  if (!first) return null
  const text = ({ s, i, name }: (typeof left)[number]) => {
    const sets = s.kind === 'move' ? (entryOf(s.item, active)?.sets.length ?? 0) : 0
    const timed = timedAt(i)
    return `${name}${s.kind === 'move' && sets > 0 ? ` (ทำไป ${sets} จาก ${s.item.sets} เซ็ต)` : ''}${timed > 0 ? ` (จับเวลาไว้ ${timed} นาที ยังไม่ได้บันทึก)` : ''}`
  }
  return (
    <div className="note">
      <p>
        ยังเหลือ {left.length} รายการ: {left.map(text).join(', ')}
      </p>
      <Button tone="plain" onClick={() => onJump(first.i)}>
        กลับไปทำ{first.s.kind === 'move' ? 'ท่า ' : 'คาร์ดิโอ '}
        {first.name}
      </Button>
    </div>
  )
}
