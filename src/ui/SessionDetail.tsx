import { useRef, useState } from 'react'
import { getExercise } from '../domain/exercises'
import type { Block, Item, Session } from '../domain/plan'
import type { Fit } from '../domain/select'
import type { Level } from '../domain/types'
import { cardioDetail, cardioText, itemText } from './describe'
import { Coach } from './figure/Coach'
import { FigureStill } from './figure/Figure'
import { Button, Dialog } from './kit'
import { go } from './route'
import { Swap } from './Swap'
import { MUSCLE_TEXT } from './text'

const BLOCK_NAME: Record<Block['type'], string> = { warmup: 'อบอุ่นร่างกาย', balance: 'ฝึกทรงตัว', strength: 'ฝึกกล้ามเนื้อ', cardio: 'คาร์ดิโอ', cooldown: 'ผ่อนแรงและยืดเหยียด' }

export function HowTo({ id }: { id: string }) {
  const e = getExercise(id)
  return (
    <div className="howto">
      <ol>
        {e.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="note">{e.watch}</p>
      {e.muscles.length > 0 && <p className="soft">ใช้{e.muscles.map((m) => MUSCLE_TEXT[m]).join(' ')}เป็นหลัก</p>}
    </div>
  )
}

interface PlanSwap {
  fit: Fit
  level: Level
  /** มีการฝึกค้างอยู่ เปลี่ยนแผนตอนนี้รายการท่าที่กำลังทำจะขยับ */
  busy: boolean
  onPick: (from: string, to: string) => void
}

/** รายการท่าทั้งหมดของการฝึกหนึ่งครั้ง แตะชื่อท่าเพื่อดูวิธีทำ ส่ง swap มาจึงเปลี่ยนท่าในแผนได้ */
export function SessionDetail({ session, swap }: { session: Session; swap?: PlanSwap }) {
  const lifts = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items.map((i) => i.exerciseId) : []))
  const [show, setShow] = useState<string | null>(null)
  const [said, setSaid] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const pick = (from: string, to: string) => {
    swap?.onPick(from, to)
    setShow(null)
    setSaid(`เปลี่ยนท่า ${getExercise(from).name} เป็น ${getExercise(to).name} ในแผนแล้ว`)
    // แถวเดิมหายไปแล้ว พาโฟกัสไปที่ท่าใหม่หลังกล่องปิด
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-move="${to}"]`)?.focus())
  }
  const row = (i: Item) => {
    const e = getExercise(i.exerciseId)
    return (
      <li key={i.exerciseId}>
        <button type="button" className="move" data-move={i.exerciseId} onClick={() => setShow(i.exerciseId)}>
          <FigureStill id={i.exerciseId} />
          <span>
            <span className="move-name">{e.name}</span>
            <span className="soft">{itemText(i)}</span>
          </span>
          <span className="move-how">วิธีทำ</span>
        </button>
      </li>
    )
  }
  return (
    <div className="blocks" ref={list}>
      {session.blocks.map((b) => (
        <section key={b.type}>
          <h3>{BLOCK_NAME[b.type]}</h3>
          {swap && b.type === 'strength' && (
            <p className="soft said" role="status">
              {said}
            </p>
          )}
          {b.type === 'cardio' ? (
            <p>
              {cardioText(b.cardio)}
              <span className="soft">{cardioDetail(b.cardio)}</span>
            </p>
          ) : (
            <ul className="moves">{b.items.map(row)}</ul>
          )}
        </section>
      ))}
      <Dialog open={show !== null} onClose={() => setShow(null)} title={show ? getExercise(show).name : ''}>
        {show && (
          <>
            <Coach id={show} name={getExercise(show).name} />
            <HowTo id={show} />
            {swap && lifts.includes(show) && (
              <details>
                <summary>เปลี่ยนท่านี้ในแผน</summary>
                {swap.busy ? (
                  <>
                    <p>มีการฝึกที่ยังไม่จบ ฝึกต่อหรือปิดการฝึกนั้นก่อน แล้วจึงเปลี่ยนท่าในแผนได้</p>
                    <Button tone="plain" onClick={() => go('today')}>
                      ไปที่การฝึกที่ค้างไว้
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="soft">ท่าใหม่จะใช้แทนท่า {getExercise(show).name} ทุกครั้งที่เหลือในแผน ยกเลิกได้ที่หน้าข้อมูลของฉัน</p>
                    <Swap id={show} fit={swap.fit} level={swap.level} focus={session.focus} taken={lifts} onPick={(to) => pick(show, to)} />
                  </>
                )}
              </details>
            )}
            <button type="button" className="btn btn-plain" onClick={() => setShow(null)}>
              ปิด
            </button>
          </>
        )}
      </Dialog>
    </div>
  )
}
