import { useEffect, useState, type ReactNode } from 'react'
import { getExercise } from '../../domain/exercises'
import type { Item } from '../../domain/plan'
import { clock } from '../describe'
import { Coach } from '../figure/Coach'
import { Button, Meter, PageTitle } from '../kit'
import { HowTo } from '../SessionDetail'
import { buzz, useClock } from '../useClock'

interface Beat {
  id: string
  seconds: number
  side?: 1 | 2
}
const beatsOf = (items: Item[]): Beat[] =>
  items.flatMap((i) => {
    const seconds = i.seconds ?? 30
    return getExercise(i.exerciseId).perSide
      ? [
          { id: i.exerciseId, seconds, side: 1 as const },
          { id: i.exerciseId, seconds, side: 2 as const },
        ]
      : [{ id: i.exerciseId, seconds }]
  })

/** ช่วงอบอุ่นร่างกายและยืดเหยียด นับถอยหลังทีละท่า หยุดหรือข้ามได้ตลอด */
export function Flow({ title, items, onDone, doneLabel, note }: { title: string; items: Item[]; onDone: () => void; doneLabel: string; note?: ReactNode }) {
  const beats = beatsOf(items)
  const ends = beats.map((_, i) => beats.slice(0, i + 1).reduce((sum, b) => sum + b.seconds, 0))
  const total = ends.at(-1) ?? 0
  // ข้ามท่าคือเลื่อนเวลาไปที่จุดเริ่มของท่าถัดไป
  const [skipped, setSkipped] = useState(0)
  const t = useClock()
  const position = t.elapsed + skipped
  const found = ends.findIndex((end) => position < end)
  const over = found === -1
  const at = over ? beats.length - 1 : found
  const beat = beats[at]

  useEffect(() => {
    if (at > 0 || over) buzz()
  }, [at, over])

  if (!beat) return null
  const left = (ends[at] ?? 0) - position
  const e = getExercise(beat.id)
  const next = beats[at + 1]
  const last = at === beats.length - 1
  return (
    <>
      <PageTitle focusKey={title}>{title}</PageTitle>
      {note}
      <Coach key={beat.id} id={beat.id} name={e.name} />
      <div aria-live="polite">
        <h2 className="move-title">
          {e.name}
          {beat.side && ` ข้างที่ ${beat.side}`}
        </h2>
      </div>
      <p className="timer" role="timer">
        {clock(left)}
      </p>
      <Meter value={position} max={total} label={`ท่าที่ ${at + 1} จาก ${beats.length}`} />
      <p className="soft">{next ? `ต่อไป ${getExercise(next.id).name}${next.side === 2 ? ' อีกข้าง' : ''}` : 'ท่าสุดท้าย'}</p>
      <div className="actions">
        {over ? null : t.running ? (
          <Button tone="plain" onClick={t.pause}>
            หยุดชั่วคราว
          </Button>
        ) : (
          <Button onClick={t.start}>{t.elapsed > 0 ? 'ทำต่อ' : 'เริ่มจับเวลา'}</Button>
        )}
        {!last && (
          <Button
            tone="plain"
            onClick={() => setSkipped(skipped + left)}
          >
            ท่าถัดไป
          </Button>
        )}
      </div>
      <details>
        <summary>วิธีทำ</summary>
        <HowTo id={beat.id} />
      </details>
      <Button tone={over ? 'main' : 'quiet'} className="wide" onClick={onDone}>
        {over ? doneLabel : `ข้าม แล้ว${doneLabel}`}
      </Button>
    </>
  )
}
