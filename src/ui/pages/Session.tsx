import { useMemo, useState } from 'react'
import { getExercise } from '../../domain/exercises'
import { strengthLevel } from '../../domain/assessment'
import { fitToday } from '../../domain/adapt'
import { retarget, type Session as Plan } from '../../domain/plan'
import type { ActiveSession, AppState, Health, Profile, SessionLog } from '../../domain/schema'
import { MATERNITY_FLAG_TEXT, RED_FLAGS, RED_FLAG_TEXT, maternityFlags } from '../../domain/readiness'
import { closeStep, finish, goStep, markPain } from '../../state/actions'
import { inPlay, type View } from '../../state/derive'
import { update } from '../../state/store'
import { Alert, Button, Call1669, Dialog, PageTitle } from '../kit'
import { go } from '../route'
import { Cardio } from '../session/Cardio'
import { Finish } from '../session/Finish'
import { Flow } from '../session/Flow'
import { Move } from '../session/Move'
import { ReadinessCheck } from '../session/Readiness'
import { Skipped, StepList, isLeft, nextOpen, toSteps } from '../session/Steps'
import { useAwake } from '../useClock'

type Ready = View & { program: NonNullable<View['program']>; permit: NonNullable<View['permit']>; fit: NonNullable<View['fit']> }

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
  if (!active) return <ReadinessCheck session={session} state={state} view={view} />
  return <Player key={active.startedAt} planned={session} active={active} state={state} profile={profile} view={view} />
}

function Player({ planned: whole, active, state, profile, view }: { planned: Plan; active: ActiveSession; state: AppState; profile: Profile; view: Ready }) {
  const { light, adapt } = active
  const session = useMemo(() => inPlay(view, whole, { light, ...(adapt ? { adapt } : {}) }), [view, whole, light, adapt])
  const steps = useMemo(() => toSteps(session.blocks), [session])
  const fit = useMemo(() => fitToday(view.fit, adapt), [view.fit, adapt])
  const [stopping, setStopping] = useState(false)
  const [listing, setListing] = useState(false)
  useAwake(true)
  const step = steps[active.step]
  const jump = (to: number) => update((s) => goStep(s, to))
  /** @param close ผู้ใช้ตั้งใจจบขั้นนี้ทั้งที่ยังไม่ครบ */
  const next = (close = false) =>
    update((s) => {
      const now = close ? closeStep(s) : s
      return now.active ? goStep(now, nextOpen(steps, now.active)) : now
    })
  const resolve = (exerciseId: string) => active.swaps[exerciseId] ?? exerciseId
  const planned = steps.flatMap((s) => (s.kind === 'move' ? [s.item.exerciseId] : []))
  const taken = [...new Set([...planned, ...planned.map(resolve)])]
  const doing = step?.kind === 'move' ? resolve(step.item.exerciseId) : null
  // กล้ามเนื้อที่ฝึกไปแล้วในครั้งนี้ไม่ต้องอุ่นเครื่องซ้ำ
  const warm = new Set(
    active.entries
      .filter((e) => e.sets.length > 0 && e.exerciseId !== doing)
      .map((e) => getExercise(e.exerciseId))
      // ยืนทรงตัวไม่ได้ทำให้กล้ามเนื้อพร้อมรับน้ำหนัก
      .flatMap((e) => (e.pattern === 'balance' ? [] : e.muscles)),
  )
  const skipped = steps.some((s, i) => isLeft(s, i, active)) ? <Skipped steps={steps} active={active} onJump={jump} /> : null
  const end = (stopped?: SessionLog['stopped'], effort?: number) => {
    update((s) => finish(stopped === 'pain' && doing ? markPain(s, doing) : s, session, { now: new Date().toISOString(), today: view.today, ...(stopped ? { stopped } : {}), ...(effort !== undefined ? { effort } : {}) }))
    go(stopped === 'symptom' ? 'session' : 'today', stopped === 'symptom' ? 'stopped' : undefined)
  }

  return (
    <>
      <header className="player-bar">
        <div className="wrap narrow">
          <progress max={steps.length} value={active.step} aria-label={`ขั้นที่ ${Math.min(active.step + 1, steps.length)} จาก ${steps.length}`} />
          <Button tone="plain" onClick={() => setListing(true)}>
            ดูทุกท่า
          </Button>
          <Button tone="danger" onClick={() => setStopping(true)}>
            หยุดฝึก
          </Button>
        </div>
      </header>
      {/* ต้องอยู่ก่อนเนื้อหา กล่องที่ปิดจะคืนโฟกัสให้ปุ่มเดิมก่อน แล้วหัวข้อของท่าใหม่จึงได้โฟกัสเป็นลำดับสุดท้าย */}
      <Dialog open={listing} onClose={() => setListing(false)} title="ทุกท่าในครั้งนี้">
        <p className="soft">อุปกรณ์ไม่ว่างหรืออยากสลับลำดับ เลือกท่าที่จะทำต่อได้เลย</p>
        <StepList
          steps={steps}
          active={active}
          onPick={(to) => {
            setListing(false)
            jump(to)
          }}
        />
        <Button tone="plain" onClick={() => setListing(false)}>
          ปิด
        </Button>
      </Dialog>

      <main className="wrap narrow stack player">
        {step?.kind === 'flow' && (
          <Flow
            key={active.step}
            title={step.type === 'warmup' ? 'อบอุ่นร่างกาย' : 'ผ่อนแรงและยืดเหยียด'}
            items={step.items}
            onDone={() => next()}
            doneLabel={step.type === 'warmup' ? 'เริ่มฝึก' : 'สรุปผล'}
            note={step.type === 'cooldown' ? skipped : null}
          />
        )}
        {step?.kind === 'move' && (
          <Move
            key={`${active.step}-${resolve(step.item.exerciseId)}`}
            item={retarget(step.item, resolve(step.item.exerciseId))}
            plannedId={step.item.exerciseId}
            entry={active.entries.find((e) => e.exerciseId === resolve(step.item.exerciseId))}
            logs={state.logs}
            fit={fit}
            fresh={!getExercise(resolve(step.item.exerciseId)).muscles.some((m) => warm.has(m))}
            barKg={state.barKg ?? 20}
            todayOnly={adapt?.bodyweight === true}
            level={strengthLevel(profile.fitness)}
            focus={session.focus}
            taken={taken}
            today={view.today}
            light={active.light}
            onDone={next}
            onStopPain={() => end('pain')}
          />
        )}
        {step?.kind === 'cardio' && <Cardio key={active.step} cardio={step.cardio} body={profile.body} permit={view.permit} step={active.step} timer={active.timer} onDone={next} />}
        {!step && <Finish session={session} active={active} logs={state.logs} fit={fit} today={view.today} skipped={skipped} onSave={(effort) => end(undefined, effort)} />}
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
