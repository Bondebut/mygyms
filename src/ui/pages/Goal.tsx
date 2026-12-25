import { useState } from 'react'
import { addDays, thaiDate } from '../../domain/dates'
import { GOAL_INFO, METRIC_INFO, checkGoal, goalOptions, metricOptions, suggestTarget } from '../../domain/goals'
import type { Goal, GoalType, Metric, Profile } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { addMeasure, newId } from '../../state/actions'
import { settle } from '../../state/derive'
import { update, useAppState } from '../../state/store'
import { Button, NumberField, PageTitle, RadioGroup, SourceLink, focusFirstError, parseNumber } from '../kit'
import { go } from '../route'

const VERDICT = { ok: 'น่าจะทำได้', stretch: 'ท้าทาย', no: 'ยังตั้งไม่ได้' } as const

export function GoalPage({ profile, permit, today }: { profile: Profile; permit: Permit; today: string }) {
  const { goal, measures } = useAppState()
  const options = goalOptions(profile.body, permit)
  const allowed = (t: GoalType) => options.some((o) => o.type === t && o.ok)
  const [type, setType] = useState<GoalType | null>(goal && allowed(goal.type) ? goal.type : null)
  const [weeks, setWeeks] = useState<Goal['weeks']>(goal?.weeks ?? 12)
  const limits = profile.fitness.limitations
  const known = (m: Metric): string => {
    const last = measures.filter((x) => x.metric === m).toSorted((x, y) => y.on.localeCompare(x.on))[0]
    if (last) return String(last.value)
    if (m === 'weight') return String(profile.body.weightKg)
    if (m === 'waist' && profile.body.waistCm !== undefined) return String(profile.body.waistCm)
    return ''
  }
  // เปิดมาแก้เป้าเดิม ต้องเห็นตัวเลขเดิม ไม่ใช่เริ่มจากว่าง
  const [before] = useState(() => (type && goal?.outcome && metricOptions(type, profile.body, permit, limits).includes(goal.outcome.metric) ? goal.outcome : null))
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

  const save = () => {
    setTried(true)
    if (!type || (metric !== 'none' && (a === null || b === null || !check || check.verdict === 'no'))) {
      focusFirstError()
      return
    }
    const outcome = metric !== 'none' && a !== null && b !== null ? { outcome: { metric, from: a, to: b } } : {}
    update((s) => {
      const next = { ...settle(s, today), goal: { type, weeks, startOn: today, ...outcome }, shiftDays: 0 }
      return metric !== 'none' && a !== null ? addMeasure(next, { id: newId(), on: today, metric, value: a }) : next
    })
    go('today')
  }

  return (
    <main className="wrap narrow stack">
      <PageTitle focusKey="goal">อยากได้ผลลัพธ์แบบไหน</PageTitle>
      {goal && <p className="note">ตั้งเป้าหมายใหม่แล้ว แผนจะเริ่มนับสัปดาห์ที่ 1 ใหม่ บันทึกการฝึกเดิมยังอยู่ครบ</p>}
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
      <div className="actions">
        {goal && (
          <Button tone="plain" onClick={() => go('today')}>
            ใช้เป้าหมายเดิม
          </Button>
        )}
        <Button onClick={save}>เริ่มแผนวันนี้</Button>
      </div>
    </main>
  )
}
