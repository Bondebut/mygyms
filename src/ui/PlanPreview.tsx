import { useState } from 'react'
import { DAY_SHORT } from '../domain/dates'
import { getExercise } from '../domain/exercises'
import type { Item, Session, Week } from '../domain/plan'
import { cardioDetail, cardioText, itemText } from './describe'
import { Coach } from './figure/Coach'
import { FigureStill } from './figure/Figure'

const items = (s: Session): Item[] => s.blocks.flatMap((b) => (b.type === 'cardio' || b.type === 'warmup' || b.type === 'cooldown' ? [] : b.items))
/** วันที่ไม่มีท่าฝึกกล้ามเนื้อ ให้ดูท่าอบอุ่นร่างกายหรือยืดเหยียดแทน */
const showable = (s: Session): Item[] => {
  const main = items(s)
  return main.length > 0 ? main : s.blocks.flatMap((b) => (b.type === 'cardio' ? [] : b.items))
}

/** ตัวอย่างหนึ่งสัปดาห์ เลือกวันแล้วแตะท่าเพื่อดูการเคลื่อนไหว */
export function PlanPreview({ week, startDay, title }: { week: Week; startDay: number; title: string }) {
  const sessions = week.sessions.toSorted((a, b) => ((a.weekday - startDay + 7) % 7) - ((b.weekday - startDay + 7) % 7))
  const [day, setDay] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const session = sessions[day] ?? sessions[0]
  if (!session) return null
  const list = showable(session)
  const show = list.find((i) => i.exerciseId === picked) ?? list[0]
  const cardio = session.blocks.find((b) => b.type === 'cardio')
  return (
    <section className="preview">
      <h2>{title}</h2>
      <div className="chips" role="group" aria-label="เลือกวัน">
        {sessions.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            aria-pressed={i === day}
            onClick={() => {
              setDay(i)
              setPicked(null)
            }}
          >
            <span className="chip-day">{DAY_SHORT[s.weekday]}</span> {s.title}
          </button>
        ))}
      </div>
      <div className="preview-body">
        {show && <Coach key={show.exerciseId} id={show.exerciseId} name={getExercise(show.exerciseId).name} />}
        <div>
          <p className="soft">
            {session.title} ราว {session.minutes} นาที รวมอบอุ่นร่างกายและยืดเหยียด
          </p>
          <ul className="moves">
            {list.map((i) => (
              <li key={i.exerciseId}>
                <button type="button" className="move" aria-pressed={i === show} onClick={() => setPicked(i.exerciseId)}>
                  <FigureStill id={i.exerciseId} />
                  <span>
                    <span className="move-name">{getExercise(i.exerciseId).name}</span>
                    <span className="soft">{itemText(i)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {cardio?.type === 'cardio' && (
            <p className="cardio-line">
              <strong>{cardioText(cardio.cardio)}</strong>
              <span className="soft">{cardioDetail(cardio.cardio)}</span>
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
