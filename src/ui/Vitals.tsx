import { useState } from 'react'
import { LIMITS } from '../domain/schema'
import { update, useAppState } from '../state/store'
import { Button, NumberField, focusFirstError, parseNumber } from './kit'

const bad = (t: string, [lo, hi]: readonly [number, number], required: boolean) => {
  if (!t.trim()) return required ? `ใส่ ${lo} ถึง ${hi}` : undefined
  const n = parseNumber(t)
  return n === null || n < lo || n > hi ? `ใส่ ${lo} ถึง ${hi}` : undefined
}

/** บันทึกความดันและชีพจรที่วัดใหม่ มีผลกับการคัดกรองทันที */
export function Vitals({ onSaved }: { onSaved?: () => void }) {
  const { profile } = useAppState()
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [hr, setHr] = useState('')
  const [tried, setTried] = useState(false)
  if (!profile) return null
  // ถ้าค่าเดิมมีอยู่ ต้องใส่ค่าใหม่ของรายการนั้น จะเว้นว่างเพื่อให้ผ่านไม่ได้
  const needBp = sys.trim() !== '' || dia.trim() !== '' || profile.body.bp !== undefined
  const needHr = profile.body.restingHr !== undefined
  const err = {
    sys: bad(sys, LIMITS.systolic, needBp),
    dia: bad(dia, LIMITS.diastolic, needBp),
    hr: bad(hr, LIMITS.restingHr, needHr || !needBp),
  }
  if (needBp && !err.sys && !err.dia && (parseNumber(sys) ?? 0) <= (parseNumber(dia) ?? 0)) err.sys = 'ตัวบนต้องมากกว่าตัวล่าง'
  return (
    <form
      className="vitals"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (err.sys || err.dia || err.hr) {
          focusFirstError()
          return
        }
        const s = parseNumber(sys)
        const d = parseNumber(dia)
        const h = parseNumber(hr)
        update((x) =>
          x.profile
            ? {
                ...x,
                profile: {
                  ...x.profile,
                  body: { ...x.profile.body, ...(s !== null && d !== null ? { bp: { sys: s, dia: d } } : {}), ...(h !== null ? { restingHr: h } : {}) },
                },
              }
            : x,
        )
        onSaved?.()
      }}
    >
      <p className="hint">นั่งพัก 5 นาทีก่อนวัด งดกาแฟและบุหรี่อย่างน้อย 30 นาที</p>
      <div className="row three">
        <NumberField label="ตัวบน" value={sys} onChange={setSys} error={tried ? err.sys : undefined} />
        <NumberField label="ตัวล่าง" value={dia} onChange={setDia} error={tried ? err.dia : undefined} />
        <NumberField label="ชีพจร" value={hr} onChange={setHr} error={tried ? err.hr : undefined} />
      </div>
      <Button type="submit" tone="plain">
        บันทึกค่าที่วัดใหม่
      </Button>
    </form>
  )
}
