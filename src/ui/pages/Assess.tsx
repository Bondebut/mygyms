import { useEffect, useState } from 'react'
import { DAY_NAMES } from '../../domain/dates'
import {
  CONDITIONS, FALLS, LIMITS, MAX_AGE, MEDS, MIN_AGE, MODALITIES, SYMPTOMS, URGENT_SIGNS, profileSchema,
  type Fitness, type Health, type Modality, type Profile, type Setup,
} from '../../domain/schema'
import { EQUIPMENT, LIMITATIONS, type Equipment, type Limitation } from '../../domain/types'
import { noBreak } from '../../domain/thai'
import { hold, syncMeasures } from '../../state/actions'
import { settle } from '../../state/derive'
import { update, useAppState } from '../../state/store'
import { DeleteAll, ImportBackup } from '../Data'
import { Alert, Button, Call1669, CheckGroup, NumberField, PageTitle, RadioGroup, focusFirstError, parseNumber } from '../kit'
import { clearDraft, readDraft, saveDraft } from '../draft'
import { go } from '../route'
import { CONDITION_TEXT, FALL_TEXT, GEAR_TEXT, LIMIT_TEXT, MED_TEXT, MODALITY_TEXT, SYMPTOM_TEXT, URGENT_TEXT } from '../text'

type Place = 'home' | 'homeGear' | 'gym'

interface Draft {
  birthYear: string
  sex: Profile['body']['sex'] | null
  heightCm: string
  weightKg: string
  waistCm: string
  restingHr: string
  sys: string
  dia: string
  urgent: Health['urgent'] | null
  symptoms: Health['symptoms'] | null
  conditions: Health['conditions'] | null
  meds: Health['meds'] | null
  maternity: Health['maternity'] | null
  activeDays: string
  activeMinutes: string
  threeMonths: 'yes' | 'no' | null
  strength: Fitness['strength'] | null
  falls: Health['falls'] | null
  floorOk: 'yes' | 'no' | null
  parts: Limitation[] | null
  now: Partial<Record<Limitation, 'now' | 'past'>>
  place: Place | null
  equipment: Equipment[]
  modality: Modality | null
  days: number[]
  minutes: `${Setup['minutes']}` | null
}

const BLANK: Draft = {
  birthYear: '', sex: null, heightCm: '', weightKg: '', waistCm: '', restingHr: '', sys: '', dia: '',
  urgent: null, symptoms: null, conditions: null, meds: null, maternity: null,
  activeDays: '', activeMinutes: '', threeMonths: null, strength: null, falls: null, floorOk: null,
  parts: null, now: {}, place: null, equipment: [], modality: null, days: [], minutes: null,
}

function fromProfile(p: Profile): Draft {
  const s = (n: number | undefined) => (n === undefined ? '' : String(n))
  const eq = p.setup.equipment
  return {
    birthYear: String(p.body.birthYear + 543), sex: p.body.sex, heightCm: s(p.body.heightCm), weightKg: s(p.body.weightKg),
    waistCm: s(p.body.waistCm), restingHr: s(p.body.restingHr), sys: s(p.body.bp?.sys), dia: s(p.body.bp?.dia),
    urgent: p.health.urgent, symptoms: p.health.symptoms, conditions: p.health.conditions, meds: p.health.meds, maternity: p.health.maternity,
    activeDays: s(p.fitness.activeDays), activeMinutes: s(p.fitness.activeMinutes), threeMonths: p.fitness.threeMonths ? 'yes' : 'no',
    strength: p.fitness.strength, falls: p.health.falls, floorOk: p.health.floorOk ? 'yes' : 'no',
    parts: p.fitness.limitations.map((l) => l.part), now: Object.fromEntries(p.fitness.limitations.map((l) => [l.part, l.now ? 'now' : 'past'])),
    place: eq.includes('machine') ? 'gym' : eq.length ? 'homeGear' : 'home', equipment: eq, modality: p.setup.modality,
    days: p.setup.days, minutes: `${p.setup.minutes}`,
  }
}

export const STEPS = ['ตัวคุณ', 'อาการ', 'โรคและยา', 'การออกแรงตอนนี้', 'ส่วนที่ต้องระวัง', 'สถานที่และอุปกรณ์', 'วันและเวลา'] as const

type Errors = Partial<Record<keyof Draft | 'limitNow', string | undefined>>

const NEED = 'เลือกคำตอบก่อนไปต่อ'

function rangeError(text: string, [lo, hi]: readonly [number, number], unit: string, required: boolean): string | undefined {
  if (!text.trim()) return required ? `ใส่ตัวเลขระหว่าง ${lo} ถึง ${hi} ${unit}` : undefined
  const n = parseNumber(text)
  return n === null || n < lo || n > hi ? `ใส่ตัวเลขระหว่าง ${lo} ถึง ${hi} ${unit}` : undefined
}

function validate(step: number, d: Draft, thisYear: number): Errors {
  const e: Errors = {}
  const put = (k: keyof Errors, v: string | undefined) => {
    if (v) e[k] = v
  }
  switch (step) {
    case 0: {
      const y = parseNumber(d.birthYear)
      const age = y === null ? null : thisYear + 543 - y
      if (age === null || !Number.isInteger(age)) e.birthYear = 'ใส่ปีเกิดเป็น พ.ศ. 4 หลัก เช่น 2533'
      else if (age < 0 || age > MAX_AGE) e.birthYear = y !== null && y > 1900 && y < 2100 ? `ดูเหมือนเป็น ค.ศ. ลองใส่ ${y + 543}` : 'ตรวจปีเกิดอีกครั้ง'
      else if (age < MIN_AGE) e.birthYear = `แอปนี้รองรับผู้ที่อายุครบ ${MIN_AGE} ปีขึ้นไป`
      if (!d.sex) e.sex = NEED
      put('heightCm', rangeError(d.heightCm, LIMITS.heightCm, 'ซม.', true))
      put('weightKg', rangeError(d.weightKg, LIMITS.weightKg, 'กก.', true))
      put('waistCm', rangeError(d.waistCm, LIMITS.waistCm, 'ซม.', false))
      break
    }
    case 1:
      if (!d.urgent) e.urgent = NEED
      if (!d.symptoms) e.symptoms = NEED
      break
    case 2: {
      if (!d.conditions) e.conditions = NEED
      if (!d.meds) e.meds = NEED
      if (d.sex !== 'male' && !d.maternity) e.maternity = NEED
      put('restingHr', rangeError(d.restingHr, LIMITS.restingHr, 'ครั้งต่อนาที', false))
      const both = d.sys.trim() !== '' || d.dia.trim() !== ''
      put('sys', rangeError(d.sys, LIMITS.systolic, '', both))
      put('dia', rangeError(d.dia, LIMITS.diastolic, '', both))
      if (both && !e.sys && !e.dia && (parseNumber(d.sys) ?? 0) <= (parseNumber(d.dia) ?? 0)) e.sys = 'ตัวบนต้องมากกว่าตัวล่าง ตรวจว่าสลับช่องหรือไม่'
      break
    }
    case 3: {
      put('activeDays', rangeError(d.activeDays, [0, 7], 'วัน', true))
      if (!e.activeDays && !Number.isInteger(parseNumber(d.activeDays))) e.activeDays = 'ใส่เป็นจำนวนเต็ม'
      if (parseNumber(d.activeDays) !== 0) {
        put('activeMinutes', rangeError(d.activeMinutes, [1, 300], 'นาที', true))
        if (!d.threeMonths) e.threeMonths = NEED
      }
      if (!d.strength) e.strength = NEED
      if (!d.falls) e.falls = NEED
      if (!d.floorOk) e.floorOk = NEED
      break
    }
    case 4:
      if (!d.parts) e.parts = NEED
      else if (d.parts.some((p) => !d.now[p])) e.limitNow = 'บอกว่าแต่ละส่วนยังเจ็บอยู่หรือหายแล้ว'
      break
    case 5:
      if (!d.place) e.place = NEED
      if (!d.modality) e.modality = NEED
      break
    default:
      if (d.days.length < 2) e.days = 'เลือกอย่างน้อย 2 วัน'
      if (d.days.length > 6) e.days = 'เลือกไม่เกิน 6 วัน ร่างกายต้องมีวันพัก'
      if (!d.minutes) e.minutes = NEED
  }
  return e
}

const num = (t: string) => parseNumber(t) ?? 0
const opt = <K extends string>(k: K, t: string) => (t.trim() ? ({ [k]: num(t) } as Record<K, number>) : {})

function toProfile(d: Draft, today: string): Profile | null {
  const days = num(d.activeDays)
  const parsed = profileSchema.safeParse({
    body: {
      birthYear: num(d.birthYear) - 543, sex: d.sex, heightCm: num(d.heightCm), weightKg: num(d.weightKg),
      ...opt('waistCm', d.waistCm), ...opt('restingHr', d.restingHr), ...(d.sys.trim() ? { bp: { sys: num(d.sys), dia: num(d.dia) } } : {}),
    },
    health: {
      urgent: d.urgent, symptoms: d.symptoms, conditions: d.conditions, meds: d.meds,
      maternity: d.sex === 'male' ? 'none' : d.maternity, falls: d.falls, floorOk: d.floorOk === 'yes', answeredOn: today,
    },
    fitness: {
      activeDays: days, activeMinutes: days === 0 ? 0 : Math.round(num(d.activeMinutes)), threeMonths: days > 0 && d.threeMonths === 'yes', strength: d.strength,
      limitations: (d.parts ?? []).map((part) => ({ part, now: d.now[part] === 'now' })),
    },
    setup: { equipment: d.equipment, modality: d.modality, days: d.days, minutes: Number(d.minutes) },
  })
  return parsed.success ? parsed.data : null
}

/** คำตอบที่ค้างไว้จากวันก่อนใช้ต่อไม่ได้ เพราะอาการอาจเปลี่ยนไปแล้ว */
function readAnswers(today: string): { step: number; draft: Draft } | null {
  const raw = readDraft()
  if (typeof raw !== 'object' || raw === null || !('draft' in raw) || !('step' in raw) || !('on' in raw) || raw.on !== today) return null
  const step = Math.min(STEPS.length - 1, Math.max(0, Math.floor(Number(raw.step)) || 0))
  return { step, draft: { ...BLANK, ...(raw.draft as Draft) } }
}

const GEAR_FOR: Record<Place, readonly Equipment[]> = {
  home: [],
  homeGear: EQUIPMENT.filter((e) => e !== 'machine'),
  gym: EQUIPMENT.filter((e) => e !== 'household'),
}
const GYM_DEFAULT: Equipment[] = ['machine', 'dumbbell', 'bench', 'treadmill', 'bike']

const MODALITY_GEAR: Partial<Record<Modality, Equipment>> = { elliptical: 'elliptical', rower: 'rower', swim: 'pool' }
const canUse = (m: Modality, equipment: readonly Equipment[]) => {
  const need = MODALITY_GEAR[m]
  return !need || equipment.includes(need)
}
/** เอาอุปกรณ์ออกแล้ว คาร์ดิโอที่ต้องใช้อุปกรณ์นั้นต้องเลือกใหม่ */
const keepModality = (d: Draft): Draft => (d.modality && !canUse(d.modality, d.equipment) ? { ...d, modality: null } : d)

/**
 * ตอบครั้งแรกหรือตอบใหม่ทั้งหมดเมื่อไม่ระบุ `only`
 * ถ้าระบุ จะแก้เฉพาะขั้นนั้น โดยอายุของคำตอบเรื่องสุขภาพไม่ถูกต่อให้
 */
export function Assess({ today, only }: { today: string; only: number | null }) {
  const { profile } = useAppState()
  const [saved] = useState(() => (only === null ? readAnswers(today) : null))
  const [d, setD] = useState<Draft>(() => {
    if (saved) return saved.draft
    if (!profile) return BLANK
    const old = fromProfile(profile)
    // อาการต้องตอบใหม่ทุกครั้ง ไม่เติมคำตอบเดิมไว้ให้
    return only === null || only === 1 ? { ...old, urgent: null, symptoms: null } : old
  })
  const [step, setStep] = useState(only ?? saved?.step ?? 0)
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  useEffect(() => {
    if (only === null) saveDraft({ on: today, step, draft: d })
  }, [d, step, only, today])
  useEffect(() => clearDraft, [])

  // ปุ่มย้อนกลับของเครื่องพาไปขั้นก่อนหน้า ไม่ใช่ออกจากแบบประเมิน
  useEffect(() => {
    if (only !== null) return
    const back = (e: PopStateEvent) => {
      const at: unknown = (e.state as { step?: unknown } | null)?.step ?? 0
      if (typeof at !== 'number') return
      setErrors({})
      setStep(Math.min(STEPS.length - 1, Math.max(0, at)))
    }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [only])
  const forward = (to: number) => {
    setStep(to)
    try {
      history.pushState({ step: to }, '')
    } catch {
      // บางกรอบไม่ให้แก้ประวัติหน้า ปุ่มย้อนกลับในหน้ายังใช้ได้
    }
  }
  const backward = () => {
    if ((history.state as { step?: unknown } | null)?.step === step) history.back()
    else {
      setErrors({})
      setStep(step - 1)
    }
  }

  const urgentNow = step === 1 && (d.urgent?.length ?? 0) > 0

  const next = () => {
    const e = validate(step, d, Number(today.slice(0, 4)))
    setErrors(e)
    if (Object.values(e).some(Boolean)) {
      focusFirstError()
      return
    }
    if (only === null && step < STEPS.length - 1) {
      forward(step + 1)
      return
    }
    // คำตอบบางข้อขึ้นกับข้ออื่น เช่น เปลี่ยนเพศแล้วต้องตอบเรื่องตั้งครรภ์ จึงตรวจทุกขั้นก่อนบันทึก
    const bad = STEPS.findIndex((_, i) => Object.values(validate(i, d, Number(today.slice(0, 4)))).some(Boolean))
    const p = bad === -1 ? toProfile(d, only === null ? today : (profile?.health.answeredOn ?? today)) : null
    if (!p) {
      setStep(Math.max(0, bad))
      return
    }
    const urgent = p.health.urgent.length > 0
    update((s) => {
      const b = settle(s, today)
      const next = b.profile ? syncMeasures({ ...b, profile: p }, b.profile, today) : { ...b, profile: p }
      return urgent ? hold(next, today) : next
    })
    go(only === null || urgent ? 'result' : 'me')
  }

  return (
    <main className="wrap narrow">
      {only === null && (
        <div className="steps">
          <progress max={STEPS.length} value={step + 1} aria-label="ความคืบหน้าของแบบประเมิน" />
          <p>
            ขั้นที่ {step + 1} จาก {STEPS.length}
          </p>
        </div>
      )}
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        {step === 0 && (
          <>
            <PageTitle focusKey="s0">เริ่มจากตัวคุณ</PageTitle>
            <NumberField label="ปีเกิด (พ.ศ.)" value={d.birthYear} onChange={(v) => set('birthYear', v)} error={errors.birthYear} />
            <RadioGroup
              legend="เพศกำเนิด"
              hint="ใช้เทียบเกณฑ์รอบเอว และถามเรื่องการตั้งครรภ์"
              options={[{ value: 'female', label: 'หญิง' }, { value: 'male', label: 'ชาย' }, { value: 'unspecified', label: 'ไม่ระบุ' }]}
              value={d.sex}
              onChange={(v) => {
                set('sex', v)
                if (d.sex === 'male' || v === 'male') set('maternity', null)
              }}
              error={errors.sex}
            />
            <div className="row">
              <NumberField label="ส่วนสูง" unit="ซม." decimal value={d.heightCm} onChange={(v) => set('heightCm', v)} error={errors.heightCm} />
              <NumberField label="น้ำหนัก" unit="กก." decimal value={d.weightKg} onChange={(v) => set('weightKg', v)} error={errors.weightKg} />
            </div>
            <NumberField label="รอบเอว" unit="ซม." decimal optional hint="วัดผ่านสะดือ ช่วยบอกไขมันหน้าท้องได้ดีกว่าน้ำหนักอย่างเดียว" value={d.waistCm} onChange={(v) => set('waistCm', v)} error={errors.waistCm} />
          </>
        )}

        {step === 1 && (
          <>
            <PageTitle focusKey="s1">ช่วงนี้มีอาการเหล่านี้ไหม</PageTitle>
            <CheckGroup
              legend="กำลังเป็นอยู่ หรือเพิ่งเป็นในไม่กี่วันนี้"
              options={URGENT_SIGNS.map((v) => ({ value: v, label: URGENT_TEXT[v] }))}
              none="ไม่มีข้อไหนเลย"
              value={d.urgent}
              onChange={(v) => set('urgent', v)}
              error={errors.urgent}
            />
            {urgentNow && (
              <Alert title="หยุดก่อน แล้วขอความช่วยเหลือทันที">
                <p>อาการนี้ต้องได้รับการตรวจเดี๋ยวนี้ อย่าขับรถไปเอง</p>
                <Call1669 />
              </Alert>
            )}
            <CheckGroup
              legend="ใน 3 เดือนที่ผ่านมา เคยมีอาการเหล่านี้ไหม แม้เพียงครั้งเดียว"
              options={SYMPTOMS.map((v) => ({ value: v, label: SYMPTOM_TEXT[v] }))}
              none="ไม่มีข้อไหนเลย"
              value={d.symptoms}
              onChange={(v) => set('symptoms', v)}
              error={errors.symptoms}
            />
          </>
        )}

        {step === 2 && (
          <>
            <PageTitle focusKey="s2">สุขภาพและยาที่ใช้</PageTitle>
            <CheckGroup
              legend="มีหรือเคยมีข้อไหนบ้าง"
              options={CONDITIONS.map((v) => ({ value: v, label: CONDITION_TEXT[v] }))}
              none="ไม่มีข้อไหนเลย"
              value={d.conditions}
              onChange={(v) => set('conditions', v)}
              error={errors.conditions}
            />
            <CheckGroup
              legend="กินหรือฉีดยาเหล่านี้อยู่ไหม"
              options={MEDS.map((v) => ({ value: v, label: MED_TEXT[v] }))}
              none="ไม่ได้ใช้"
              value={d.meds}
              onChange={(v) => set('meds', v)}
              error={errors.meds}
            />
            {d.sex !== 'male' && (
              <RadioGroup
                legend="การตั้งครรภ์"
                options={[{ value: 'none', label: 'ไม่ได้ตั้งครรภ์ และไม่ได้คลอดในปีที่ผ่านมา' }, { value: 'pregnant', label: 'กำลังตั้งครรภ์' }, { value: 'postpartum', label: 'คลอดมาไม่เกิน 1 ปี' }]}
                value={d.maternity}
                onChange={(v) => set('maternity', v)}
                error={errors.maternity}
              />
            )}
            <fieldset className="group">
              <legend>ความดันและชีพจรขณะพัก <span className="soft">(ไม่บังคับ)</span></legend>
              <p className="hint">นั่งพัก 5 นาทีก่อนวัด ถ้ามีเครื่องวัดควรใส่ แอปใช้ตรวจว่าปลอดภัยพอที่จะฝึกหรือไม่</p>
              <div className="row three">
                <NumberField label="ตัวบน" value={d.sys} onChange={(v) => set('sys', v)} error={errors.sys} />
                <NumberField label="ตัวล่าง" value={d.dia} onChange={(v) => set('dia', v)} error={errors.dia} />
                <NumberField label="ชีพจร" value={d.restingHr} onChange={(v) => set('restingHr', v)} error={errors.restingHr} />
              </div>
            </fieldset>
          </>
        )}

        {step === 3 && (
          <>
            <PageTitle focusKey="s3">ตอนนี้ออกแรงแค่ไหน</PageTitle>
            <NumberField
              label="ออกกำลังกายจนหายใจเร็วขึ้น สัปดาห์ละกี่วัน"
              hint="เช่น เดินเร็ว ปั่นจักรยาน เต้นแอโรบิก ถ้าไม่เคยเลยใส่ 0"
              unit="วัน"
              value={d.activeDays}
              onChange={(v) => set('activeDays', v)}
              error={errors.activeDays}
            />
            {parseNumber(d.activeDays) !== 0 && d.activeDays.trim() !== '' && (
              <>
                <NumberField label="วันละประมาณ" unit="นาที" value={d.activeMinutes} onChange={(v) => set('activeMinutes', v)} error={errors.activeMinutes} />
                <RadioGroup
                  legend="ทำแบบนี้มาครบ 3 เดือนแล้วหรือยัง"
                  options={[{ value: 'yes', label: 'ครบ 3 เดือนแล้ว' }, { value: 'no', label: 'ยังไม่ครบ หรือทำๆ หยุดๆ' }]}
                  value={d.threeMonths}
                  onChange={(v) => set('threeMonths', v)}
                  error={errors.threeMonths}
                />
              </>
            )}
            <RadioGroup
              legend="เคยฝึกกล้ามเนื้อไหม"
              hint={noBreak('เช่น ยกน้ำหนัก ใช้เครื่องในยิม หรือวิดพื้นและสควอทเป็นประจำ')}
              options={[
                { value: 'none', label: 'ไม่เคย หรือหยุดไปนานเกิน 6 เดือน' },
                { value: 'some', label: 'ฝึกมาบ้าง แต่ไม่ถึง 6 เดือน ไม่สม่ำเสมอ หรือยังไม่มั่นใจท่า' },
                { value: 'regular', label: noBreak('ฝึกสม่ำเสมอเกิน 6 เดือน และมั่นใจท่าพื้นฐาน เช่น สควอทและเดดลิฟต์') },
              ]}
              value={d.strength}
              onChange={(v) => set('strength', v)}
              error={errors.strength}
            />
            <CheckGroup legend="เรื่องการทรงตัว" options={FALLS.map((v) => ({ value: v, label: FALL_TEXT[v] }))} none="ไม่มีข้อไหนเลย" value={d.falls} onChange={(v) => set('falls', v)} error={errors.falls} />
            <RadioGroup
              legend="ลงไปนอนกับพื้นแล้วลุกขึ้นเองได้ไหม"
              options={[{ value: 'yes', label: 'ได้' }, { value: 'no', label: 'ลำบาก หรือไม่มีที่ให้นอนฝึก' }]}
              value={d.floorOk}
              onChange={(v) => set('floorOk', v)}
              error={errors.floorOk}
            />
          </>
        )}

        {step === 4 && (
          <>
            <PageTitle focusKey="s4">มีส่วนไหนที่เจ็บหรือเคยเจ็บไหม</PageTitle>
            <CheckGroup
              legend="เลือกทุกส่วนที่มีปัญหา"
              hint="แอปจะเลี่ยงท่าที่ใช้ส่วนนั้นหนัก แต่บางท่ายังใช้อยู่บ้าง ถ้าเจ็บระหว่างทำให้หยุดท่านั้น"
              columns
              options={LIMITATIONS.map((v) => ({ value: v, label: LIMIT_TEXT[v] }))}
              none="ไม่มี"
              value={d.parts}
              onChange={(v) => set('parts', v)}
              error={errors.parts}
            />
            {(d.parts ?? []).map((p) => (
              <RadioGroup
                key={p}
                legend={LIMIT_TEXT[p]}
                options={[{ value: 'now', label: 'ยังเจ็บอยู่' }, { value: 'past', label: 'เคยเจ็บ ตอนนี้หายแล้ว' }]}
                value={d.now[p] ?? null}
                onChange={(v) => {
                  set('now', { ...d.now, [p]: v })
                  setErrors((e) => ({ ...e, limitNow: undefined }))
                }}
                error={!d.now[p] ? errors.limitNow : undefined}
              />
            ))}
            {(d.parts ?? []).some((p) => d.now[p] === 'now') && (
              <div className="note">
                <p>ถ้าบวม ร้อน ข้อล็อก ลงน้ำหนักไม่ได้ หรือเจ็บจากอุบัติเหตุ ควรให้แพทย์ตรวจก่อนเริ่มฝึก</p>
                {d.parts?.includes('lowBack') && d.now.lowBack === 'now' && <p>ปวดหลังพร้อมมีไข้ พักแล้วไม่ดีขึ้น ปวดมากขึ้นเร็ว หรือน้ำหนักลดโดยไม่ตั้งใจ ก็ควรพบแพทย์ก่อนเช่นกัน</p>}
                {d.parts?.includes('ankle') && d.now.ankle === 'now' && <p>ถ้าเพิ่งข้อเท้าพลิกแล้วเจ็บจนเดินลงน้ำหนัก 4 ก้าวไม่ไหว หรือกดที่ตาตุ่มแล้วเจ็บ ควรให้แพทย์ตรวจว่ากระดูกหักหรือไม่</p>}
              </div>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <PageTitle focusKey="s5">ฝึกที่ไหน มีอะไรบ้าง</PageTitle>
            <RadioGroup
              legend="สถานที่"
              options={[
                { value: 'home', label: 'บ้านหรือสวน ไม่มีอุปกรณ์', hint: 'ใช้แค่เก้าอี้ ผนัง และพื้น' },
                { value: 'homeGear', label: 'บ้าน มีอุปกรณ์บางอย่าง' },
                { value: 'gym', label: 'ยิมหรือฟิตเนส' },
              ]}
              value={d.place}
              onChange={(v) => {
                setD((x) => keepModality({ ...x, place: v, equipment: v === 'gym' ? GYM_DEFAULT : v === 'home' ? [] : x.equipment.filter((e) => GEAR_FOR.homeGear.includes(e)) }))
                setErrors({})
              }}
              error={errors.place}
            />
            {d.place && d.place !== 'home' && (
              <CheckGroup
                legend="อุปกรณ์ที่ใช้ได้"
                columns
                options={GEAR_FOR[d.place].map((v) => ({ value: v, label: GEAR_TEXT[v] }))}
                value={d.equipment}
                onChange={(v) => setD((x) => keepModality({ ...x, equipment: v ?? [] }))}
              />
            )}
            <RadioGroup
              legend="คาร์ดิโอที่ชอบหรือทำได้สะดวก"
              columns
              options={MODALITIES.filter((m) => canUse(m, d.equipment)).map((v) => ({ value: v, label: MODALITY_TEXT[v] }))}
              value={d.modality}
              onChange={(v) => set('modality', v)}
              error={errors.modality}
            />
          </>
        )}

        {step === 6 && (
          <>
            <PageTitle focusKey="s6">ฝึกวันไหน ครั้งละเท่าไร</PageTitle>
            <CheckGroup
              legend="วันที่ว่าง"
              hint="เลือก 2 ถึง 6 วัน ถ้าเว้นวันได้ กล้ามเนื้อจะฟื้นตัวดีกว่า"
              columns
              options={[1, 2, 3, 4, 5, 6, 0].map((v) => ({ value: String(v), label: DAY_NAMES[v] ?? '' }))}
              value={d.days.map(String)}
              onChange={(v) => set('days', (v ?? []).map(Number))}
              error={errors.days}
            />
            <RadioGroup
              legend="เวลาต่อครั้ง รวมอบอุ่นร่างกายและยืดเหยียด"
              columns
              options={(['20', '30', '45', '60', '75'] as const).map((v) => ({ value: v, label: `${v} นาที` }))}
              value={d.minutes}
              onChange={(v) => set('minutes', v)}
              error={errors.minutes}
            />
          </>
        )}

        <div className="actions" role="group" aria-label="ไปขั้นอื่น">
          {only !== null ? (
            <Button tone="plain" onClick={() => go('me')}>
              ยกเลิก
            </Button>
          ) : (
            step > 0 && (
              <Button
                tone="plain"
                onClick={backward}
              >
                ย้อนกลับ
              </Button>
            )
          )}
          <button type="submit" className="btn btn-main">
            {only !== null ? 'บันทึกคำตอบ' : step === STEPS.length - 1 ? 'ดูผลประเมิน' : 'ต่อไป'}
          </button>
        </div>
      </form>
      {!profile && step === 0 && (
        <section className="aside">
          <p>เคยใช้แอปนี้และมีไฟล์สำรองอยู่แล้ว นำเข้าได้เลย ไม่ต้องตอบใหม่</p>
          <ImportBackup onDone={() => go('today')} />
        </section>
      )}
      {!profile && (
        <div className="aside">
          <DeleteAll today={today} tone="quiet" />
        </div>
      )}
    </main>
  )
}
