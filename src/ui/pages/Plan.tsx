import { useState } from 'react'
import { DAY_NAMES, thaiDate, weekday } from '../../domain/dates'
import { GOAL_INFO } from '../../domain/goals'
import { PHASE_NAME, sessionDate, weeklySets } from '../../domain/plan'
import { getExercise } from '../../domain/exercises'
import { swapInPlan } from '../../state/actions'
import { settle, type View } from '../../state/derive'
import { update } from '../../state/store'
import { CalendarButton } from '../Calendar'
import { Button, Icon, PageTitle, ReasonList } from '../kit'
import { go } from '../route'
import { SessionDetail } from '../SessionDetail'
import { MUSCLE_TEXT } from '../text'
import { PlanTabs } from './Templates'
import { WeekBar } from '../WeekBar'

export function Plan({ view }: { view: View & { program: NonNullable<View['program']>; fit: NonNullable<View['fit']>; start: string } }) {
  const { program, start, done, today } = view
  const last = program.weeks.length
  const [n, setN] = useState(Math.min(last, Math.max(1, view.week)))
  const [swapped, setSwapped] = useState('')
  const week = program.weeks[n - 1]
  if (!week) return null
  const sets = [...weeklySets(week)].sort((a, b) => b[1] - a[1])
  const sessions = week.sessions.toSorted((a, b) => sessionDate(a, start).localeCompare(sessionDate(b, start)))
  const change = (from: string, to: string) => {
    update((x) => swapInPlan(settle(x, today), from, to))
    setSwapped(`ใช้${getExercise(to).name}แทน${getExercise(from).name}ในแผนแล้ว`)
  }
  return (
    <main className="wrap stack panels">
      <PlanTabs at="plan" />
      <header className="page-head">
        <PageTitle>{program.template ? `แผน${program.template.name}` : `แผน ${last} สัปดาห์เพื่อ${GOAL_INFO[program.goal.type].name}`}</PageTitle>
        <p className="lead">
          {program.template ? `${last} สัปดาห์ เป้าหมาย${GOAL_INFO[program.goal.type].name}` : 'แอปจัดให้จากผลประเมิน วันว่าง และอุปกรณ์ของคุณ'}
        </p>
      </header>
      {program.goal.template && !program.template && (
        <section className="note">
          <p>{program.why[0]?.text}</p>
          <Button tone="plain" onClick={() => go('goal', program.goal.template)}>
            เลือกวันให้แผนเดิม
          </Button>
        </section>
      )}

      <section>
        <div className="week-nav">
          <h2 aria-live="polite">
            สัปดาห์ {n}
            {n === view.week && ' (ตอนนี้)'}
            <span className="soft">
              {PHASE_NAME[week.phase]}
              {week.lighter && ' แบบเบา'}
            </span>
          </h2>
          <Button tone="plain" onClick={() => setN(n - 1)} disabled={n <= 1} aria-label="สัปดาห์ก่อนหน้า">
            ก่อนหน้า
          </Button>
          <Button tone="plain" onClick={() => setN(n + 1)} disabled={n >= last} aria-label="สัปดาห์ถัดไป">
            ถัดไป
          </Button>
        </div>
        <WeekBar week={week} done={n <= view.week ? done : new Set()} startDay={weekday(start)} />
        <p className="soft" role="status">
          {swapped}
        </p>
        <ul className="sessions">
          {sessions.map((s) => {
            const on = sessionDate(s, start)
            return (
              <li key={s.id}>
                <details>
                  <summary>
                    <span>
                      <span className="move-name">{s.title}</span>
                      <span className="soft">
                        วัน{DAY_NAMES[s.weekday]}ที่ {thaiDate(on)}
                        {on === today && ' (วันนี้)'} ราว {s.minutes} นาที
                      </span>
                    </span>
                    {done.has(s.id) && (
                      <span className="did">
                        <Icon name="check" />
                        ทำแล้ว
                      </span>
                    )}
                  </summary>
                  <SessionDetail session={s} swap={{ fit: view.fit, level: program.level, onPick: change }} />
                </details>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <h2>ทำไมแผนเป็นแบบนี้</h2>
        <ReasonList items={program.why} />
      </section>

      {sets.length > 0 && (
        <section>
          <h2>จำนวนเซ็ตในสัปดาห์ {n}</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">กล้ามเนื้อ</th>
                <th scope="col">เซ็ต</th>
              </tr>
            </thead>
            <tbody>
              {sets.map(([m, v]) => (
                <tr key={m}>
                  <th scope="row">{MUSCLE_TEXT[m]}</th>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="soft">มัดที่ช่วยออกแรงนับครึ่งเซ็ต</p>
        </section>
      )}
      <div className="actions">
        <CalendarButton view={view} />
        <Button tone="plain" onClick={() => go('goal')}>
          เปลี่ยนเป้าหมาย
        </Button>
        <Button tone="plain" onClick={() => go('assess', 6)}>
          เปลี่ยนวันและเวลา
        </Button>
      </div>
    </main>
  )
}
