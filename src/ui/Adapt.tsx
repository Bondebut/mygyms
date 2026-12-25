import { useState } from 'react'
import { adaptSession, isAdapted, type Adapted } from '../domain/adapt'
import { getExercise } from '../domain/exercises'
import type { Session } from '../domain/plan'
import { SORE_AREAS, type Adapt, type AppState } from '../domain/schema'
import { setTweak, tweakFor } from '../state/actions'
import type { View } from '../state/derive'
import { update } from '../state/store'
import { countMoves } from './describe'
import { Button, CheckGroup, Dialog, RadioGroup } from './kit'
import { SORE_TEXT } from './text'

type Ready = View & { program: NonNullable<View['program']>; fit: NonNullable<View['fit']> }

const MINUTES = [60, 45, 30, 20, 15] as const
const names = (ids: string[]) => ids.map((id) => getExercise(id).name).join(', ')

/** สิ่งที่ต่างจากแผน บอกเป็นประโยคสั้นๆ ก่อนผู้ใช้กดตกลง */
export function changeLines({ changes, fewerSets, cardio, session }: Adapted): string[] {
  const cut = (why: Adapted['changes'][number]['why']) => changes.filter((c) => c.to === null && c.why === why).map((c) => c.from)
  const [sore, gear, time] = [cut('sore'), cut('gear'), cut('time')]
  const minutes = session.blocks.find((b) => b.type === 'cardio')?.cardio.minutes
  return [
    ...(sore.length ? [`พัก${names(sore)}`] : []),
    ...changes.flatMap((c) => (c.to ? [`ใช้${getExercise(c.to).name}แทน${getExercise(c.from).name}`] : [])),
    ...(gear.length ? [`ตัด${names(gear)}ออก เพราะไม่มีท่าน้ำหนักตัวที่ใช้แทนได้`] : []),
    ...(time.length ? [`ตัด${names(time)}ออก เพราะเวลาไม่พอ`] : []),
    ...(fewerSets > 0 ? [`ลดลง ${fewerSets} เซ็ต`] : []),
    ...(cardio === 'cut' ? ['ไม่มีคาร์ดิโอ'] : cardio === 'easier' ? [`คาร์ดิโอระดับเบา ${minutes} นาที`] : cardio === 'shorter' ? [`คาร์ดิโอเหลือ ${minutes} นาที`] : []),
  ]
}

/** ปรับการฝึกเฉพาะวันนี้ แผนหลักไม่เปลี่ยน */
export function AdaptToday({ session, state, view }: { session: Session; state: AppState; view: Ready }) {
  const saved = tweakFor(state, session.id, view.today)
  const [draft, setDraft] = useState<Adapt | null>(null)
  const close = () => setDraft(null)
  const save = (a: Adapt) => {
    update((s) => setTweak(s, session.id, view.today, a))
    close()
  }
  const needsGear = session.blocks.some((b) => b.type === 'strength' && b.items.some((i) => getExercise(i.exerciseId).gear.every((g) => g.length > 0)))
  const lifts = session.blocks.some((b) => b.type === 'strength')
  const result = draft && isAdapted(draft) ? adaptSession(session, draft, view.fit, view.program.level) : null
  const lines = result ? changeLines(result) : []
  return (
    <>
      <Button tone="plain" onClick={() => setDraft(saved ?? {})}>
        {saved ? 'แก้ที่ปรับไว้' : 'ปรับวันนี้'}
      </Button>
      <Dialog open={draft !== null} onClose={close} title="ปรับเฉพาะวันนี้">
        {draft && (
          <>
            <RadioGroup
              legend="มีเวลาเท่าไร"
              columns
              options={[{ value: 'all', label: `ตามแผน ${session.minutes} นาที` }, ...MINUTES.filter((m) => m < session.minutes).map((m) => ({ value: String(m), label: `${m} นาที` }))]}
              value={draft.minutes ? String(draft.minutes) : 'all'}
              onChange={(v) => {
                const { minutes: _drop, ...rest } = draft
                const minutes = MINUTES.find((m) => String(m) === v)
                setDraft(minutes ? { ...rest, minutes } : rest)
              }}
            />
            {needsGear && (
              <RadioGroup
                legend="อุปกรณ์วันนี้"
                columns
                options={[
                  { value: 'all', label: 'มีครบ' },
                  { value: 'none', label: 'ไม่มี ใช้น้ำหนักตัว' },
                ]}
                value={draft.bodyweight ? 'none' : 'all'}
                onChange={(v) => {
                  const { bodyweight: _drop, ...rest } = draft
                  setDraft(v === 'none' ? { ...rest, bodyweight: true } : rest)
                }}
              />
            )}
            {lifts && (
              <CheckGroup
                legend="ยังปวดเมื่อยส่วนไหน"
                hint="ปวดตึงกล้ามเนื้อจากการฝึกครั้งก่อน ถ้าเจ็บแปลบ บวม หรือเจ็บที่ข้อ ให้หยุดพัก แล้วแก้ส่วนที่ต้องระวังในหน้าข้อมูลของฉัน"
                columns
                options={SORE_AREAS.map((v) => ({ value: v, label: SORE_TEXT[v] }))}
                value={draft.sore ?? []}
                onChange={(v) => {
                  const { sore: _drop, ...rest } = draft
                  setDraft(v?.length ? { ...rest, sore: v } : rest)
                }}
              />
            )}
            {result && !result.empty && (
              <section>
                <h3>ต่างจากแผนอย่างไร</h3>
                {lines.length > 0 ? (
                  <ul>
                    {lines.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                ) : (
                  <p>ท่าในแผนวันนี้เหมาะอยู่แล้ว ไม่ต้องเปลี่ยน</p>
                )}
                <p className="soft">มีผลเฉพาะการฝึกครั้งนี้ แผนเดิมไม่เปลี่ยน</p>
              </section>
            )}
            <div className="dialog-foot">
              <p role="status">
                {!result
                  ? `ฝึกตามแผน ${session.minutes} นาที`
                  : result.empty
                    ? 'ไม่เหลือท่าให้ฝึกแล้ว วันนี้พักดีกว่า'
                    : `วันนี้ฝึก ${result.session.minutes} นาที${countMoves(result.session) > 0 ? ` ${countMoves(result.session)} ท่า` : ''}`}
              </p>
              <div className="actions">
                <Button tone="plain" onClick={close}>
                  ปิด
                </Button>
                <Button onClick={() => save(draft)} disabled={result?.empty === true}>
                  {result ? 'ใช้แบบนี้' : 'ใช้ตามแผน'}
                </Button>
              </div>
            </div>
          </>
        )}
      </Dialog>
    </>
  )
}
