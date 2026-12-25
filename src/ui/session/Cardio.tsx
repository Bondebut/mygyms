import { useEffect, useState } from 'react'
import { hrZones } from '../../domain/assessment'
import { cardioSegments, type CardioPlan } from '../../domain/plan'
import type { ActiveSession, Body } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { setCardio, setTimer } from '../../state/actions'
import { update } from '../../state/store'
import { cardioDetail, cardioText, clock, paceName } from '../describe'
import { Button, Meter, PageTitle, Stepper } from '../kit'
import { INTENSITY_TEXT } from '../text'
import { buzz, useClock } from '../useClock'

export function Cardio({ cardio, body, permit, step, timer, onDone }: { cardio: CardioPlan; body: Body; permit: Permit; step: number; timer: ActiveSession['timer']; /** true คือตั้งใจข้าม */ onDone: (skip?: boolean) => void }) {
  const t = useClock({
    saved: timer?.step === step ? { done: timer.done, since: timer.since === null ? null : Date.parse(timer.since) } : undefined,
    onChange: (c) => update((s) => setTimer(s, { step, done: Math.min(86_400, c.done), since: c.since === null ? null : new Date(c.since).toISOString() })),
  })
  const [minutes, setMinutes] = useState<number | null>(null)
  const segments = cardioSegments(cardio)
  const total = cardio.minutes * 60
  const ends = segments.map((_, i) => segments.slice(0, i + 1).reduce((sum, s) => sum + s.minutes * 60, 0))
  const at = ends.findIndex((end) => t.elapsed < end)
  const segment = segments[at]
  const left = (ends[at] ?? 0) - t.elapsed
  const over = at === -1
  const intensity = segment?.hard ? 'vigorous' : cardio.rounds ? 'light' : cardio.intensity
  const zones = hrZones(permit.age, body.restingHr)
  const zone = zones[intensity]

  useEffect(() => {
    if (at !== 0) buzz()
  }, [at])

  const name = segment && cardio.kind === 'walkjog' && cardio.rounds ? (segment.hard ? 'วิ่งเหยาะ' : 'เดินสบายๆ') : cardio.rounds ? (segment?.hard ? 'เร่งขึ้น' : 'ผ่อนเบา') : paceName(cardio, cardio.intensity)

  if (minutes !== null) {
    return (
      <>
        <PageTitle focusKey="cardio-end">ทำคาร์ดิโอไปกี่นาที</PageTitle>
        <Stepper label="เวลาที่ทำจริง" unit="นาที" value={minutes} onChange={setMinutes} max={300} />
        <Button
          className="wide"
          onClick={() => {
            update((s) => setCardio(s, minutes))
            onDone()
          }}
        >
          บันทึกคาร์ดิโอ
        </Button>
        <Button tone="quiet" onClick={() => setMinutes(null)}>
          กลับไปจับเวลา
        </Button>
      </>
    )
  }

  return (
    <>
      <PageTitle focusKey="cardio">{cardioText(cardio)}</PageTitle>
      <p className="soft">{cardioDetail(cardio)}</p>
      <section className="rest sky">
        <h2 aria-live="polite">{over ? 'ครบเวลาแล้ว' : name}</h2>
        <p className="timer" role="timer">
          {over ? clock(0) : clock(left)}
        </p>
        <Meter value={Math.min(total, t.elapsed)} max={total} label={`ผ่านไป ${Math.floor(t.elapsed / 60)} จาก ${cardio.minutes} นาที`} />
        {!over && segments.length > 1 && <p className="soft">เหลือทั้งหมด {clock(total - t.elapsed)}</p>}
      </section>
      <p className="note">
        ออกแรงให้{INTENSITY_TEXT[intensity].feel} {INTENSITY_TEXT[intensity].scale}
        {permit.heartRateOk && ` ชีพจรราว ${zone[0]} ถึง ${zone[1]}`}
      </p>
      <div className="actions">
        {!over &&
          (t.running ? (
            <Button tone="plain" onClick={t.pause}>
              หยุดชั่วคราว
            </Button>
          ) : (
            <Button onClick={t.start}>{t.elapsed > 0 ? 'ทำต่อ' : 'เริ่มจับเวลา'}</Button>
          ))}
        <Button
          tone={over ? 'main' : 'plain'}
          onClick={() => {
            t.pause()
            // จับเวลาค้างไว้จนเกินแผนไปมาก แปลว่าน่าจะลืมกดหยุด
            setMinutes(t.elapsed < 30 || t.elapsed > total * 1.5 ? cardio.minutes : Math.max(1, Math.round(t.elapsed / 60)))
          }}
        >
          {over ? 'บันทึกคาร์ดิโอ' : t.elapsed > 0 ? 'จบคาร์ดิโอ' : 'ทำเสร็จแล้ว ใส่เวลาเอง'}
        </Button>
      </div>
      <Button tone="quiet" onClick={() => onDone(true)}>
        ข้ามคาร์ดิโอ
      </Button>
    </>
  )
}
