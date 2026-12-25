import { useEffect, useRef, useState } from 'react'
import { Button } from '../kit'
import { allowSound, buzz, tick } from '../useClock'
import { FigureAt, FigureStill } from './Figure'
import { guideOf, momentAt, repSeconds, type Guide, type Moment } from './guide'

const prefersStill = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const BREATH = { in: 'หายใจเข้า', out: 'หายใจออก' } as const

/** เวลาของอนิเมชันเป็นวินาที หยุดเดินเมื่อสลับไปแอปอื่น เพื่อไม่ให้นับครั้งต่อโดยไม่มีคนทำ */
function useSeconds(running: boolean, rate: number, end: number, onEnd: () => void) {
  const [sec, setSec] = useState(0)
  const total = useRef(0)
  const finish = useRef(onEnd)
  useEffect(() => {
    finish.current = onEnd
  })
  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    let drawn = 0
    const step = (now: number) => {
      total.current += Math.min(0.25, Math.max(0, now - last) / 1000) * rate
      last = now
      if (total.current >= end) {
        finish.current()
        return
      }
      // วาดราว 30 ภาพต่อวินาทีเพื่อประหยัดแบตเตอรี่
      if (now - drawn > 32) {
        drawn = now
        setSec(total.current)
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [running, rate, end])
  const reset = () => {
    total.current = 0
    setSec(0)
  }
  return [sec, reset] as const
}

/** แถบสองช่วงของหนึ่งครั้ง ยาวตามเวลาของแต่ละช่วง */
function BeatBar({ guide, now }: { guide: Extract<Guide, { kind: 'move' }>; now: Moment }) {
  const [a, b] = guide.beats
  const split = (a.sec / (a.sec + b.sec)) * 200
  const fill = (i: 0 | 1, w: number) => (now.beat === i ? w * now.part : now.beat > i ? w : 0)
  return (
    <svg className="beats" viewBox="0 0 200 6" preserveAspectRatio="none" aria-hidden="true">
      <rect className="beat-track" width={split - 1.5} height="6" rx="3" />
      <rect className="beat-track" x={split + 1.5} width={198.5 - split} height="6" rx="3" />
      <rect className="beat-fill" width={fill(0, split - 1.5)} height="6" rx="3" />
      <rect className="beat-fill" x={split + 1.5} width={fill(1, 198.5 - split)} height="6" rx="3" />
    </svg>
  )
}

export interface CountPlan {
  /** จำนวนครั้งสูงสุดของเซ็ตนี้ */
  reps: number
  sides: 1 | 2
  onDone: (reps: number) => void
}

/** จำที่เลือกไว้ข้ามเซ็ตและข้ามท่า จนกว่าจะปิดแอป */
const chosen: { playing?: boolean; slow: boolean; sound: boolean } = { slow: false, sound: true }

type Follow = { side: 1 | 2; least: number; phase: 'go' | 'switch'; paused: boolean }
const READY = 3

/**
 * อนิเมชันนำท่า บอกว่าตอนนี้ต้องขยับไปทางไหน หายใจอย่างไร และกล้ามเนื้อส่วนไหนออกแรง
 * ถ้าส่ง `count` มาจะมีปุ่มนับจังหวะให้ทำตาม
 */
export function Coach({ id, name, count }: { id: string; name: string; count?: CountPlan | undefined }) {
  const guide = guideOf(id)
  const [still] = useState(prefersStill)
  const [playing, setPlaying] = useState(chosen.playing ?? !still)
  const [slow, setSlow] = useState(chosen.slow)
  const [sound, setSound] = useState(chosen.sound)
  useEffect(() => {
    Object.assign(chosen, { slow, sound })
  }, [slow, sound])
  const [follow, setFollow] = useState<Follow | null>(null)
  const counting = follow?.phase === 'go' && !follow.paused
  // สามวินาทีแรกของการนับคือเวลาเตรียมตัว
  const lead = follow ? READY : 0
  const end = follow && count && guide.kind === 'move' ? READY + count.reps * repSeconds(guide) : Infinity
  const [sec, reset] = useSeconds(follow ? counting : playing, slow ? 0.7 : 1, end, () => {
    buzz()
    if (count) endSide(count.reps)
  })

  const ready = follow !== null && sec < lead
  const now = momentAt(guide, Math.max(0, sec - lead))
  const beat = guide.kind === 'move' ? guide.beats[now.beat] : null

  const start = (side: 1 | 2, least: number) => {
    allowSound()
    reset()
    setFollow({ side, least, phase: 'go', paused: false })
  }
  function endSide(reps: number) {
    if (!follow || !count) return
    const least = Math.min(follow.least, reps)
    if (follow.side < count.sides && reps > 0) {
      reset()
      setFollow({ ...follow, least, phase: 'switch' })
      return
    }
    setFollow(null)
    reset()
    if (least > 0) count.onDone(least)
  }

  const cueKey = follow && counting && !ready ? `${now.reps}-${now.beat}` : ''
  useEffect(() => {
    if (cueKey && sound) tick(beat?.breath === 'out')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ดังครั้งเดียวเมื่อเปลี่ยนช่วง
  }, [cueKey])

  const showPair = !follow && !playing
  const t = still && beat ? beat.to : now.t
  return (
    <div className="coach">
      <div className={`stage ${showPair ? 'pair' : ''}`}>
        {showPair ? (
          <>
            <FigureStill id={id} at={0} label={`จังหวะเริ่มของท่า ${name}`} />
            <FigureStill id={id} at={1} label={`จังหวะสุดท้ายของท่า ${name}`} />
          </>
        ) : (
          <FigureAt id={id} t={ready || follow?.phase === 'switch' ? 0 : t} to={beat && !ready ? beat.to : null} effort={now.breath === 'out' ? 1 : 0.72} label={`ภาพสาธิตท่า ${name}`} />
        )}
        {follow && follow.phase === 'go' && (
          <p className="rep-count" aria-live="polite">
            {ready ? (
              <>
                <span>เตรียมตัว</span> <strong>{Math.ceil(lead - sec)}</strong>
              </>
            ) : (
              <>
                <span>ครั้งที่</span> <strong>{Math.min(now.reps + 1, count?.reps ?? 1)}</strong>
                <span className="sr"> จาก {count?.reps}</span>
              </>
            )}
          </p>
        )}
      </div>

      {guide.kind === 'move' && (
        <p className="sr">
          จังหวะหนึ่งครั้งใช้ราว {repSeconds(guide)} วินาที {guide.beats.map((b) => `${b.say} พร้อม${BREATH[b.breath]}`).join(' แล้ว')}
        </p>
      )}
      <div className="cue" aria-hidden="true">
        {showPair && guide.kind === 'move' ? (
          <p className="cue-pair">
            {guide.beats.map((b) => (
              <span key={b.to}>
                <strong>{b.say}</strong> {BREATH[b.breath]}
              </span>
            ))}
          </p>
        ) : (
          <>
            <p className="cue-now">
              <strong>{ready ? 'จัดท่าเริ่มให้พร้อม' : follow?.phase === 'switch' ? 'สลับข้าง' : now.say}</strong>
              <span className={`breath ${now.breath}`}>{ready || follow?.phase === 'switch' ? '' : BREATH[now.breath]}</span>
            </p>
            {guide.kind === 'move' && <BeatBar guide={guide} now={ready ? { ...now, part: 0 } : now} />}
          </>
        )}
      </div>

      {follow?.phase === 'switch' ? (
        <div className="actions center">
          <Button onClick={() => start(2, follow.least)}>เริ่มนับข้างที่ 2</Button>
          <Button tone="quiet" onClick={() => setFollow(null)}>
            เลิกนับ
          </Button>
        </div>
      ) : follow ? (
        <div className="actions center">
          <Button onClick={() => endSide(ready ? 0 : now.reps)}>{ready ? 'ยกเลิกการนับ' : `พอแล้ว ได้ ${now.reps} ครั้ง`}</Button>
          <Button tone="plain" onClick={() => setFollow({ ...follow, paused: !follow.paused })}>
            {follow.paused ? 'นับต่อ' : 'พักนับ'}
          </Button>
          <Button tone="quiet" onClick={() => setSlow((v) => !v)} aria-pressed={slow}>
            ช้าลง
          </Button>
          <Button tone="quiet" onClick={() => setSound((v) => !v)} aria-pressed={!sound}>
            ปิดเสียงจังหวะ
          </Button>
        </div>
      ) : (
        <div className="actions center">
          {count && guide.kind === 'move' && (
            <Button tone="plain" onClick={() => start(1, count.reps)}>
              นับจังหวะให้ทำตาม
            </Button>
          )}
          <Button
            tone="quiet"
            onClick={() => {
              chosen.playing = !playing
              setPlaying(!playing)
            }}
          >
            {playing ? 'หยุดภาพ' : 'เล่นภาพ'}
          </Button>
        </div>
      )}
    </div>
  )
}
