import { useState } from 'react'
import { adaptSession, isAdapted, type Adapted } from '../domain/adapt'
import { getExercise } from '../domain/exercises'
import type { Session } from '../domain/plan'
import { SORE_AREAS, type Adapt, type AppState } from '../domain/schema'
import { setTweak, tweakFor } from '../state/actions'
import type { View } from '../state/derive'
import { update } from '../state/store'
import { cardioText, countMoves } from './describe'
import { Button, CheckGroup, Dialog, RadioGroup } from './kit'
import { INTENSITY_TEXT, SORE_TEXT } from './text'

type Ready = View & { program: NonNullable<View['program']>; fit: NonNullable<View['fit']> }

const MINUTES = [60, 45, 30, 20, 15] as const
const names = (ids: string[]) => ids.map((id) => getExercise(id).name).join(', ')
const PART_TEXT = { warmup: 'อบอุ่นร่างกาย', balance: 'ฝึกทรงตัว', cooldown: 'ยืดเหยียด' } as const

/** สิ่งที่ต่างจากแผน บอกเป็นประโยคสั้นๆ ก่อนผู้ใช้กดตกลง */
export function changeLines({ changes, fewerSets, cardio, shorter, session }: Adapted): string[] {
  const cut = (why: Adapted['changes'][number]['why']) => changes.filter((c) => c.to === null && c.why === why).map((c) => c.from)
  const [sore, gear, time] = [cut('sore'), cut('gear'), cut('time')]
  const now = session.blocks.find((b) => b.type === 'cardio')?.cardio
  return [
    ...(sore.length ? [`ไม่ทำท่า ${names(sore)} เพราะยังปวดเมื่อย`] : []),
    ...changes.flatMap((c) => (c.to ? [`เปลี่ยนท่า ${getExercise(c.from).name} เป็น ${getExercise(c.to).name}`] : [])),
    ...(gear.length ? [`ไม่ทำท่า ${names(gear)} เพราะไม่มีท่าที่ใช้น้ำหนักตัวแทนได้`] : []),
    ...(time.length ? [`ไม่ทำท่า ${names(time)} เพราะเวลาไม่พอ`] : []),
    ...(fewerSets > 0 ? [`ท่าที่เหลือลดรวม ${fewerSets} เซ็ต`] : []),
    ...(cardio === 'cut' ? ['ไม่มีคาร์ดิโอ'] : []),
    ...(now && cardio === 'changed' ? [`คาร์ดิโอเปลี่ยนเป็น${cardioText(now)} ระดับ${INTENSITY_TEXT[now.intensity].name}`] : []),
    ...(now && cardio === 'shorter' ? [`คาร์ดิโอเหลือ ${now.minutes} นาที`] : []),
    ...(shorter.length ? [`ช่วง${shorter.map((t) => PART_TEXT[t]).join('และ')}สั้นลง`] : []),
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
  const cardio = session.blocks.find((b) => b.type === 'cardio')?.cardio
  // วันที่มีแต่คาร์ดิโอ มีแค่ขาที่ทำให้ต้องลดความหนัก
  const areas = lifts ? SORE_AREAS : cardio && cardio.intensity !== 'light' ? (['legs'] as const) : []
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
            {areas.length > 0 && (
              <CheckGroup
                legend="ยังปวดเมื่อยส่วนไหน"
                hint="เลือกเฉพาะอาการปวดตึงจากการฝึกครั้งก่อน ถ้าเจ็บแปลบหรือเจ็บที่ข้อ วันนี้ให้พัก แล้วเพิ่มใน “ส่วนที่ต้องระวัง” ที่หน้าข้อมูลของฉัน ถ้าบวม ลงน้ำหนักไม่ได้ ชา หรือเจ็บเกิน 24 ชั่วโมง ให้พบแพทย์"
                columns
                options={areas.map((v) => ({ value: v, label: SORE_TEXT[v] }))}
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
                  <p>แผนวันนี้ใช้ได้อยู่แล้ว ไม่มีอะไรเปลี่ยน</p>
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
