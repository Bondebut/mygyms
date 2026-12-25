import { useState } from 'react'
import { addDays, thaiDate } from '../../domain/dates'
import { EXERCISE_BY_ID } from '../../domain/exercises'
import { METRIC_INFO } from '../../domain/goals'
import { METRICS, type AppState, type Metric } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { exerciseTrend, weeklyStats } from '../../domain/stats'
import { addMeasure, newId } from '../../state/actions'
import { logDay, type View } from '../../state/derive'
import { update } from '../../state/store'
import { BarChart, LineChart } from '../Chart'
import { Button, NumberField, PageTitle, SourceLink, parseNumber } from '../kit'
import { go } from '../route'

const STOP_TEXT = { symptom: 'หยุดเพราะมีอาการ', pain: 'หยุดเพราะเจ็บ', time: 'จบก่อนครบ' } as const

export function Progress({ state, view, today }: { state: AppState; view: View; today: string }) {
  const { logs, measures, goal } = state
  const weeks = weeklyStats(logs, logDay, today)
  const outcome = goal?.outcome
  const noWeight = !(view.permit?.weightTalkOk ?? !state.profile?.health.conditions.includes('eatingDisorder'))
  const shown = (m: Metric) => !(noWeight && (m === 'weight' || m === 'waist'))
  const withData = METRICS.filter((m) => shown(m) && measures.some((x) => x.metric === m))
  const trained = [...new Set(logs.flatMap((l) => l.entries.filter((e) => e.sets.length).map((e) => e.exerciseId)))].filter((id) => EXERCISE_BY_ID.has(id))

  return (
    <main className="wrap stack">
      <PageTitle>ผลลัพธ์</PageTitle>

      {!logs.length && !measures.length && (
        <section className="empty">
          <p>ยังไม่มีข้อมูล ฝึกครั้งแรกเสร็จแล้วผลจะขึ้นที่นี่</p>
          <Button onClick={() => go('today')}>ไปที่แผนวันนี้</Button>
        </section>
      )}

      {withData.map((m) => {
        const isGoal = outcome?.metric === m && goal
        const list = measures.filter((x) => x.metric === m && (!isGoal || x.on >= goal.startOn)).toSorted((a, b) => a.on.localeCompare(b.on))
        return (
          <section key={m}>
            <LineChart
              title={METRIC_INFO[m].name}
              unit={METRIC_INFO[m].unit}
              points={list}
              {...(isGoal ? { target: outcome.to, endOn: addDays(goal.startOn, goal.weeks * 7) } : {})}
            />
          </section>
        )
      })}

      <MeasureForm today={today} permit={view.permit} first={outcome?.metric} hidden={(m) => !shown(m)} />

      {weeks.length > 0 && (
        <section>
          <BarChart
            title="คาร์ดิโอรายสัปดาห์"
            unit="นาที"
            target={150}
            legend={['ปานกลางขึ้นไป (นาทีหนักนับสองเท่า)', 'เบา ไม่นับเข้าเป้า']}
            bars={weeks.map((w) => ({ label: thaiDate(w.start), value: w.aerobic, extra: w.easy }))}
          />
          <SourceLink id="who" />
        </section>
      )}

      {trained.length > 0 && <Lifts state={state} ids={trained} />}

      {logs.length > 0 && (
        <section>
          <h2>บันทึกการฝึก {logs.length} ครั้ง</h2>
          <ul className="loglist">
            {logs
              .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt))
              .slice(0, 30)
              .map((l) => (
                <li key={l.id}>
                  <span className="move-name">
                    {l.title}
                    {l.light && ' แบบเบา'}
                  </span>
                  <span className="soft">
                    {thaiDate(logDay(l), true)} ใช้เวลา {l.minutes} นาที{l.effort !== undefined && ` เหนื่อย ${l.effort} จาก 10`}
                    {l.stopped && ` (${STOP_TEXT[l.stopped]})`}
                  </span>
                </li>
              ))}
          </ul>
          {logs.length > 30 && <p className="soft">แสดง 30 ครั้งล่าสุด ข้อมูลทั้งหมดอยู่ในไฟล์สำรอง</p>}
        </section>
      )}
    </main>
  )
}

function Lifts({ state, ids }: { state: AppState; ids: string[] }) {
  const [id, setId] = useState(ids[0] ?? '')
  const points = exerciseTrend(id, state.logs, logDay)
  const unit = points[0]?.unit ?? 'ครั้ง'
  return (
    <section>
      <h2>พัฒนาการรายท่า</h2>
      <div className="field">
        <label htmlFor="lift">ท่า</label>
        <select id="lift" value={id} onChange={(e) => setId(e.target.value)}>
          {ids.map((x) => (
            <option key={x} value={x}>
              {EXERCISE_BY_ID.get(x)?.name}
            </option>
          ))}
        </select>
      </div>
      {points.length ? <LineChart title="เซ็ตที่ดีที่สุดของแต่ละวัน" unit={unit} points={points} /> : <p className="soft">ยังไม่มีตัวเลขของท่านี้</p>}
    </section>
  )
}

function MeasureForm({ today, permit, first, hidden }: { today: string; permit: Permit | null; first: Metric | undefined; hidden: (m: Metric) => boolean }) {
  const options = METRICS.filter((m) => {
    if (hidden(m)) return false
    const info = METRIC_INFO[m]
    if (!info.test) return true
    // ทดสอบสมรรถภาพได้เฉพาะเมื่อผ่านการคัดกรองแล้ว
    return permit?.selfTestOk === true && !((m === 'pushups' || m === 'plank') && permit.banned.has('floor'))
  })
  const [metric, setMetric] = useState<Metric | ''>(first && options.includes(first) ? first : (options[0] ?? ''))
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState('')
  if (!metric || !options.includes(metric)) return null
  const info = METRIC_INFO[metric]
  return (
    <section>
      <h2>บันทึกค่าที่วัดวันนี้</h2>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const n = parseNumber(text)
          if (n === null || n < info.min || n > info.max) {
            setError(`ใส่ตัวเลขระหว่าง ${info.min} ถึง ${info.max}`)
            return
          }
          update((s) => addMeasure(s, { id: newId(), on: today, metric, value: Math.round(n * 10) / 10 }))
          setText('')
          setSaved(`บันทึก${info.name} ${n} ${info.unit} แล้ว`)
        }}
      >
        <div className="field">
          <label htmlFor="metric">สิ่งที่วัด</label>
          <select
            id="metric"
            value={metric}
            onChange={(e) => {
              setMetric(e.target.value as Metric)
              setError(undefined)
              setSaved('')
            }}
          >
            {options.map((m) => (
              <option key={m} value={m}>
                {METRIC_INFO[m].name}
              </option>
            ))}
          </select>
        </div>
        <NumberField
          label={info.name}
          unit={info.unit}
          hint={info.how}
          decimal
          value={text}
          onChange={(v) => {
            setText(v)
            setError(undefined)
          }}
          error={error}
        />
        <p className="soft" role="status">
          {saved}
        </p>
        <Button type="submit" tone="plain">
          บันทึก{info.name}
        </Button>
      </form>
    </section>
  )
}
