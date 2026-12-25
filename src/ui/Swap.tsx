import { swapChoices, type Focus } from '../domain/plan'
import type { Fit } from '../domain/select'
import type { Level } from '../domain/types'
import { FigureStill } from './figure/Figure'

/** ท่าที่ใช้แทนได้ ผ่านกฎสุขภาพและมีอุปกรณ์แล้วทุกท่า */
export function Swap({ id, onPick, ...x }: { id: string; fit: Fit; level: Level; taken: readonly string[]; focus: Focus; onPick: (id: string) => void }) {
  const list = swapChoices(id, x)
  if (!list.length) return <p>ไม่มีท่าอื่นที่เหมาะกับอุปกรณ์และสุขภาพของคุณ</p>
  return (
    <ul className="moves">
      {list.slice(0, 8).map((x) => (
        <li key={x.id}>
          <button type="button" className="move" onClick={() => onPick(x.id)}>
            <FigureStill id={x.id} />
            <span className="move-name">{x.name}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
