import { useEffect, useRef, useState } from 'react'
import { logDay, thaiDate } from '../domain/dates'
import { EXERCISE_BY_ID } from '../domain/exercises'
import type { SessionLog } from '../domain/schema'
import { noBreak } from '../domain/thai'
import { editLogSet, lastSetOf, putLog } from '../state/actions'
import { update } from '../state/store'
import { setText } from './describe'
import { Button, Dialog } from './kit'
import { SetEditor } from './SetEditor'

const nameOf = (id: string) => EXERCISE_BY_ID.get(id)?.name ?? id

/** หัวข้อที่รับโฟกัสเมื่อเนื้อหาในกล่องเปลี่ยน เพราะปุ่มที่เพิ่งกดหายไปแล้ว */
function Heading({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <h3 ref={ref} tabIndex={-1}>
      {children}
    </h3>
  )
}

/** ดูทุกเซ็ตของการฝึกที่ผ่านมา และแก้ตัวเลขที่ใส่ผิด เพราะมีผลกับน้ำหนักที่แนะนำครั้งต่อไป */
export function LogDialog({ log, onClose, onDelete }: { log: SessionLog | null; onClose: () => void; onDelete: (l: SessionLog) => void }) {
  const [at, setAt] = useState<{ id: string; index: number } | null>(null)
  const [said, setSaid] = useState<{ text: string; before?: SessionLog } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const close = () => {
    setAt(null)
    setSaid(null)
    onClose()
  }
  const back = (focus: string) => {
    setAt(null)
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(focus)?.focus())
  }
  const set = at ? log?.entries.find((e) => e.exerciseId === at.id)?.sets[at.index] : undefined
  const e = at ? EXERCISE_BY_ID.get(at.id) : undefined
  return (
    <Dialog open={log !== null} onClose={close} title={log ? noBreak(`${log.title} ${thaiDate(logDay(log), true)}`) : ''}>
      {log && at && set ? (
        <>
          <Heading>{`${nameOf(at.id)} เซ็ตที่ ${at.index + 1}`}</Heading>
          <SetEditor
            key={`${at.id}-${at.index}`}
            set={set}
            weighted={e?.loadable === true}
            perSide={e?.perSide === true}
            onSave={(next) => {
              update((s) => editLogSet(s, log.id, at.id, at.index, next))
              setSaid({ text: `แก้ท่า ${nameOf(at.id)} เซ็ตที่ ${at.index + 1} แล้ว` })
              back(`[data-set="${at.id}-${at.index}"]`)
            }}
            onDelete={
              lastSetOf(log)
                ? undefined
                : () => {
                    update((s) => editLogSet(s, log.id, at.id, at.index, null))
                    setSaid({ text: `ลบท่า ${nameOf(at.id)} เซ็ตที่ ${at.index + 1} แล้ว`, before: log })
                    back('.said button')
                  }
            }
            onClose={() => back(`[data-set="${at.id}-${at.index}"]`)}
          />
        </>
      ) : (
        log && (
          <div className="stack" ref={list}>
            {log.entries.some((x) => x.sets.length > 0) ? (
              <p className="soft">แตะเซ็ตที่ใส่ผิดเพื่อแก้ ตัวเลขใหม่จะใช้คิดน้ำหนักครั้งต่อไป</p>
            ) : (
              <p>ครั้งนี้ไม่ได้บันทึกเซ็ตไว้</p>
            )}
            <div className="said">
              <p role="status">{said?.text}</p>
              {said?.before && (
                <Button
                  tone="plain"
                  onClick={() => {
                    const { before } = said
                    if (before) update((s) => putLog(s, before))
                    setSaid({ text: 'เลิกลบแล้ว เซ็ตกลับมาเหมือนเดิม' })
                    back('.sets button')
                  }}
                >
                  เลิกทำ
                </Button>
              )}
            </div>
            {log.entries
              .filter((x) => x.sets.length > 0)
              .map((x) => (
                <section key={x.exerciseId}>
                  <h3>{nameOf(x.exerciseId)}</h3>
                  <ol className="sets past">
                    {x.sets.map((s, i) => (
                      <li key={i}>
                        <button type="button" data-set={`${x.exerciseId}-${i}`} onClick={() => setAt({ id: x.exerciseId, index: i })} aria-label={`แก้เซ็ต ${i + 1}: ${setText(s)}`}>
                          {setText(s)}
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            {log.cardio && <p>คาร์ดิโอ {log.cardio.minutes} นาที</p>}
            <div className="actions">
              <Button tone="plain" onClick={close}>
                ปิด
              </Button>
              <Button
                tone="quiet"
                onClick={() => {
                  close()
                  onDelete(log)
                }}
              >
                ลบบันทึกครั้งนี้
              </Button>
            </div>
          </div>
        )
      )}
    </Dialog>
  )
}
