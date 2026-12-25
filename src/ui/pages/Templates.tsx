import { useMemo, useState, type ReactNode } from 'react'
import { weekday } from '../../domain/dates'
import { getExercise } from '../../domain/exercises'
import { GOAL_INFO } from '../../domain/goals'
import { buildProgram, checkTemplate, layoutTemplate, type ChangeReason, type TemplateFit } from '../../domain/plan'
import type { Goal, GoalType, Profile } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { TEMPLATES, type PlanTemplate } from '../../domain/templates'
import { useAppState } from '../../state/store'
import { Boards, coverOf } from '../Cover'
import { Button, Icon, PageTitle } from '../kit'
import { PlanPreview } from '../PlanPreview'
import { go } from '../route'
import { GEAR_TEXT } from '../text'
import { getWish } from '../wish'

const LEVELS = { 1: 'เริ่มต้น', 2: 'เคยฝึกมาบ้าง', 3: 'ฝึกสม่ำเสมอ' } as const
const PLACE = { home: 'ที่บ้าน', gym: 'ในยิม' } as const

function TemplateCard({ t, status }: { t: PlanTemplate; status: ReactNode }) {
  return (
    <>
      <Boards tone={t.goal} ids={coverOf(t)} />
      <span className="card-body">
        <span className="card-name">{t.name}</span>
        <span className="soft">
          สัปดาห์ละ {t.days.length} วัน ครั้งละ {t.minutes} นาที {PLACE[t.place]}
        </span>
        <span>{t.about}</span>
        {status}
      </span>
    </>
  )
}

function Status({ fit }: { fit: TemplateFit }) {
  if (!fit.ok) return <span className="status off">ยังไม่เหมาะกับคุณตอนนี้</span>
  return (
    <span className="status">
      <Icon name="check" />
      {fit.changes.length === 0 ? 'ใช้ได้ทุกท่า' : `ใช้ได้ แอปปรับให้ ${fit.changes.length} ท่า`}
    </span>
  )
}

function CardGrid({ list }: { list: { t: PlanTemplate; fit: TemplateFit }[] }) {
  return (
    <ul className="cards">
      {list.map(({ t, fit }) => (
        <li key={t.id}>
          <a className={`card ${fit.ok ? '' : 'is-off'}`} href={`#templates/${t.id}`}>
            <TemplateCard t={t} status={<Status fit={fit} />} />
          </a>
        </li>
      ))}
    </ul>
  )
}

/** แผนที่ใช้ได้เลยมาก่อน ตามด้วยแผนที่ต้องปรับน้อย และแผนที่ตรงกับจำนวนวันที่ว่าง */
function useFits(profile: Profile, permit: Permit) {
  const { excluded } = useAppState()
  return useMemo(() => {
    const score = (t: PlanTemplate, f: TemplateFit) => (f.ok ? 0 : 100) + f.changes.length * 2 + Math.abs(t.days.length - profile.setup.days.length) * 3
    return TEMPLATES.map((t) => ({ t, fit: checkTemplate(t, profile, permit, excluded) })).toSorted((a, b) => score(a.t, a.fit) - score(b.t, b.fit))
  }, [profile, permit, excluded])
}

/** สลับระหว่างแผนที่ใช้อยู่กับคลังแผน */
export function PlanTabs({ at }: { at: 'plan' | 'templates' }) {
  return (
    <nav className="segments" aria-label="แผน">
      <a href="#plan" aria-current={at === 'plan' ? 'page' : undefined}>
        แผนของฉัน
      </a>
      <a href="#templates" aria-current={at === 'templates' ? 'page' : undefined}>
        แผนสำเร็จรูป
      </a>
    </nav>
  )
}

const PLACES = [
  { value: null, label: 'ทุกที่' },
  { value: 'home', label: 'ที่บ้าน' },
  { value: 'gym', label: 'ในยิม' },
] as const

export function Templates({ profile, permit }: { profile: Profile; permit: Permit }) {
  const { goal } = useAppState()
  const [type, setType] = useState<GoalType | null>(getWish)
  const [place, setPlace] = useState<'home' | 'gym' | null>(null)
  const all = useFits(profile, permit)
  const list = all.filter(({ t }) => (!type || t.goal === type) && (!place || t.place === place))
  const types = [...new Set(TEMPLATES.map((t) => t.goal))]
  return (
    <main className="wrap wide-wrap stack">
      {goal && <PlanTabs at="templates" />}
      <header className="page-head">
        <PageTitle focusKey="templates">เลือกแผนที่ชอบ หรือให้แอปจัดให้</PageTitle>
        <p className="lead">ทุกแผนผ่านการปรับตามผลประเมินของคุณก่อนเริ่ม ท่าที่ไม่เหมาะหรือไม่มีอุปกรณ์จะถูกเปลี่ยนให้</p>
      </header>

      <a className="card auto-card" href="#goal">
        <Boards tone="auto" ids={['reverse-lunge', 'band-row']} />
        <span className="card-body">
          <span className="card-name">ให้แอปจัดแผนให้</span>
          <span>บอกเป้าหมาย แล้วแอปจะจัดวันฝึก เลือกท่า และเพิ่มความหนักตามวันว่างกับอุปกรณ์ที่คุณมี</span>
          <span className="btn btn-main" aria-hidden="true">
            ตั้งเป้าหมาย
          </span>
        </span>
      </a>

      <section>
        <h2>แผนสำเร็จรูป</h2>
        <div className="filters">
          <div className="chips" role="group" aria-label="กรองตามเป้าหมาย">
            <button type="button" className="chip" aria-pressed={type === null} onClick={() => setType(null)}>
              ทุกเป้าหมาย
            </button>
            {types.map((g) => (
              <button key={g} type="button" className="chip" aria-pressed={type === g} onClick={() => setType(g)}>
                {GOAL_INFO[g].name}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="กรองตามสถานที่">
            {PLACES.map((p) => (
              <button key={p.label} type="button" className="chip" aria-pressed={place === p.value} onClick={() => setPlace(p.value)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <p className="soft" role="status">
          {list.length > 0 ? `มี ${list.length} แผน` : 'ยังไม่มีแผนที่ตรงทั้งสองข้อ ลองเลือกทุกที่ หรือให้แอปจัดแผนให้'}
        </p>
        <CardGrid list={list} />
      </section>
    </main>
  )
}

const REASON_TEXT: Record<ChangeReason, string> = {
  gear: 'ยังไม่มีอุปกรณ์ของท่านี้',
  health: 'ไม่เหมาะกับสุขภาพหรือส่วนที่เจ็บ',
  level: 'ยากเกินไปสำหรับช่วงเริ่มต้น',
  excluded: 'เคยเจ็บตอนทำท่านี้',
  other: 'ให้เข้ากับท่าอื่นในวันเดียวกัน',
}

export function TemplatePage({ template: t, profile, permit, today }: { template: PlanTemplate; profile: Profile; permit: Permit; today: string }) {
  const { excluded, goal } = useAppState()
  const all = useFits(profile, permit)
  const fit = all.find((x) => x.t.id === t.id)?.fit ?? { ok: false, changes: [] }
  const near = all.filter((x) => x.t.id !== t.id && x.fit.ok).toSorted((a, b) => Number(b.t.goal === t.goal) - Number(a.t.goal === t.goal)).slice(0, 3)
  const week = useMemo(() => {
    // แผนที่ยังไม่เหมาะ ไม่แสดงเซ็ตกับจำนวนครั้ง เพื่อไม่ให้หยิบไปทำเอง
    if (!fit.ok) return null
    const plan: Goal = { type: t.goal, weeks: t.weeks, startOn: today, template: t.id }
    return buildProgram({ profile: templateProfile(t, profile), permit, goal: plan, excluded }).weeks[0]
  }, [t, profile, permit, excluded, fit.ok, today])
  const start = () => go('goal', t.id)
  return (
    <main className="wrap wide-wrap stack">
      <a className="back" href="#templates">
        แผนทั้งหมด
      </a>
      <header className="template-head">
        <div className="page-head">
          <PageTitle focusKey={t.id}>{t.name}</PageTitle>
          <p className="lead">{t.about}</p>
          {fit.ok ? (
            <div className="actions">
              <Button onClick={start}>ใช้แผนนี้</Button>
            </div>
          ) : (
            <div className="note">
              <p>{fit.why}</p>
              <Button tone="plain" onClick={() => go('goal')}>
                ให้แอปจัดแผนให้แทน
              </Button>
            </div>
          )}
          {fit.ok && goal && <p className="soft">แผนที่ใช้อยู่จะถูกแทนที่เมื่อกดเริ่มในขั้นถัดไป บันทึกการฝึกเดิมยังอยู่ครบ</p>}
        </div>
        <Boards tone={t.goal} ids={coverOf(t)} />
      </header>
      <section className="panel">
        <h2 className="sr">รายละเอียดแผน</h2>
        <dl className="specs">
          <div>
            <dt>เหมาะกับ</dt>
            <dd>{t.fits}</dd>
          </div>
          <div>
            <dt>เป้าหมาย</dt>
            <dd>{GOAL_INFO[t.goal].name}</dd>
          </div>
          <div>
            <dt>เวลา</dt>
            <dd>
              สัปดาห์ละ {t.days.length} วัน ครั้งละ {t.minutes} นาที {t.weeks} สัปดาห์
            </dd>
          </div>
          <div>
            <dt>แต่ละวันฝึก</dt>
            <dd>{t.days.map((d) => d.name).join(', ')}</dd>
          </div>
          <div>
            <dt>พื้นฐาน</dt>
            <dd>{LEVELS[t.level]}</dd>
          </div>
          <div>
            <dt>อุปกรณ์</dt>
            <dd>{t.needs.length > 0 ? t.needs.map((g) => GEAR_TEXT[g]).join(', ') : 'ไม่ต้องใช้ มีแค่เก้าอี้กับผนัง'}</dd>
          </div>
        </dl>
      </section>

      {week && <PlanPreview week={week} startDay={weekday(today)} title="สัปดาห์แรกของคุณ" />}

      {fit.ok && fit.changes.length > 0 && (
        <section className="panel">
          <h2>แอปปรับอะไรให้คุณบ้าง</h2>
          <ul className="swaps">
            {fit.changes.map((c) => (
              <li key={c.from}>
                <strong>{c.to ? `${getExercise(c.from).name} เปลี่ยนเป็น${getExercise(c.to).name}` : `ตัด${getExercise(c.from).name}ออก`}</strong>
                <span className="soft">{REASON_TEXT[c.reason]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {near.length > 0 && (
        <section>
          <h2>{fit.ok ? 'แผนที่ใกล้เคียง' : 'แผนที่ใช้ได้ตอนนี้'}</h2>
          <CardGrid list={near} />
        </section>
      )}
    </main>
  )
}

/** ใช้วันว่างของผู้ใช้ถ้าลงแผนนี้ได้ ไม่อย่างนั้นใช้วันที่แผนแนะนำ */
export const templateDays = (t: PlanTemplate, profile: Profile): number[] => (layoutTemplate(t, profile.setup.days) ? profile.setup.days : [...t.suggested])

export const templateProfile = (t: PlanTemplate, profile: Profile): Profile => ({
  ...profile,
  setup: { ...profile.setup, days: templateDays(t, profile), minutes: t.minutes, ...(t.modality ? { modality: t.modality } : {}) },
})
