import { useState } from 'react'
import { addDays, thaiDate } from '../domain/dates'
import type { Clearance } from '../domain/schema'
import { VALID_DAYS, healthFacts } from '../domain/screening'
import { update, useAppState } from '../state/store'
import { Button, RadioGroup, focusFirstError } from './kit'
import { INTENSITY_TEXT, factLines } from './text'

/** ผู้ใช้ยืนยันว่าพบแพทย์แล้ว คำอนุญาตครอบคลุมเฉพาะเรื่องที่แสดงอยู่ในรายการตอนนั้น */
export function ClearanceForm({ today, onSaved }: { today: string; onSaved: () => void }) {
  const { profile, holdSince } = useAppState()
  const [on, setOn] = useState('')
  const [upTo, setUpTo] = useState<Clearance['upTo'] | null>(null)
  const [sure, setSure] = useState(false)
  const [tried, setTried] = useState(false)
  if (!profile) return null
  const earliest = [addDays(today, -VALID_DAYS), holdSince ?? ''].sort().at(-1) ?? today
  const dateError = !on ? 'ใส่วันที่พบแพทย์' : on > today ? 'วันที่ยังมาไม่ถึง' : on < earliest ? `ต้องเป็นวันที่ ${thaiDate(earliest, true)} หรือหลังจากนั้น` : undefined
  const facts = factLines(profile)
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (dateError || !upTo || !sure) {
          focusFirstError()
          return
        }
        update((s) => (s.profile ? { ...s, clearance: { on, upTo, covers: healthFacts(s.profile) } } : s))
        onSaved()
      }}
    >
      {facts.length > 0 && (
        <section>
          <h3>เรื่องที่แพทย์ต้องรู้ครบ</h3>
          <ul>
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      )}
      <div className={`field ${tried && dateError ? 'has-error' : ''}`}>
        <label htmlFor="clear-on">วันที่แพทย์ประเมิน</label>
        <input id="clear-on" type="date" value={on} max={today} min={earliest} onChange={(e) => setOn(e.target.value)} aria-invalid={tried && dateError ? true : undefined} aria-describedby="clear-on-e" />
        <p id="clear-on-e" className="error">
          {tried ? dateError : ''}
        </p>
      </div>
      <RadioGroup
        legend="แพทย์อนุญาตถึงระดับไหน"
        options={(['light', 'moderate', 'vigorous'] as const).map((v) => ({ value: v, label: INTENSITY_TEXT[v].name, hint: INTENSITY_TEXT[v].feel }))}
        value={upTo}
        onChange={setUpTo}
        error={tried && !upTo ? 'เลือกระดับที่แพทย์บอก ถ้าไม่แน่ใจให้เลือกเบา' : undefined}
      />
      <div className={tried && !sure ? 'has-error' : ''}>
        <label className="option">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          <span>แพทย์รู้เรื่องที่แอปแจ้งไว้ข้างบนครบแล้ว และอนุญาตให้ฉันออกกำลังกาย</span>
        </label>
        {tried && !sure && <p className="error">ต้องยืนยันข้อนี้ก่อน</p>}
      </div>
      <p className="soft">แอปบันทึกตามที่คุณยืนยัน ไม่ได้ตรวจสอบกับแพทย์ ถ้ามีโรคหรืออาการใหม่เพิ่มทีหลัง ต้องยืนยันอีกครั้ง</p>
      <Button type="submit">บันทึกคำอนุญาต</Button>
    </form>
  )
}
