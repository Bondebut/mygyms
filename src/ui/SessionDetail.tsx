import { useState } from 'react'
import { getExercise } from '../domain/exercises'
import type { Block, Item, Session } from '../domain/plan'
import type { Fit } from '../domain/select'
import type { Level } from '../domain/types'
import { cardioDetail, cardioText, itemText } from './describe'
import { Coach } from './figure/Coach'
import { FigureStill } from './figure/Figure'
import { Dialog } from './kit'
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

/** รายการท่าทั้งหมดของการฝึกหนึ่งครั้ง แตะชื่อท่าเพื่อดูวิธีทำ ส่ง swap มาจึงเปลี่ยนท่าในแผนได้ */
export function SessionDetail({ session, swap }: { session: Session; swap?: { fit: Fit; level: Level; onPick: (from: string, to: string) => void } }) {
  const lifts = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items.map((i) => i.exerciseId) : []))
  const [show, setShow] = useState<string | null>(null)
  const row = (i: Item) => {
    const e = getExercise(i.exerciseId)
    return (
      <li key={i.exerciseId}>
        <button type="button" className="move" onClick={() => setShow(i.exerciseId)}>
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
    <div className="blocks">
      {session.blocks.map((b) => (
        <section key={b.type}>
          <h3>{BLOCK_NAME[b.type]}</h3>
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
                <p className="soft">ท่าใหม่จะใช้แทน{getExercise(show).name}ทุกครั้งที่เหลือในแผน ยกเลิกได้ที่หน้าข้อมูลของฉัน</p>
                <Swap
                  id={show}
                  fit={swap.fit}
                  level={swap.level}
                  taken={lifts}
                  onPick={(to) => {
                    swap.onPick(show, to)
                    setShow(null)
                  }}
                />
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
