import { useState, type ReactNode } from 'react'
import { getExercise } from '../../domain/exercises'
import type { Session } from '../../domain/plan'
import { PAIN_OK, advise } from '../../domain/progression'
import type { ActiveSession, SessionLog } from '../../domain/schema'
import type { Fit } from '../../domain/select'
import { newRecords } from '../../domain/stats'
import { hasWork, toLog } from '../../state/actions'
import { setText } from '../describe'
import { Button, PageTitle, RadioGroup } from '../kit'

const EFFORT = [
  { value: '2', label: 'เบามาก' },
  { value: '4', label: 'เบา' },
  { value: '6', label: 'กำลังดี' },
  { value: '8', label: 'หนัก' },
  { value: '10', label: 'หนักที่สุดเท่าที่ทำได้' },
] as const

interface Props {
  session: Session
  active: ActiveSession
  logs: readonly SessionLog[]
  fit: Fit
  today: string
  skipped: ReactNode
  onSave: (effort?: number) => void
}

/** สิ่งที่จะเปลี่ยนในครั้งหน้าจากผลของวันนี้ ท่าที่ใช้ความหนักเท่าเดิมไม่ต้องบอก */
function changesNext({ session, active, logs, fit, today }: Omit<Props, 'skipped' | 'onSave'>): { lines: string[]; harder: boolean } {
  const hurt = active.entries.filter((e) => (e.pain ?? 0) > PAIN_OK).map((e) => `แผนจะไม่ใส่ท่า ${getExercise(e.exerciseId).name} อีกเพราะเจ็บ เปลี่ยนใจได้ที่หน้าข้อมูลของฉัน`)
  // แบบเบาและแบบไม่ใช้อุปกรณ์ไม่ได้ใช้ตัดสินความหนักของแผน
  if (active.light || active.adapt?.bodyweight) return { lines: hurt, harder: false }
  const after = [...logs, toLog(active, session, { now: new Date().toISOString(), today })]
  const items = session.blocks.flatMap((b) => (b.type === 'strength' ? b.items : []))
  const next = active.entries.flatMap((e) => {
    const item = items.find((i) => (active.swaps[i.exerciseId] ?? i.exerciseId) === e.exerciseId)
    if (!item || !e.sets.length || (e.pain ?? 0) > PAIN_OK) return []
    const a = advise({ item: { ...item, exerciseId: e.exerciseId }, logs: after, fit, today, light: false })
    return a.kind === 'up' || a.kind === 'down' ? [{ up: a.kind === 'up', text: `${getExercise(e.exerciseId).name}: ${a.text}` }] : []
  })
  return { lines: [...next.map((n) => n.text), ...hurt], harder: next.some((n) => n.up) }
}

export function Finish({ skipped, onSave, ...x }: Props) {
  const { active, session, logs, today } = x
  const [effort, setEffort] = useState<(typeof EFFORT)[number]['value'] | null>(null)
  const [sum] = useState(() => ({
    minutes: toLog(active, session, { now: new Date().toISOString(), today }).minutes,
    best: newRecords(active.entries, logs),
    next: changesNext(x),
  }))
  const done = active.entries.filter((e) => e.sets.length > 0)
  const sets = done.reduce((n, e) => n + e.sets.length, 0)
  if (!hasWork(active)) {
    return (
      <>
        <PageTitle focusKey="finish">ยังไม่ได้บันทึกอะไร</PageTitle>
        <p>ย้อนกลับไปบันทึกเซ็ตหรือเวลาได้ ถ้าจบตอนนี้การฝึกครั้งนี้จะไม่ถูกนับ</p>
        {skipped}
        <Button className="wide" onClick={() => onSave()}>
          จบโดยไม่บันทึก
        </Button>
      </>
    )
  }
  return (
    <>
      <PageTitle focusKey="finish">จบการฝึกวันนี้แล้ว</PageTitle>
      <ul className="tags" aria-label="สรุปการฝึก">
        {done.length > 0 && <li>{done.length} ท่า</li>}
        {sets > 0 && <li>{sets} เซ็ต</li>}
        {(active.cardioDone ?? 0) > 0 && <li>คาร์ดิโอ {active.cardioDone} นาที</li>}
        {sum.minutes > 0 && <li>รวม {sum.minutes} นาที</li>}
      </ul>
      {sum.best.length > 0 && (
        <section>
          <h2>ดีกว่าที่เคยทำ</h2>
          <ul className="records">
            {sum.best.map((r) => (
              <li key={r.exerciseId}>
                <span className="move-name">{getExercise(r.exerciseId).name}</span>
                <span>{setText(r.set)}</span>
                <span className="soft">เดิม {setText(r.before)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {skipped}
      <RadioGroup legend="โดยรวมวันนี้เหนื่อยแค่ไหน" options={EFFORT.map((e) => ({ value: e.value, label: e.label, hint: `${e.value} จาก 10` }))} value={effort} onChange={setEffort} />
      {effort !== null && Number(effort) >= 8 && (
        <p className="note">
          วันนี้ค่อนข้างหนัก {sum.next.harder ? 'ถ้าครั้งหน้ายังรู้สึกเพลีย ให้ใช้ความหนักเท่าเดิมไปก่อน ยังไม่ต้องเพิ่มตามรายการข้างล่าง' : 'ครั้งหน้าใช้น้ำหนักที่เบาลงหรือลดจำนวนเซ็ตได้'} ถ้าเวียนหัวหรือใจสั่นหลังพักแล้วควรพบแพทย์
        </p>
      )}
      {sum.next.lines.length > 0 && (
        <section>
          <h2>ครั้งหน้า</h2>
          <ul>
            {sum.next.lines.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}
      <p>ดื่มน้ำและเดินช้าๆ จนหายใจเป็นปกติก่อนนั่งพัก</p>
      <Button className="wide" onClick={() => onSave(effort === null ? undefined : Number(effort))}>
        บันทึกและจบการฝึก
      </Button>
    </>
  )
}
