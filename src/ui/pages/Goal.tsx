import { useMemo, useState } from 'react'
import { DAY_NAMES, addDays, thaiDate, weekday } from '../../domain/dates'
import { GOAL_INFO, METRIC_INFO, checkGoal, goalOptions, metricOptions, suggestTarget } from '../../domain/goals'
import { buildProgram, checkTemplate, layoutTemplate } from '../../domain/plan'
import type { Goal, GoalType, Metric, Profile, Setup } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import type { PlanTemplate } from '../../domain/templates'
import { addMeasure, newId } from '../../state/actions'
import { startPlan } from '../../state/derive'
import { update, useAppState } from '../../state/store'
import { Button, CheckGroup, NumberField, PageTitle, RadioGroup, SourceLink, focusFirstError, parseNumber } from '../kit'
import { PlanPreview } from '../PlanPreview'
import { go } from '../route'
import { getWish } from '../wish'
import { templateDays } from './Templates'

const VERDICT = { ok: 'น่าจะทำได้', stretch: 'ท้าทาย', no: 'ยังตั้งไม่ได้' } as const

const SPACING = 'วันฝึกติดกันจนกล้ามเนื้อมัดเดิมไม่ได้พัก ลองเว้นวันให้ห่างขึ้น'

/** ตั้งเป้าหมายให้แอปจัดแผน หรือเลือกวันกับเวลาให้แผนสำเร็จรูปที่ส่งมา */
export function GoalPage({ profile, permit, today, template }: { profile: Profile; permit: Permit; today: string; template?: PlanTemplate | undefined }) {
  const { goal, measures, excluded } = useAppState()
  const options = goalOptions(profile.body, permit)
  const wished = getWish()
  const allowed = (t: GoalType) => options.some((o) => o.type === t && o.ok)
  const [type, setType] = useState<GoalType | null>(template ? template.goal : goal && allowed(goal.type) ? goal.type : wished && allowed(wished) ? wished : null)
  const [weeks, setWeeks] = useState<Goal['weeks']>(template?.weeks ?? goal?.weeks ?? 12)
  const [days, setDays] = useState(template ? templateDays(template, profile) : profile.setup.days)
  const [minutes, setMinutes] = useState<Setup['minutes']>(template?.minutes ?? profile.setup.minutes)
  const limits = profile.fitness.limitations
  const known = (m: Metric): string => {
    const last = measures.filter((x) => x.metric === m).toSorted((x, y) => y.on.localeCompare(x.on))[0]
    if (last) return String(last.value)
    if (m === 'weight') return String(profile.body.weightKg)
    if (m === 'waist' && profile.body.waistCm !== undefined) return String(profile.body.waistCm)
    return ''
  }
  // เปิดมาแก้เป้าเดิม ต้องเห็นตัวเลขเดิม ไม่ใช่เริ่มจากว่าง
  const [before] = useState(() => (type && goal?.type === type && goal.outcome && metricOptions(type, profile.body, permit, limits).includes(goal.outcome.metric) ? goal.outcome : null))
  const [metric, setMetric] = useState<Metric | 'none'>(before?.metric ?? 'none')
  const [from, setFrom] = useState(before ? known(before.metric) : '')
  const [to, setTo] = useState(before ? String(before.to) : '')
  const [tried, setTried] = useState(false)

  const metrics = type ? metricOptions(type, profile.body, permit, limits) : []
  const info = metric === 'none' ? null : METRIC_INFO[metric]
  const a = parseNumber(from)
  const b = parseNumber(to)
  const check = type && metric !== 'none' && a !== null && b !== null ? checkGoal(type, { metric, from: a, to: b }, weeks, profile.body, permit, limits) : null

  const propose = (m: Metric, start: string, w: number) => {
    const n = parseNumber(start)
    setTo(type && n !== null ? String(suggestTarget(type, m, n, w, profile.body)) : '')
  }
  const pickMetric = (m: Metric | 'none') => {
    setMetric(m)
    setTried(false)
    if (m === 'none') return
    const start = known(m)
    setFrom(start)
    propose(m, start, weeks)
  }

  const blocked = template ? checkTemplate(template, profile, permit, excluded) : null
  const daysError = !template ? undefined : days.length !== template.days.length ? `แผนนี้ใช้ ${template.days.length} วัน ตอนนี้เลือกไว้ ${days.length} วัน` : layoutTemplate(template, days) ? undefined : SPACING
  const setup = useMemo<Partial<Setup>>(
    () => (template ? { days: days.toSorted((x, y) => x - y), minutes, ...(template.modality ? { modality: template.modality } : {}) } : {}),
    [template, days, minutes],
  )
  // ตัวอย่างสัปดาห์แรก คำนวณด้วยกฎเดียวกับแผนจริง
  const first = useMemo(() => {
    if (!type || daysError || blocked?.ok === false) return null
    const plan: Goal = { type, weeks, startOn: today, ...(template ? { template: template.id } : {}) }
    return buildProgram({ profile: { ...profile, setup: { ...profile.setup, ...setup } }, permit, goal: plan, excluded }).weeks[0] ?? null
  }, [type, weeks, today, template, profile, setup, permit, excluded, daysError, blocked?.ok])

  const save = () => {
    setTried(true)
    if (!type || daysError || (metric !== 'none' && (a === null || b === null || !check || check.verdict === 'no'))) {
      focusFirstError()
      return
    }
    const outcome = metric !== 'none' && a !== null && b !== null ? { outcome: { metric, from: a, to: b } } : {}
    update((s) => {
      const next = startPlan(s, today, { type, weeks, startOn: today, ...(template ? { template: template.id } : {}), ...outcome }, setup)
      return metric !== 'none' && a !== null ? addMeasure(next, { id: newId(), on: today, metric, value: a }) : next
    })
    go('today')
  }

  if (template && blocked && !blocked.ok) {
    return (
      <main className="wrap narrow stack">
        <PageTitle focusKey="goal">แผน{template.name}ยังไม่เหมาะกับคุณตอนนี้</PageTitle>
        <p>{blocked.why}</p>
        <div className="actions">
          <Button onClick={() => go('templates')}>เลือกแผนอื่น</Button>
        </div>
      </main>
    )
  }

  return (
    <main className="wrap stack">
      <header className="page-head">
        <PageTitle focusKey="goal">{template ? `เริ่มแผน${template.name}` : 'อยากได้ผลลัพธ์แบบไหน'}</PageTitle>
        <p className="lead">{template ? `เป้าหมายของแผนนี้คือ${GOAL_INFO[template.goal].name} เลือกวันกับเวลาที่สะดวกได้เลย` : 'เลือกเป้าหมาย แล้วแอปจะจัดแผนตามวันว่างและอุปกรณ์ที่คุณตอบไว้'}</p>
      </header>
      {goal && <p className="note">เมื่อกดเริ่ม แผนนี้จะแทนที่แผนที่ใช้อยู่และนับสัปดาห์ที่ 1 ใหม่ บันทึกการฝึกเดิมยังอยู่ครบ</p>}
      {template ? (
        <>
          <CheckGroup
            legend="วันที่ฝึก"
            hint={`เลือก ${template.days.length} วัน`}
            columns
            options={[1, 2, 3, 4, 5, 6, 0].map((v) => ({ value: String(v), label: DAY_NAMES[v] ?? '' }))}
            value={days.map(String)}
            onChange={(v) => setDays((v ?? []).map(Number))}
            error={daysError}
          />
          <RadioGroup
            legend="เวลาต่อครั้ง รวมอบอุ่นร่างกายและยืดเหยียด"
            columns
            options={(['20', '30', '45', '60', '75'] as const).map((v) => ({ value: v, label: `${v} นาที`, ...(Number(v) === template.minutes ? { hint: 'ตามแผน' } : {}) }))}
            value={`${minutes}`}
            onChange={(v) => setMinutes(Number(v) as Setup['minutes'])}
          />
        </>
      ) : (
      <RadioGroup
        legend="เป้าหมายหลัก"
        options={options.map((o) => ({ value: o.type, label: GOAL_INFO[o.type].name, hint: o.ok ? GOAL_INFO[o.type].about : (o.why ?? ''), disabled: !o.ok }))}
        value={type}
        onChange={(t) => {
          setType(t)
          setMetric('none')
        }}
        error={tried && !type ? 'เลือกเป้าหมายก่อน' : undefined}
      />
      )}

      {type && (
        <>
          <RadioGroup
            legend="ระยะเวลา"
            columns
            options={(['8', '12', '16', '24'] as const).map((w) => ({ value: w, label: `${w} สัปดาห์`, hint: `ถึง ${thaiDate(addDays(today, Number(w) * 7 - 1), true)}` }))}
            value={`${weeks}`}
            onChange={(w) => {
              const n = Number(w) as Goal['weeks']
              setWeeks(n)
              if (metric !== 'none') propose(metric, from, n)
            }}
          />
          <RadioGroup
            legend="วัดผลจากอะไร"
            options={[
              { value: 'none' as const, label: 'ฝึกให้ครบตามแผน', hint: 'นับจำนวนครั้งที่ฝึก คุมได้ด้วยตัวเองมากที่สุด' },
              ...metrics.map((m) => ({ value: m, label: METRIC_INFO[m].name, hint: METRIC_INFO[m].how })),
            ]}
            value={metric}
            onChange={pickMetric}
          />
          {info && metric !== 'none' && (
            <div className="stack target">
              <div className="row">
                <NumberField
                  label="ตอนนี้"
                  unit={info.unit}
                  decimal
                  value={from}
                  onChange={(v) => {
                    setFrom(v)
                    propose(metric, v, weeks)
                  }}
                  error={tried && a === null ? 'ใส่ค่าที่วัดได้ตอนนี้' : undefined}
                />
                <NumberField label="เป้าหมาย" unit={info.unit} decimal value={to} onChange={setTo} error={!tried ? undefined : b === null ? 'ใส่ค่าที่อยากได้' : check?.verdict === 'no' ? 'ปรับเป้าหมายตามคำแนะนำด้านล่างก่อน' : undefined} />
              </div>
              {info.test && a === null && <p className="note">ลองทดสอบแบบสบายๆ ก่อน ไม่ต้องฝืนจนสุด ถ้าเจ็บหรือเวียนหัวให้หยุด</p>}
              <div aria-live="polite">
                {check && (
                  <div className={`check check-${check.verdict}`}>
                    <p>
                      <strong>{VERDICT[check.verdict]}</strong> {check.text}
                    </p>
                    {check.note && <p>{check.note}</p>}
                    {check.source && <SourceLink id={check.source} />}
                    {check.suggest && (
                      <Button
                        tone="plain"
                        onClick={() => {
                          if (check.suggest?.weeks) setWeeks(check.suggest.weeks)
                          if (check.suggest?.to !== undefined) setTo(String(check.suggest.to))
                        }}
                      >
                        {check.suggest.weeks ? `ขยายเป็น ${check.suggest.weeks} สัปดาห์` : `ใช้ ${check.suggest.to} ${info.unit}`}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {first && <PlanPreview key={`${type}-${setup.days?.join('') ?? ''}`} week={first} startDay={weekday(today)} title="สัปดาห์แรกจะหน้าตาแบบนี้" />}
      <div className="actions">
        {goal ? (
          <Button tone="plain" onClick={() => go('today')}>
            ใช้แผนเดิม
          </Button>
        ) : (
          <Button tone="plain" onClick={() => go('templates')}>
            ดูแผนสำเร็จรูป
          </Button>
        )}
        <Button onClick={save}>เริ่มแผนวันนี้</Button>
      </div>
    </main>
  )
}
