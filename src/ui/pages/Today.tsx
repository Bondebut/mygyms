import { useState } from 'react'
import { DAY_NAMES, daysBetween, logDay, thaiDate, weekday } from '../../domain/dates'
import { GOAL_INFO, METRIC_INFO, goalOptions, lossTooFast } from '../../domain/goals'
import { PHASE_NAME, sessionDate, tooSoon, type Session } from '../../domain/plan'
import { comeback } from '../../domain/progression'
import type { AppState } from '../../domain/schema'
import { finish, hasWork, tweakFor } from '../../state/actions'
import { activeSession, agenda, inPlay, tally, type View } from '../../state/derive'
import { update } from '../../state/store'
import { AdaptToday } from '../Adapt'
import { Boards } from '../Cover'
import { countMoves } from '../describe'
import { Button, Meter, PageTitle } from '../kit'
import { go } from '../route'
import { SessionDetail } from '../SessionDetail'
import { MUSCLE_TEXT } from '../text'
import { WeekBar } from '../WeekBar'

type Ready = View & { program: NonNullable<View['program']>; permit: NonNullable<View['permit']>; fit: NonNullable<View['fit']>; start: string }

const mainMove = (s: Session) => s.blocks.find((b) => b.type === 'strength' || b.type === 'balance')

export function Today({ view, state }: { view: Ready; state: AppState }) {
  const { program, start, today, week } = view
  const [skipBack, setSkipBack] = useState(false)
  const current = program.weeks[week - 1]
  const plan = agenda(view)
  const recent = state.logs.filter((l) => daysBetween(logDay(l), today) <= 1 && daysBetween(logDay(l), today) >= 0)
  const trainedToday = recent.some((l) => logDay(l) === today)
  const lostFast = lossTooFast(state.measures)
  const goalOk = !state.profile || goalOptions(state.profile.body, view.permit).some((o) => o.type === program.goal.type && o.ok)

  if (state.active) return <Resume state={state} view={view} />

  if (week < 1) {
    return (
      <main>
        <header className="sky">
          <div className="wrap hero">
            <PageTitle>แผนเริ่มวัน{DAY_NAMES[weekday(start)]}ที่ {thaiDate(start)}</PageTitle>
            <p className="lead">ถ้าพร้อมแล้วเริ่มวันนี้ได้เลย สัปดาห์ที่ 1 จะนับจากวันนี้</p>
            <div className="actions">
              <Button onClick={() => update((s) => (s.goal ? { ...s, goal: { ...s.goal, startOn: today }, shiftDays: 0 } : s))}>เริ่มวันนี้</Button>
            </div>
          </div>
        </header>
      </main>
    )
  }

  if (!current) {
    const { done, total } = tally(view)
    return (
      <main>
        <header className="sky">
          <div className="wrap hero">
            <PageTitle>จบแผน {program.weeks.length} สัปดาห์แล้ว</PageTitle>
            <p className="lead">
              ฝึกไป {done} จาก {total} ครั้ง ดูผลเทียบกับวันเริ่ม แล้วตั้งเป้าหมายรอบใหม่ได้เลย
            </p>
            <div className="actions">
              <Button onClick={() => go('goal')}>ตั้งเป้าหมายใหม่</Button>
              <Button tone="plain" onClick={() => go('progress')}>
                ดูผลลัพธ์
              </Button>
            </div>
          </div>
        </header>
      </main>
    )
  }

  const back = skipBack ? null : comeback(state.logs, today, week, program.goal.startOn, start)
  const planned = plan.today
  const adapt = planned ? tweakFor(state, planned.id, today) : undefined
  const session = planned && inPlay(view, planned, adapt ? { adapt } : {})
  const doneToday = session !== null && view.done.has(session.id)
  const ready = session !== null && !doneToday && !trainedToday
  const lately = recent.flatMap((l) => l.entries.map((e) => e.exerciseId))
  const clash = session && !doneToday ? tooSoon(session, lately) : []
  // ครั้งที่แผนวางไว้พรุ่งนี้ ถ้าฝึกมัดเดียวกันวันนี้ พรุ่งนี้ต้องพัก
  const tomorrow = plan.next && daysBetween(today, plan.next.on) === 1 ? plan.next.session : null
  const others = current.sessions.filter((s) => !view.done.has(s.id) && s.id !== planned?.id).toSorted((a, b) => sessionDate(a, start).localeCompare(sessionDate(b, start)))

  const title = trainedToday ? 'วันนี้ฝึกแล้ว พักให้เต็มที่' : doneToday ? 'ฝึกของวันนี้ไปก่อนแล้ว วันนี้พักได้' : session ? `วันนี้ฝึก${session.title}` : 'วันนี้เป็นวันพัก'
  const block = session ? mainMove(session) : undefined
  const moveCount = session ? countMoves(session) : 0
  const figures = block && block.type !== 'cardio' ? block.items.slice(0, 2).map((i) => i.exerciseId) : []

  return (
    <main>
      <header className="sky">
        <div className="wrap hero">
          <p className="when">
            วัน{DAY_NAMES[weekday(today)]}ที่ {thaiDate(today)} สัปดาห์ที่ {week} จาก {program.weeks.length}
          </p>
          <PageTitle>{title}</PageTitle>
          {(doneToday || trainedToday || !session) && plan.next && (
            <p className="lead">
              ครั้งต่อไป {plan.next.session.title} วัน{DAY_NAMES[weekday(plan.next.on)]}ที่ {thaiDate(plan.next.on)}
            </p>
          )}
          <div className="prompt">
            <WeekBar week={current} done={view.done} now={session?.id ?? null} startDay={weekday(start)} center />
            {planned && ready && (
              <div className="prompt-foot">
                <ul className="tags" aria-label="การฝึกวันนี้">
                  <li>{session.minutes} นาที</li>
                  {moveCount > 0 && <li>{moveCount} ท่า</li>}
                  {adapt && <li>ปรับเฉพาะวันนี้</li>}
                </ul>
                <AdaptToday session={planned} state={state} view={view} />
                <Button onClick={() => go('session', session.id)}>เริ่มฝึก</Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="wrap stack today">
        {!goalOk && (
          <section className="note">
            <h2>เป้าหมายนี้ไม่เหมาะกับคุณแล้ว</h2>
            <p>ข้อมูลสุขภาพหรือน้ำหนักของคุณเปลี่ยนไป เลือกเป้าหมายใหม่ก่อนฝึกต่อ</p>
            <Button tone="plain" onClick={() => go('goal')}>
              เปลี่ยนเป้าหมาย
            </Button>
          </section>
        )}
        {lostFast !== null && view.permit.weightTalkOk && (
          <section className="note">
            <h2>น้ำหนักลดเร็วเกินไป</h2>
            <p>ลดเฉลี่ยสัปดาห์ละ {lostFast} กก. ซึ่งเร็วกว่าที่แนะนำ กินให้พอและพักให้มากขึ้น ถ้าไม่ได้ตั้งใจลดควรพบแพทย์</p>
          </section>
        )}
        {back && (
          <section className="note">
            <h2>{back.days === null ? 'ยังไม่ได้เริ่มแผนนี้' : 'ยินดีต้อนรับกลับมา'}</h2>
            <p>{back.text}</p>
            <div className="actions">
              <Button tone="plain" onClick={() => update((s) => ({ ...s, shiftDays: s.shiftDays + (week - back.week) * 7 }))}>
                เริ่มที่สัปดาห์ {back.week}
              </Button>
              <Button tone="quiet" onClick={() => setSkipBack(true)}>
                ทำต่อตามแผน
              </Button>
            </div>
          </section>
        )}
        {clash.length > 0 && !trainedToday && (
          <section className="note">
            <h2>เพิ่งฝึก{clash.map((m) => MUSCLE_TEXT[m]).join(' ')}ไป</h2>
            <p>กล้ามเนื้อมัดเดิมควรพักราว 48 ชั่วโมง เลื่อนไปฝึกพรุ่งนี้จะได้ผลดีกว่า ถ้าจะฝึกวันนี้ให้ลดเซ็ตลง</p>
          </section>
        )}

        <div className="duo">
          <GoalStrip view={view} state={state} />
          <section className="panel">
            <h2>
              สัปดาห์นี้คือช่วง{PHASE_NAME[current.phase]}
              {current.lighter && ' แบบเบา'}
            </h2>
            <p>{current.lighter ? 'ลดจำนวนเซ็ตลงให้ร่างกายฟื้นตัว สัปดาห์หน้ากลับมาเท่าเดิม' : PHASE_TEXT[current.phase]}</p>
          </section>
        </div>

        {ready && (
          <section className="panel">
            <h2>ในการฝึกครั้งนี้</h2>
            {figures.length > 0 && (
              <div className="wide">
                <Boards tone={program.goal.type} ids={figures} />
              </div>
            )}
            <SessionDetail session={session} />
          </section>
        )}

        {others.length > 0 && !trainedToday && (
          <section className="panel">
            {ready ? (
              <details>
                <summary>ฝึกครั้งอื่นของสัปดาห์นี้แทน</summary>
                <Others list={others} lately={lately} tomorrow={tomorrow} view={view} />
              </details>
            ) : (
              <>
                <h2>ถ้าอยากฝึกวันนี้</h2>
                <Others list={others} lately={lately} tomorrow={tomorrow} view={view} />
              </>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

/** ครั้งที่ยังไม่ได้ทำของสัปดาห์นี้ ทำก่อนหรือทำทีหลังวันในแผนก็ได้ ถ้ากล้ามเนื้อพักพอแล้ว */
function Others({ list, lately, tomorrow, view }: { list: Session[]; lately: string[]; tomorrow: Session | null; view: Ready }) {
  const { start, today } = view
  const movesOf = (s: Session) => s.blocks.flatMap((b) => (b.type === 'strength' ? b.items.map((i) => i.exerciseId) : []))
  return (
    <>
      <p className="soft">เลือกครั้งที่ยังไม่ได้ทำมาฝึกวันนี้ได้ ครั้งที่พลาดไปไม่จำเป็นต้องทำให้ครบ</p>
      <ul className="links">
        {list.map((s) => {
          const soon = tooSoon(s, lately)
          const on = sessionDate(s, start)
          const next = tomorrow && tomorrow.id !== s.id && !soon.length ? tooSoon(tomorrow, movesOf(s)) : []
          return (
            <li key={s.id}>
              <span>
                <span className="move-name">{s.title}</span>
                <span className="soft">
                  {on < today ? 'พลาดเมื่อ' : 'ในแผนคือ'}วัน{DAY_NAMES[s.weekday]} ราว {s.minutes} นาที
                </span>
                {soon.length > 0 && <span className="soft">เพิ่งฝึก{soon.map((m) => MUSCLE_TEXT[m]).join(' ')}ไป รอพรุ่งนี้ดีกว่า</span>}
                {next.length > 0 && <span className="soft">ใช้{next.map((m) => MUSCLE_TEXT[m]).join(' ')}เหมือนครั้งของพรุ่งนี้ ถ้าทำวันนี้ พรุ่งนี้ควรพัก</span>}
              </span>
              <Button tone="plain" onClick={() => go('session', s.id)} disabled={soon.length > 0} aria-label={`ฝึก ${s.title} ของวัน${DAY_NAMES[s.weekday]}`}>
                ฝึก
              </Button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

const PHASE_TEXT: Record<1 | 2 | 3 | 4, string> = {
  1: 'เน้นท่าให้ถูกและให้ข้อต่อได้ปรับตัว ยังไม่ต้องรีบเพิ่มน้ำหนัก',
  2: 'เพิ่มจำนวนเซ็ตหรือเวลาทีละน้อย เมื่อทำของเดิมได้ครบ',
  3: 'ท่าหลักมีเซ็ตมากขึ้น เพิ่มความหนักเมื่อทำได้จำนวนครั้งสูงสุดที่กำหนดในการฝึกสองครั้งติดกัน',
  4: 'สลับท่าเสริมไม่ให้ซ้ำเดิม และรักษาความหนักที่ทำได้ไว้',
}

function GoalStrip({ view, state }: { view: Ready; state: AppState }) {
  const { goal } = view.program
  const { done, total } = tally(view)
  const o = goal.outcome
  if (!o || (!view.permit.weightTalkOk && (o.metric === 'weight' || o.metric === 'waist'))) {
    return (
      <section className="panel strip">
        <h2>{GOAL_INFO[goal.type].name}</h2>
        <Meter value={done} max={total} label={`ฝึกแล้ว ${done} จาก ${total} ครั้ง`} />
        <p>
          ฝึกแล้ว {done} จาก {total} ครั้ง
        </p>
      </section>
    )
  }
  const info = METRIC_INFO[o.metric]
  const last = state.measures.filter((m) => m.metric === o.metric && m.on >= goal.startOn).toSorted((a, b) => b.on.localeCompare(a.on))[0]
  const now = last?.value ?? o.from
  const share = (now - o.from) / (o.to - o.from)
  const stale = last ? daysBetween(last.on, view.today) >= 14 : true
  return (
    <section className="panel strip">
      <h2>{GOAL_INFO[goal.type].name}</h2>
      <Meter value={Math.max(0, share)} max={1} label={`${info.name} ตอนนี้ ${now} เป้าหมาย ${o.to} ${info.unit}`} />
      <p>
        {info.name}ตอนนี้ {now} {info.unit} เป้าหมาย {o.to} {info.unit}
      </p>
      {stale && (
        <Button tone="plain" onClick={() => go('progress')}>
          บันทึก{info.name}
        </Button>
      )}
    </section>
  )
}

/** ค้างนานกว่านี้ต้องเริ่มใหม่และตอบความพร้อมอีกครั้ง */
const RESUME_HOURS = 4

function Resume({ state, view }: { state: AppState; view: Ready }) {
  const a = state.active
  const session = activeSession(view, a)
  const [now] = useState(() => Date.now())
  if (!a) return null
  // ข้ามเที่ยงคืนไม่เป็นไร แต่ทิ้งไว้หลายชั่วโมงแล้วความพร้อมที่ตอบไว้ใช้ไม่ได้
  const old = now - Date.parse(a.touchedAt ?? a.startedAt) > RESUME_HOURS * 3_600_000
  return (
    <main className="wrap narrow stack">
      <PageTitle>มีการฝึกที่ยังไม่จบ</PageTitle>
      <p>
        {session?.title ?? 'การฝึก'} เริ่มเมื่อ {thaiDate(logDay(a))}
      </p>
      {old && <p className="soft">ค้างไว้เกิน {RESUME_HOURS} ชั่วโมงแล้ว ร่างกายเย็นลงและความพร้อมอาจเปลี่ยนไป จึงต้องเริ่มการฝึกใหม่</p>}
      <div className="actions column">
        {session && !old && <Button onClick={() => go('session', session.id)}>ฝึกต่อ</Button>}
        {session && hasWork(a) && (
          <Button tone="plain" onClick={() => update((s) => finish(s, session, { now: new Date().toISOString(), today: view.today, stopped: 'time', late: true }))}>
            บันทึกเท่าที่ทำไปแล้ว
          </Button>
        )}
        <Button tone="quiet" onClick={() => update((s) => ({ ...s, active: null }))}>
          ทิ้งการฝึกนี้
        </Button>
      </div>
    </main>
  )
}
