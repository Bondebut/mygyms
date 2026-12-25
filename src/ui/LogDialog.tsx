import { useState } from 'react'
import { logDay, thaiDate } from '../domain/dates'
import { EXERCISE_BY_ID } from '../domain/exercises'
import type { SessionLog } from '../domain/schema'
import { editLogSet, lastSetOf } from '../state/actions'
import { update } from '../state/store'
import { setText } from './describe'
import { Button, Dialog } from './kit'
import { SetEditor } from './SetEditor'

/** ดูทุกเซ็ตของการฝึกที่ผ่านมา และแก้ตัวเลขที่ใส่ผิด เพราะมีผลกับน้ำหนักที่แนะนำครั้งต่อไป */
export function LogDialog({ log, onClose, onDelete }: { log: SessionLog | null; onClose: () => void; onDelete: (l: SessionLog) => void }) {
  const [at, setAt] = useState<{ id: string; index: number } | null>(null)
  const close = () => {
    setAt(null)
    onClose()
  }
  const entry = log?.entries.find((e) => e.exerciseId === at?.id)
  const set = at ? entry?.sets[at.index] : undefined
  const e = at ? EXERCISE_BY_ID.get(at.id) : undefined
  return (
    <Dialog open={log !== null} onClose={close} title={log ? `${log.title} ${thaiDate(logDay(log), true)}` : ''}>
      {log && at && set ? (
        <>
          <h3>
            {e?.name ?? at.id} เซ็ตที่ {at.index + 1}
          </h3>
          <SetEditor
            key={`${at.id}-${at.index}`}
            set={set}
            weighted={e?.loadable === true}
            perSide={e?.perSide === true}
            onSave={(next) => {
              update((s) => editLogSet(s, log.id, at.id, at.index, next))
              setAt(null)
            }}
            onDelete={
              lastSetOf(log)
                ? undefined
                : () => {
                    update((s) => editLogSet(s, log.id, at.id, at.index, null))
                    setAt(null)
                  }
            }
            onClose={() => setAt(null)}
          />
        </>
      ) : (
        log && (
          <>
            {log.entries.some((x) => x.sets.length > 0) ? (
              <p className="soft">แตะเซ็ตที่ใส่ผิดเพื่อแก้ ตัวเลขใหม่จะใช้คิดน้ำหนักครั้งต่อไป</p>
            ) : (
              <p>ครั้งนี้ไม่ได้บันทึกเซ็ตไว้</p>
            )}
            {log.entries
              .filter((x) => x.sets.length > 0)
              .map((x) => (
                <section key={x.exerciseId}>
                  <h3>{EXERCISE_BY_ID.get(x.exerciseId)?.name ?? x.exerciseId}</h3>
                  <ol className="sets past">
                    {x.sets.map((s, i) => (
                      <li key={i}>
                        <button type="button" onClick={() => setAt({ id: x.exerciseId, index: i })} aria-label={`แก้เซ็ต ${i + 1}: ${setText(s)}`}>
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
          </>
        )
      )}
    </Dialog>
  )
}
