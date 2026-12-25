import { useState } from 'react'
import type { Session } from '../../domain/plan'
import { MATERNITY_FLAG_TEXT, RED_FLAGS, RED_FLAG_TEXT, maternityFlags, preparations, readiness, type MaternityFlag, type RedFlag } from '../../domain/readiness'
import type { AppState } from '../../domain/schema'
import { begin, hold, tweakFor } from '../../state/actions'
import { inPlay, type View } from '../../state/derive'
import { update } from '../../state/store'
import { AdaptToday } from '../Adapt'
import { countMoves } from '../describe'
import { Button, CheckGroup, PageTitle, RadioGroup, focusFirstError } from '../kit'
import { go } from '../route'
import { allowSound } from '../useClock'

type Ready = View & { program: NonNullable<View['program']>; permit: NonNullable<View['permit']>; fit: NonNullable<View['fit']> }

/** ถามก่อนฝึกทุกครั้ง ใช้เวลาไม่ถึงครึ่งนาที */
export function ReadinessCheck({ session: planned, state, view }: { session: Session; state: AppState; view: Ready }) {
  const { permit, today } = view
  const adapt = tweakFor(state, planned.id, today)
  const session = inPlay(view, planned, adapt ? { adapt } : {})
  const moves = countMoves(session)
  const [flags, setFlags] = useState<(RedFlag | MaternityFlag)[] | null>(null)
  const [sick, setSick] = useState<'yes' | 'no' | null>(null)
  const [energy, setEnergy] = useState<'good' | 'low' | null>(null)
  const [tried, setTried] = useState(false)
  const [resting, setResting] = useState(false)
  const cardio = session.blocks.find((b) => b.type === 'cardio')?.cardio
  const outdoor = cardio !== undefined && (cardio.modality === 'walk' || cardio.modality === 'jog' || cardio.modality === 'bike')

  if (resting) {
    return (
      <main className="wrap narrow stack">
        <PageTitle focusKey="rest">วันนี้พักก่อน</PageTitle>
        <p>รอให้หายไข้หรือหายป่วยครบ 48 ชั่วโมงแล้วค่อยกลับมาฝึก ร่างกายจะฟื้นตัวเร็วกว่า พลาดไปหนึ่งครั้งไม่ทำให้ผลที่ฝึกมาหายไป</p>
        <p>ครั้งแรกที่กลับมา ให้เลือก “เพลียหรือนอนน้อย” เพื่อฝึกแบบเบา</p>
        <Button onClick={() => go('today')}>กลับหน้าวันนี้</Button>
      </main>
    )
  }

  const submit = () => {
    setTried(true)
    if (!flags || !sick || !energy) {
      focusFirstError()
      return
    }
    const r = readiness({ flags, sick: sick === 'yes', energy })
    if (r === 'stop') {
      update((s) => hold(s, today))
      go('session', 'stopped')
    } else if (r === 'rest') setResting(true)
    else {
      allowSound()
      update((s) => begin(s, session.id, r === 'light', new Date().toISOString(), adapt))
    }
  }

  return (
    <main className="wrap narrow stack">
      <PageTitle focusKey="ready">พร้อมฝึก{session.title}ไหม</PageTitle>
      <div className="line">
        <ul className="tags" aria-label="การฝึกครั้งนี้">
          <li>{session.minutes} นาที</li>
          {moves > 0 && <li>{moves} ท่า</li>}
          {adapt && <li>ปรับเฉพาะวันนี้</li>}
        </ul>
        <AdaptToday session={planned} state={state} view={view} />
      </div>
      <CheckGroup
        legend="วันนี้มีอาการเหล่านี้ไหม"
        options={[
          ...RED_FLAGS.map((v) => ({ value: v as RedFlag | MaternityFlag, label: RED_FLAG_TEXT[v] })),
          ...maternityFlags(permit).map((v) => ({ value: v as RedFlag | MaternityFlag, label: MATERNITY_FLAG_TEXT[v] })),
        ]}
        none="ไม่มีข้อไหนเลย"
        value={flags}
        onChange={setFlags}
        error={tried && !flags ? 'ตอบข้อนี้ก่อนเริ่มฝึก' : undefined}
      />
      <RadioGroup
        legend="มีไข้ ไม่สบาย หรือเพิ่งหายไม่ถึง 48 ชั่วโมง"
        columns
        options={[
          { value: 'no', label: 'ไม่ใช่' },
          { value: 'yes', label: 'ใช่' },
        ]}
        value={sick}
        onChange={setSick}
        error={tried && !sick ? 'ตอบข้อนี้ก่อนเริ่มฝึก' : undefined}
      />
      <RadioGroup
        legend="แรงวันนี้เป็นอย่างไร"
        columns
        options={[
          { value: 'good', label: 'ปกติ' },
          { value: 'low', label: 'เพลียหรือนอนน้อย', hint: 'แผนวันนี้จะเบาลง' },
        ]}
        value={energy}
        onChange={setEnergy}
        error={tried && !energy ? 'ตอบข้อนี้ก่อนเริ่มฝึก' : undefined}
      />
      <section>
        <h2>เตรียมตัว</h2>
        <ul>
          {preparations(permit, outdoor).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <Button tone="plain" onClick={() => go('today')}>
          ยังไม่ฝึก
        </Button>
        <Button onClick={submit}>เริ่มอบอุ่นร่างกาย</Button>
      </div>
    </main>
  )
}
