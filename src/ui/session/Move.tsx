import { useEffect, useRef, useState } from 'react'
import { getExercise } from '../../domain/exercises'
import type { Item } from '../../domain/plan'
import { advise, PAIN_OK, PAIN_STOP } from '../../domain/progression'
import type { Entry, SessionLog } from '../../domain/schema'
import { alternatives, bandOnly, type Fit } from '../../domain/select'
import type { Level } from '../../domain/types'
import { patchEntry, swapInSession } from '../../state/actions'
import { update } from '../../state/store'
import { amountText, clock, setText } from '../describe'
import { Coach } from '../figure/Coach'
import { FigureStill } from '../figure/Figure'
import { Alert, Button, Dialog, Meter, PageTitle, RadioGroup, SafeButton, Stepper } from '../kit'
import { HowTo } from '../SessionDetail'
import { allowSound, buzz, useClock } from '../useClock'

interface Props {
  item: Item
  /** ท่าตามแผนก่อนถูกเปลี่ยนในการฝึกครั้งนี้ */
  plannedId: string
  entry: Entry | undefined
  logs: readonly SessionLog[]
  fit: Fit
  level: Level
  taken: readonly string[]
  today: string
  light: boolean
  onDone: () => void
  onStopPain: () => void
}

type Pain = '0' | '2' | '4' | '7'

export function Move({ item, plannedId, entry, logs, fit, level, taken, today, light, onDone, onStopPain }: Props) {
  const e = getExercise(item.exerciseId)
  const advice = advise({ item, logs, fit, today, light })
  const lead = 'kg' in advice ? advice.kg : undefined
  const sets = entry?.sets ?? []
  const lastSet = sets.at(-1)
  const [kg, setKg] = useState(lastSet?.kg ?? lead ?? 0)
  const [reps, setReps] = useState(lastSet?.reps ?? item.reps?.[0] ?? 0)
  const [counted, setCounted] = useState<number | null>(null)
  const [resting, setResting] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const full = sets.length >= item.sets
  const pain = entry?.pain ?? 0
  const weighted = e.loadable === true && !bandOnly(e, fit)
  const status = useRef<HTMLParagraphElement>(null)

  // ปุ่มที่เพิ่งกดหายไปเมื่อเซ็ตเปลี่ยน จึงพาโฟกัสมาที่บรรทัดบอกว่าถึงเซ็ตไหน
  const place = `${sets.length}-${resting}`
  const [start] = useState(place)
  const moved = useRef(false)
  useEffect(() => {
    if (place !== start) moved.current = true
    if (moved.current && !resting) status.current?.focus()
  }, [place, start, resting])

  const target: [number, number] = item.reps ?? [item.seconds ?? 0, item.seconds ?? 0]
  const record = (set: Entry['sets'][number]) => {
    allowSound()
    update((s) => patchEntry(s, item.exerciseId, (x) => ({ ...x, target, planned: item.sets, sets: [...x.sets, set] })))
    setCounted(null)
    if (sets.length + 1 < item.sets && item.rest > 0) setResting(true)
  }
  const undo = () => {
    setResting(false)
    update((s) => patchEntry(s, item.exerciseId, (x) => ({ ...x, sets: x.sets.slice(0, -1) })))
  }
  const swapTo = (id: string) => {
    update((s) => swapInSession(s, plannedId, id))
    setSwapping(false)
  }
  const to = 'to' in advice ? advice.to : undefined

  return (
    <>
      <PageTitle focusKey={item.exerciseId}>{e.name}</PageTitle>
      <Coach
        key={`${e.id}-${sets.length}`}
        id={e.id}
        name={e.name}
        count={
          item.reps && !full && !resting
            ? {
                reps: item.reps[1],
                sides: e.perSide ? 2 : 1,
                onDone: (n) => {
                  setReps(n)
                  setCounted(n)
                },
              }
            : undefined
        }
      />
      <p className="target-line" ref={status} tabIndex={-1}>
        <strong>
          {full ? `ครบ ${item.sets} เซ็ตแล้ว` : `เซ็ตที่ ${sets.length + 1} จาก ${item.sets}`}
        </strong>
        <span>
          เซ็ตละ {amountText(item)}
          {item.reserve !== undefined && ` หยุดเมื่อรู้สึกว่ายังทำต่อได้อีก ${item.reserve} ครั้ง`}
        </span>
      </p>

      {sets.length === 0 && (
        <div className="note">
          <p>{advice.text}</p>
          {to && !taken.includes(to) && (
            <Button tone="plain" onClick={() => swapTo(to)}>
              เปลี่ยนเป็น{getExercise(to).name}
            </Button>
          )}
          {advice.kind === 'swap' && (
            <Button tone="plain" onClick={() => setSwapping(true)}>
              เลือกท่าอื่น
            </Button>
          )}
        </div>
      )}

      {sets.length > 0 && (
        <ol className="sets" aria-label="เซ็ตที่บันทึกแล้ว">
          {sets.map((s, i) => (
            <li key={i}>
              เซ็ต {i + 1}: {setText(s)}
            </li>
          ))}
        </ol>
      )}

      {!full && resting && <Rest key={sets.length} seconds={item.rest} onDone={() => setResting(false)} />}

      {!full && !resting && (
        <section className="log">
          {weighted && <Stepper label="น้ำหนัก" unit="กก." value={kg} onChange={setKg} step={kg >= 20 ? 2.5 : kg >= 10 ? 1 : 0.5} max={500} />}
          {item.reps ? (
            <>
              {counted !== null && (
                <p className="note" role="status">
                  นับให้ได้ {counted} ครั้ง ถ้าทำจริงไม่เท่านี้ แก้ตัวเลขก่อนกดบันทึก
                </p>
              )}
              <Stepper label={e.perSide ? 'ครั้งต่อข้าง' : 'จำนวนครั้ง'} value={reps} onChange={(n) => setReps(Math.round(n))} max={100} />
              <SafeButton key={sets.length} className="wide" onClick={() => record({ reps, ...(weighted && kg > 0 ? { kg } : {}) })}>
                บันทึกเซ็ตที่ {sets.length + 1}
              </SafeButton>
            </>
          ) : (
            <Hold key={sets.length} seconds={item.seconds ?? 30} sides={e.perSide ? 2 : 1} onDone={(sec) => record({ sec, ...(weighted && kg > 0 ? { kg } : {}) })} />
          )}
        </section>
      )}

      {full && (
        <section className="log stack">
          {item.reps && (
            <RadioGroup
              legend="รู้สึกอย่างไร"
              options={[
                { value: 'easy', label: 'เบาไป', hint: 'ทำต่อได้อีกมากกว่า 4 ครั้ง' },
                { value: 'right', label: 'กำลังดี' },
                { value: 'hard', label: 'หนักไป', hint: 'เกือบทำไม่ครบ หรือท่าเริ่มเสีย' },
              ]}
              value={entry?.feel ?? null}
              onChange={(feel) => update((s) => patchEntry(s, item.exerciseId, (x) => ({ ...x, feel })))}
            />
          )}
          <PainQuestion value={entry?.pain} onChange={(p) => update((s) => patchEntry(s, item.exerciseId, (x) => ({ ...x, pain: p })))} />
          {pain > PAIN_STOP && (
            <Alert title="หยุดฝึกวันนี้">
              <p>เจ็บมากแบบนี้ไม่ควรฝืน ถ้าบวม ลงน้ำหนักไม่ได้ ชา หรือเจ็บเกิน 24 ชั่วโมง ให้พบแพทย์</p>
              <Button tone="danger" onClick={onStopPain}>
                จบการฝึก
              </Button>
            </Alert>
          )}
          {pain > PAIN_OK && pain <= PAIN_STOP && <p className="note">ครั้งหน้าแผนจะเปลี่ยนท่านี้ให้ ถ้ายังเจ็บเกิน 24 ชั่วโมงควรพบแพทย์หรือนักกายภาพ</p>}
          <Button className="wide" tone={pain > PAIN_STOP ? 'plain' : 'main'} onClick={onDone}>
            {pain > PAIN_STOP ? 'ข้ามไปท่าที่ไม่เจ็บ' : 'ท่าถัดไป'}
          </Button>
        </section>
      )}

      <details open={logs.every((l) => l.entries.every((x) => x.exerciseId !== e.id)) && sets.length === 0}>
        <summary>วิธีทำ</summary>
        <HowTo id={e.id} />
      </details>

      <div className="actions">
        {sets.length > 0 && (
          <Button tone="quiet" onClick={undo}>
            ลบเซ็ตล่าสุด
          </Button>
        )}
        {sets.length === 0 && (
          <Button tone="quiet" onClick={() => setSwapping(true)}>
            เปลี่ยนท่า
          </Button>
        )}
        {!full && (
          <Button tone="quiet" onClick={onDone}>
            {sets.length ? 'พอแค่นี้ ไปท่าถัดไป' : 'ข้ามท่านี้'}
          </Button>
        )}
      </div>

      <Dialog open={swapping} onClose={() => setSwapping(false)} title={`ใช้ท่าไหนแทน${e.name}`}>
        {plannedId !== item.exerciseId && (
          <Button tone="plain" onClick={() => swapTo(plannedId)}>
            กลับไปใช้{getExercise(plannedId).name}
          </Button>
        )}
        <Swap id={item.exerciseId} fit={fit} level={level} taken={taken} onPick={swapTo} />
        <Button
          tone="plain"
          onClick={() => {
            setSwapping(false)
            update((s) => patchEntry(s, item.exerciseId, (x) => ({ ...x, pain: 4 })))
            onDone()
          }}
        >
          ข้ามเพราะเจ็บ และไม่ต้องใส่ท่านี้อีก
        </Button>
        <Button tone="quiet" onClick={() => setSwapping(false)}>
          ปิด
        </Button>
      </Dialog>
    </>
  )
}

function Swap({ id, fit, level, taken, onPick }: { id: string; fit: Fit; level: Level; taken: readonly string[]; onPick: (id: string) => void }) {
  const current = getExercise(id)
  const max = Math.max(level, current.level) as Level
  const list = alternatives(id, fit, max).filter((x) => !taken.includes(x.id))
  if (!list.length) return <p>ไม่มีท่าอื่นที่เหมาะกับอุปกรณ์และสุขภาพของคุณ ข้ามท่านี้ได้เลย</p>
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

function PainQuestion({ value, onChange }: { value: number | undefined; onChange: (n: number) => void }) {
  const at: Pain | null = value === undefined ? null : value === 0 ? '0' : value <= 3 ? '2' : value <= 5 ? '4' : '7'
  return (
    <RadioGroup
      legend="เจ็บข้อหรือกล้ามเนื้อระหว่างทำไหม"
      hint="ไม่นับความล้าตามปกติ"
      options={[
        { value: '0', label: 'ไม่เจ็บ' },
        { value: '2', label: 'เจ็บนิดหน่อย', hint: '1 ถึง 3 จาก 10 หายทันทีเมื่อหยุด' },
        { value: '4', label: 'เจ็บปานกลาง', hint: '4 ถึง 5 จาก 10' },
        { value: '7', label: 'เจ็บมาก', hint: '6 ขึ้นไป หรือเจ็บแปลบ' },
      ]}
      value={at}
      onChange={(v) => onChange(Number(v))}
    />
  )
}

/** พักระหว่างเซ็ต ครบแล้วแค่บอก ไม่เริ่มเซ็ตต่อไปให้เอง */
function Rest({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [total, setTotal] = useState(seconds)
  const t = useClock({ autoStart: true })
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const left = total - t.elapsed
  const over = left <= 0
  useEffect(() => {
    if (over) buzz()
  }, [over])
  return (
    <section className="rest sky">
      <h2 ref={heading} tabIndex={-1} aria-live="polite">
        {over ? (
          'พักครบแล้ว พร้อมเมื่อไรค่อยเริ่ม'
        ) : (
          <>
            พัก<span className="sr"> {total} วินาที</span>
          </>
        )}
      </h2>
      <p className="timer" role="timer">
        {clock(left)}
      </p>
      <Meter value={Math.min(total, t.elapsed)} max={total} label="เวลาพัก" />
      <div className="actions">
        <Button tone="plain" onClick={() => setTotal(Math.max(total, t.elapsed) + 30)}>
          พักเพิ่ม 30 วินาที
        </Button>
        <Button tone={over ? 'main' : 'plain'} onClick={onDone}>
          เริ่มเซ็ตต่อไป
        </Button>
      </div>
    </section>
  )
}

/** ท่าที่นับเวลา ทำทีละข้างจะให้กดเริ่มข้างที่สองเอง */
function Hold({ seconds, sides, onDone }: { seconds: number; sides: 1 | 2; onDone: (sec: number) => void }) {
  const [side, setSide] = useState(1)
  const [least, setLeast] = useState(seconds)
  const t = useClock()
  const left = seconds - t.elapsed
  const over = left <= 0
  const end = () => {
    const sec = Math.min(least, Math.round(Math.min(seconds, t.elapsed)))
    if (side < sides) {
      setLeast(sec)
      setSide(side + 1)
      t.reset()
    } else onDone(sec)
  }
  useEffect(() => {
    if (over) buzz()
  }, [over])
  return (
    <div className="hold">
      {sides === 2 && <h2 aria-live="polite">ข้างที่ {side}</h2>}
      <p className="timer" role="timer">
        {clock(left)}
      </p>
      <p className="soft" aria-live="polite">
        {over ? 'ครบเวลาแล้ว' : t.running ? 'หายใจตามปกติ อย่ากลั้นหายใจ' : 'กดเริ่มเมื่อเข้าท่าพร้อมแล้ว'}
      </p>
      {t.elapsed === 0 && !t.running ? (
        <Button className="wide" onClick={t.start}>
          เริ่มจับเวลา{sides === 2 && side === 2 ? 'อีกข้าง' : ''}
        </Button>
      ) : (
        <SafeButton className="wide" onClick={end}>
          {over ? (side < sides ? 'สลับข้าง' : 'บันทึกเซ็ตนี้') : side < sides ? 'พอแล้ว สลับข้าง' : 'พอแล้ว บันทึกเวลาที่ทำได้'}
        </SafeButton>
      )}
    </div>
  )
}
