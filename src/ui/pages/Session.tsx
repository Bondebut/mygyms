import { useMemo, useState } from 'react'
import { getExercise } from '../../domain/exercises'
import { strengthLevel } from '../../domain/assessment'
import { lightSession, retarget, type Block, type CardioPlan, type Item, type Session as Plan } from '../../domain/plan'
import type { ActiveSession, AppState, Health, Profile, SessionLog } from '../../domain/schema'
import { MATERNITY_FLAG_TEXT, RED_FLAGS, RED_FLAG_TEXT, maternityFlags } from '../../domain/readiness'
import { finish, goStep, hasWork, markPain } from '../../state/actions'
import type { View } from '../../state/derive'
import { update } from '../../state/store'
import { Alert, Button, Call1669, Dialog, PageTitle, RadioGroup } from '../kit'
import { go } from '../route'
import { Cardio } from '../session/Cardio'
import { Flow } from '../session/Flow'
import { Move } from '../session/Move'
import { ReadinessCheck } from '../session/Readiness'
import { useAwake } from '../useClock'

type Ready = View & { program: NonNullable<View['program']>; permit: NonNullable<View['permit']>; fit: NonNullable<View['fit']> }

type Step =
  | { kind: 'flow'; type: 'warmup' | 'cooldown'; items: Item[] }
  | { kind: 'move'; item: Item }
  | { kind: 'cardio'; cardio: CardioPlan }

const toSteps = (blocks: Block[]): Step[] =>
  blocks.flatMap((b): Step[] => {
    if (b.type === 'cardio') return [{ kind: 'cardio', cardio: b.cardio }]
    if (b.type === 'warmup' || b.type === 'cooldown') return [{ kind: 'flow', type: b.type, items: b.items }]
    return b.items.map((item) => ({ kind: 'move', item }))
  })

export function SessionPage({ view, state, profile, id }: { view: Ready; state: AppState; profile: Profile; id: string }) {
  const { active } = state
  const session = view.program.weeks.flatMap((w) => w.sessions).find((s) => s.id === (active?.sessionId ?? id))
  if (!session || (!active && session.week !== view.week)) {
    return (
      <main className="wrap narrow stack">
        <PageTitle>เปิดการฝึกนี้ไม่ได้</PageTitle>
        <p>แผนอาจเปลี่ยนไปแล้ว หรือการฝึกนี้ไม่ได้อยู่ในสัปดาห์นี้</p>
        <Button
          onClick={() => {
            update((s) => ({ ...s, active: null }))
            go('today')
          }}
        >
          กลับหน้าวันนี้
        </Button>
      </main>
    )
  }
  if (!active) return <ReadinessCheck session={session} permit={view.permit} today={view.today} />
  return <Player key={active.startedAt} session={active.light ? lightSession(session) : session} active={active} logs={state.logs} profile={profile} view={view} />
}

function Player({ session, active, logs, profile, view }: { session: Plan; active: ActiveSession; logs: readonly SessionLog[]; profile: Profile; view: Ready }) {
  const steps = useMemo(() => toSteps(session.blocks), [session])
  const [stopping, setStopping] = useState(false)
  useAwake(true)
  const step = steps[active.step]
  const next = () => update((s) => goStep(s, active.step + 1))
  const resolve = (exerciseId: string) => active.swaps[exerciseId] ?? exerciseId
  const planned = steps.flatMap((s) => (s.kind === 'move' ? [s.item.exerciseId] : []))
  const taken = [...new Set([...planned, ...planned.map(resolve)])]
  const doing = step?.kind === 'move' ? resolve(step.item.exerciseId) : null
  const end = (stopped?: SessionLog['stopped'], effort?: number) => {
    update((s) => finish(stopped === 'pain' && doing ? markPain(s, doing) : s, session, { now: new Date().toISOString(), today: view.today, ...(stopped ? { stopped } : {}), ...(effort !== undefined ? { effort } : {}) }))
    go(stopped === 'symptom' ? 'session' : 'today', stopped === 'symptom' ? 'stopped' : undefined)
  }

  return (
    <>
      <header className="player-bar">
        <div className="wrap narrow">
          <progress max={steps.length} value={active.step} aria-label={`ขั้นที่ ${Math.min(active.step + 1, steps.length)} จาก ${steps.length}`} />
          <Button tone="danger" onClick={() => setStopping(true)}>
            หยุดฝึก
          </Button>
        </div>
      </header>
      <main className="wrap narrow stack player">
        {step?.kind === 'flow' && (
          <Flow
            key={active.step}
            title={step.type === 'warmup' ? 'อบอุ่นร่างกาย' : 'ผ่อนแรงและยืดเหยียด'}
            items={step.items}
            onDone={next}
            doneLabel={step.type === 'warmup' ? 'เริ่มฝึก' : 'สรุปผล'}
          />
        )}
        {step?.kind === 'move' && (
          <Move
            key={`${active.step}-${resolve(step.item.exerciseId)}`}
            item={retarget(step.item, resolve(step.item.exerciseId))}
            plannedId={step.item.exerciseId}
            entry={active.entries.find((e) => e.exerciseId === resolve(step.item.exerciseId))}
            logs={logs}
            fit={view.fit}
            level={strengthLevel(profile.fitness)}
            taken={taken}
            today={view.today}
            light={active.light}
            onDone={next}
            onStopPain={() => end('pain')}
          />
        )}
        {step?.kind === 'cardio' && <Cardio key={active.step} cardio={step.cardio} body={profile.body} permit={view.permit} step={active.step} timer={active.timer} onDone={next} />}
        {!step && <Finish worked={hasWork(active)} onSave={(effort) => end(undefined, effort)} />}
        {step && active.step > 0 && (
          <Button tone="quiet" onClick={() => update((s) => goStep(s, active.step - 1))}>
            ย้อนกลับไปขั้นก่อน
          </Button>
        )}
      </main>

      <Dialog open={stopping} onClose={() => setStopping(false)} title="หยุดเพราะอะไร">
        <Alert title="มีอาการเหล่านี้">
          <ul>
            {RED_FLAGS.map((f) => (
              <li key={f}>{RED_FLAG_TEXT[f]}</li>
            ))}
            {maternityFlags(view.permit).map((f) => (
              <li key={f}>{MATERNITY_FLAG_TEXT[f]}</li>
            ))}
          </ul>
          <Button tone="danger" className="wide" onClick={() => end('symptom')}>
            มีอาการ หยุดทันที
          </Button>
        </Alert>
        <div className="actions column">
          <Button tone="plain" onClick={() => end('pain')}>
            เจ็บข้อหรือกล้ามเนื้อ จบแค่นี้
          </Button>
          {doing && <p className="soft">ถ้าเลือกข้อนี้ แผนจะไม่ใส่{getExercise(doing).name}อีก เปลี่ยนใจได้ที่หน้าข้อมูลของฉัน</p>}
          <Button tone="plain" onClick={() => end('time')}>
            พอแค่นี้สำหรับวันนี้
          </Button>
          <Button tone="quiet" onClick={() => setStopping(false)}>
            ฝึกต่อ
          </Button>
        </div>
      </Dialog>
    </>
  )
}

const EFFORT = [
  { value: '2', label: 'เบามาก' },
  { value: '4', label: 'เบา' },
  { value: '6', label: 'กำลังดี' },
  { value: '8', label: 'หนัก' },
  { value: '10', label: 'หนักที่สุดเท่าที่ทำได้' },
] as const

function Finish({ worked, onSave }: { worked: boolean; onSave: (effort?: number) => void }) {
  const [effort, setEffort] = useState<(typeof EFFORT)[number]['value'] | null>(null)
  return (
    <>
      <PageTitle focusKey="finish">{worked ? 'จบการฝึกวันนี้แล้ว' : 'ยังไม่ได้บันทึกอะไร'}</PageTitle>
      {worked ? (
        <RadioGroup legend="โดยรวมวันนี้เหนื่อยแค่ไหน" options={EFFORT.map((e) => ({ value: e.value, label: e.label, hint: `${e.value} จาก 10` }))} value={effort} onChange={setEffort} />
      ) : (
        <p>ย้อนกลับไปบันทึกเซ็ตหรือเวลาได้ ถ้าจบตอนนี้การฝึกครั้งนี้จะไม่ถูกนับ</p>
      )}
      {effort !== null && Number(effort) >= 8 && <p className="note">วันนี้ค่อนข้างหนัก ครั้งหน้าใช้น้ำหนักที่เบาลงหรือลดจำนวนเซ็ตได้ ถ้าเวียนหัวหรือใจสั่นหลังพักแล้วควรพบแพทย์</p>}
      <p>ดื่มน้ำและเดินช้าๆ จนหายใจเป็นปกติก่อนนั่งพัก</p>
      <Button className="wide" onClick={() => onSave(effort === null ? undefined : Number(effort))}>
        {worked ? 'บันทึกและจบการฝึก' : 'จบโดยไม่บันทึก'}
      </Button>
    </>
  )
}

const MATERNITY_NOW: Record<Health['maternity'], string | null> = {
  none: null,
  pregnant: 'ถ้าเลือดออก มีน้ำใสไหลจากช่องคลอด ท้องแข็งถี่หรือปวดท้องไม่หาย ปวดหัวมาก หรือน่องบวมปวด ให้ไปโรงพยาบาลที่ฝากครรภ์ทันที ไม่ต้องรอดูอาการ',
  postpartum: 'ถ้าเลือดออกมากขึ้น ปวดหัวมาก น่องบวมปวด หรือเจ็บแผลมากขึ้น ให้ไปโรงพยาบาลวันนี้ ไม่ต้องรอดูอาการ',
}

/** หน้าหลังแจ้งอาการเตือน ต้องเห็นก่อนหน้าอื่นเสมอ */
export function Stopped({ maternity }: { maternity: Health['maternity'] }) {
  const now = MATERNITY_NOW[maternity]
  return (
    <main className="wrap narrow stack">
      <PageTitle focusKey="stopped">หยุดฝึก แล้วนั่งพักทันที</PageTitle>
      <Alert title="โทร 1669 ถ้ามีข้อใดข้อหนึ่ง">
        <ul>
          <li>เจ็บหรือแน่นหน้าอก หรือร้าวไปแขน คอ กราม</li>
          <li>หายใจไม่ทันทั้งที่พักแล้ว</li>
          <li>เป็นลม สับสน พูดไม่ชัด หรือแขนขาอ่อนแรง</li>
        </ul>
        <Call1669 />
        <p>อย่าอยู่คนเดียวและอย่าขับรถไปโรงพยาบาลเอง</p>
        {now && (
          <p>
            <strong>{now}</strong>
          </p>
        )}
      </Alert>
      <p>ถึงอาการจะหายเมื่อพัก ก็ควรพบแพทย์ก่อนกลับมาฝึก แอปจะพักแผนไว้ให้จนกว่าคุณจะยืนยันว่าแพทย์อนุญาตแล้ว</p>
      <Button tone="plain" onClick={() => go('result')}>
        ดูว่าต้องทำอะไรต่อ
      </Button>
    </main>
  )
}
