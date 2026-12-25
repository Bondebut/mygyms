import { useState } from 'react'
import { addDays, daysBetween, logDay, thaiDate } from '../../domain/dates'
import { EXERCISE_BY_ID } from '../../domain/exercises'
import { METRIC_INFO, testOk } from '../../domain/goals'
import { METRICS, type AppState, type Measure, type Metric, type Profile, type SessionLog } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { weeklySets } from '../../domain/plan'
import { STEADY, exerciseTrend, records, steadyWeeks, trainedSets, weeklyStats } from '../../domain/stats'
import { addMeasure, newId, removeLog, removeMeasure } from '../../state/actions'
import type { View } from '../../state/derive'
import { update } from '../../state/store'
import { BarChart, LineChart } from '../Chart'
import { setText } from '../describe'
import { Button, Dialog, Meter, NumberField, PageTitle, SourceLink, focusFirstError, parseNumber } from '../kit'
import { LogDialog } from '../LogDialog'
import { go } from '../route'
import { MUSCLE_TEXT } from '../text'

const STOP_TEXT = { symptom: 'หยุดเพราะมีอาการ', pain: 'หยุดเพราะเจ็บ', time: 'จบก่อนครบ' } as const

export function Progress({ state, view, today }: { state: AppState; view: View; today: string }) {
  const { logs, measures, goal } = state
  const weeks = weeklyStats(logs, logDay, today)
  const outcome = goal?.outcome
  const noWeight = !(view.permit?.weightTalkOk ?? !state.profile?.health.conditions.includes('eatingDisorder'))
  const shown = (m: Metric) => !(noWeight && (m === 'weight' || m === 'waist'))
  const withData = METRICS.filter((m) => shown(m) && measures.some((x) => x.metric === m))
  const [looking, setLooking] = useState<string | null>(null)
  // กราฟแสดงแค่ 12 สัปดาห์ แต่ความต่อเนื่องนับทั้งหมด
  const steady = steadyWeeks(weeklyStats(logs, logDay, today, Infinity))
  const days = state.profile?.setup.days.length ?? STEADY
  const [gone, setGone] = useState<{ measure: Measure } | { log: SessionLog } | null>(null)
  const trained = [...new Set(logs.flatMap((l) => l.entries.filter((e) => e.sets.length).map((e) => e.exerciseId)))].filter((id) => EXERCISE_BY_ID.has(id))

  return (
    <main className="wrap stack panels">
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
            <details>
              <summary>ลบค่าที่บันทึกผิด</summary>
              <ul className="links">
                {list.toReversed().map((x) => (
                  <li key={x.id}>
                    <span>
                      {thaiDate(x.on, true)} {x.value} {METRIC_INFO[m].unit}
                    </span>
                    <Button tone="plain" aria-label={`ลบ ${METRIC_INFO[m].name} ${x.value} วันที่ ${thaiDate(x.on, true)}`} onClick={() => setGone({ measure: x })}>
                      ลบ
                    </Button>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )
      })}

      <MeasureForm today={today} permit={view.permit} limits={state.profile?.fitness.limitations ?? []} first={outcome?.metric} hidden={(m) => !shown(m)} />

      {weeks.length > 0 && (
        <section>
          <BarChart title="จำนวนครั้งที่ฝึกต่อสัปดาห์" unit="ครั้ง" target={days} bars={weeks.map((w) => ({ label: thaiDate(w.start), value: w.sessions }))} />
          <p>
            {steady >= 2
              ? `ฝึกอย่างน้อยสัปดาห์ละ ${STEADY} ครั้งต่อเนื่องมา ${steady} สัปดาห์แล้ว`
              : steady === 1
                ? `ฝึกครบ ${STEADY} ครั้งในหนึ่งสัปดาห์แล้ว ทำได้อีกสัปดาห์จะเริ่มนับความต่อเนื่อง`
                : `ฝึกให้ได้สัปดาห์ละ ${STEADY} ครั้งเพื่อเริ่มนับความต่อเนื่อง`}
            {days > STEADY && ` สัปดาห์ที่ได้ ${STEADY} ครั้งก็นับ ไม่ต้องครบทุกวันตามแผน`}
          </p>
        </section>
      )}

      <WeekMuscles state={state} view={view} />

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
                  <span>
                    <span className="move-name">
                      {l.title}
                      {l.light && ' แบบเบา'}
                    </span>
                    <span className="soft">
                      {thaiDate(logDay(l), true)} ใช้เวลา {l.minutes} นาที{l.effort !== undefined && ` เหนื่อย ${l.effort} จาก 10`}
                      {l.stopped && ` (${STOP_TEXT[l.stopped]})`}
                    </span>
                  </span>
                  <Button tone="plain" aria-label={`ดูและแก้ ${l.title} วันที่ ${thaiDate(logDay(l), true)}`} onClick={() => setLooking(l.id)}>
                    ดูและแก้
                  </Button>
                </li>
              ))}
          </ul>
          {logs.length > 30 && <p className="soft">แสดง 30 ครั้งล่าสุด ข้อมูลทั้งหมดอยู่ในไฟล์สำรอง</p>}
        </section>
      )}

      <LogDialog log={logs.find((l) => l.id === looking) ?? null} onClose={() => setLooking(null)} onDelete={(l) => setGone({ log: l })} />

      <Dialog open={gone !== null} onClose={() => setGone(null)} title={gone && 'log' in gone ? 'ลบบันทึกการฝึกนี้' : 'ลบค่าที่วัดนี้'}>
        {gone && (
          <>
            {'log' in gone ? (
              <p>
                {gone.log.title} วันที่ {thaiDate(logDay(gone.log), true)} จะหายไปจากผลลัพธ์และแผน กู้คืนไม่ได้ ท่าที่ตัดออกเพราะเจ็บจะยังไม่กลับมาเอง
              </p>
            ) : (
              <p>
                {METRIC_INFO[gone.measure.metric].name} {gone.measure.value} {METRIC_INFO[gone.measure.metric].unit} วันที่ {thaiDate(gone.measure.on, true)} จะหายไปและกู้คืนไม่ได้
              </p>
            )}
            <div className="actions">
              <Button tone="plain" onClick={() => setGone(null)}>
                ไม่ลบ
              </Button>
              <Button
                onClick={() => {
                  update((s) => ('log' in gone ? removeLog(s, gone.log.id) : removeMeasure(s, gone.measure.id)))
                  setGone(null)
                }}
              >
                ลบ
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </main>
  )
}

/** กล้ามเนื้อที่ฝึกแล้วในสัปดาห์นี้เทียบกับแผน เห็นได้ว่ามัดไหนยังขาด */
function WeekMuscles({ state, view }: { state: AppState; view: View }) {
  const week = view.program?.weeks[view.week - 1]
  if (!week || !view.start) return null
  const from = addDays(view.start, (view.week - 1) * 7)
  const mine = state.logs.filter((l) => daysBetween(from, logDay(l)) >= 0 && daysBetween(from, logDay(l)) < 7)
  const done = trainedSets(mine)
  const plan = [...weeklySets(week)].sort((a, b) => b[1] - a[1])
  if (!plan.length) return null
  return (
    <section>
      <h2>
        กล้ามเนื้อที่ฝึกสัปดาห์นี้ <span className="soft">(เซ็ต)</span>
      </h2>
      <ul className="muscles">
        {plan.map(([m, sets]) => (
          <li key={m}>
            <span className="move-name">{MUSCLE_TEXT[m]}</span>
            <Meter value={done.get(m) ?? 0} max={sets} label={`${MUSCLE_TEXT[m]}ฝึกแล้ว ${done.get(m) ?? 0} จาก ${sets} เซ็ต`} />
            <span aria-hidden="true">
              {done.get(m) ?? 0} จาก {sets}
            </span>
          </li>
        ))}
      </ul>
      <p className="soft">มัดที่ช่วยออกแรงนับครึ่งเซ็ต</p>
    </section>
  )
}

/** สถิติล่าสุดที่แสดงก่อนกดดูทั้งหมด */
const TOP = 5

const Best = ({ list }: { list: ReturnType<typeof records> }) => (
  <ul className="records">
    {list.map((r) => (
      <li key={r.exerciseId}>
        <span className="move-name">{EXERCISE_BY_ID.get(r.exerciseId)?.name}</span>
        <span>{setText(r.set)}</span>
        <span className="soft">{thaiDate(r.on)}</span>
      </li>
    ))}
  </ul>
)

function Lifts({ state, ids }: { state: AppState; ids: string[] }) {
  const [id, setId] = useState(ids[0] ?? '')
  const best = records(state.logs, logDay).filter((r) => ids.includes(r.exerciseId))
  const points = exerciseTrend(id, state.logs, logDay)
  const unit = points[0]?.unit ?? 'ครั้ง'
  return (
    <section>
      <h2>สถิติที่ดีที่สุด</h2>
      {best.length > 0 && <Best list={best.slice(0, TOP)} />}
      {best.length > TOP && (
        <details>
          <summary>ดูอีก {best.length - TOP} ท่า</summary>
          <Best list={best.slice(TOP)} />
        </details>
      )}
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

function MeasureForm({ today, permit, limits, first, hidden }: { today: string; permit: Permit | null; limits: Profile['fitness']['limitations']; first: Metric | undefined; hidden: (m: Metric) => boolean }) {
  const options = METRICS.filter((m) => {
    if (hidden(m)) return false
    // ทดสอบสมรรถภาพได้เฉพาะเมื่อผ่านการคัดกรองแล้ว
    return !METRIC_INFO[m].test || (permit !== null && testOk(m, permit, limits))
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
            focusFirstError()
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
