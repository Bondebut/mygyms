import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { Reason } from '../domain/screening'
import { SOURCES, type SourceId } from '../domain/sources'

type Tone = 'main' | 'plain' | 'quiet' | 'danger'

export function Button({ tone = 'main', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" {...rest} className={`btn btn-${tone} ${className}`} />
}

/** หน้าแรกหลังเปิดแอปไม่แย่งโฟกัส หน้าต่อจากนั้นทุกหน้าได้โฟกัสที่หัวข้อ */
let opened = false
export const markOpened = () => {
  opened = true
}

/** หัวข้อของหน้า รับโฟกัสเมื่อเปลี่ยนหน้า เพื่อให้โปรแกรมอ่านหน้าจออ่านต่อจากตรงนี้ */
export function PageTitle({ children, focusKey }: { children: ReactNode; focusKey?: string | number }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!opened) return
    ref.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [focusKey])
  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  )
}

/** พาไปช่องแรกที่ต้องแก้ เรียกหลังตั้งค่าข้อผิดพลาดแล้ว */
export const focusFirstError = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('.has-error input, .has-error select')?.focus())

/** ปุ่มที่โผล่มาแทนที่ปุ่มเดิม รอครึ่งวินาทีก่อนรับการแตะ กันแตะซ้ำแล้วบันทึกเกิน */
export function SafeButton({ onClick, ...rest }: Parameters<typeof Button>[0]) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setArmed(true), 500)
    return () => clearTimeout(t)
  }, [])
  return <Button {...rest} aria-disabled={armed ? undefined : true} onClick={armed ? onClick : undefined} />
}

interface NumProps {
  label: string
  unit?: string
  value: string
  onChange: (v: string) => void
  hint?: string
  error?: string | undefined
  optional?: boolean
  decimal?: boolean
}

export function NumberField({ label, unit, value, onChange, hint, error, optional, decimal }: NumProps) {
  const id = useId()
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ')
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="soft"> (ไม่บังคับ)</span>}
      </label>
      {hint && (
        <p id={`${id}-h`} className="hint">
          {hint}
        </p>
      )}
      <div className="num">
        <input
          id={id}
          inputMode={decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={value}
          maxLength={7}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
        />
        {unit && <span aria-hidden="true">{unit}</span>}
      </div>
      {error && (
        <p id={`${id}-e`} className="error">
          {error}
        </p>
      )}
    </div>
  )
}

/** แปลงข้อความเป็นตัวเลข รับเลขไทยและจุลภาคด้วย ว่างหรืออ่านไม่ออกคืน null */
export function parseNumber(text: string): number | null {
  const t = text
    .trim()
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
    .replace(',', '.')
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null
}

export interface Option<T extends string> {
  value: T
  label: string
  hint?: string
  disabled?: boolean
}

interface GroupProps<T extends string> {
  legend: string
  hint?: string
  options: Option<T>[]
  error?: string | undefined
  columns?: boolean
}

function Group({ legend, hint, error, columns, children }: { legend: string; hint?: string | undefined; error?: string | undefined; columns?: boolean | undefined; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset className={`group ${error ? 'has-error' : ''}`} aria-describedby={[hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined}>
      <legend>{legend}</legend>
      {hint && (
        <p id={`${id}-h`} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-e`} className="error">
          {error}
        </p>
      )}
      <div className={columns ? 'options two' : 'options'}>{children}</div>
    </fieldset>
  )
}

function OptionRow({ type, name, checked, onChange, option }: { type: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: () => void; option: Option<string> }) {
  return (
    <label className={`option ${checked ? 'on' : ''} ${option.disabled ? 'off' : ''}`}>
      <input type={type} name={name} checked={checked} onChange={onChange} disabled={option.disabled} />
      <span>
        <span className="option-label">{option.label}</span>
        {option.hint && <span className="hint">{option.hint}</span>}
      </span>
    </label>
  )
}

export function RadioGroup<T extends string>({ value, onChange, options, ...rest }: GroupProps<T> & { value: T | null; onChange: (v: T) => void }) {
  const name = useId()
  return (
    <Group {...rest}>
      {options.map((o) => (
        <OptionRow key={o.value} type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} option={o} />
      ))}
    </Group>
  )
}

/**
 * เลือกได้หลายข้อ ถ้ามี `none` ผู้ใช้ต้องกดยืนยันว่าไม่มีเอง
 * ค่า null หมายถึงยังไม่ได้ตอบ ซึ่งต่างจากตอบว่าไม่มี
 */
export function CheckGroup<T extends string>({ value, onChange, options, none, ...rest }: GroupProps<T> & { value: T[] | null; onChange: (v: T[] | null) => void; none?: string }) {
  const name = useId()
  const list = value ?? []
  return (
    <Group {...rest}>
      {options.map((o) => (
        <OptionRow
          key={o.value}
          type="checkbox"
          name={name}
          checked={list.includes(o.value)}
          onChange={() => {
            const next = list.includes(o.value) ? list.filter((x) => x !== o.value) : [...list, o.value]
            onChange(next.length || !none ? next : null)
          }}
          option={o}
        />
      ))}
      {none && (
        <OptionRow type="checkbox" name={name} checked={value !== null && value.length === 0} onChange={() => onChange(value !== null && value.length === 0 ? null : [])} option={{ value: 'none', label: none }} />
      )}
    </Group>
  )
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose}>
      {open && (
        <div className="dialog-body">
          <h2 id={id}>{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  )
}

/** ปรับด้วยปุ่มหรือพิมพ์ตัวเลขเองก็ได้ */
export function Stepper({ label, value, onChange, step = 1, min = 0, max = 999, unit, hint }: { label: string; value: number; onChange: (n: number) => void; step?: number; min?: number; max?: number; unit?: string; hint?: string | undefined }) {
  const [text, setText] = useState<string | null>(null)
  const id = useId()
  const set = (n: number) => {
    setText(null)
    onChange(Math.min(max, Math.max(min, Math.round(n * 10) / 10)))
  }
  return (
    <div className="stepper">
      <label htmlFor={id}>
        {label}
        {unit && ` (${unit})`}
      </label>
      {hint && (
        <p id={`${id}-h`} className="hint">
          {hint}
        </p>
      )}
      <div className="stepper-row">
        <button type="button" onClick={() => set(value - step)} disabled={value <= min} aria-label={`ลด${label}`}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          maxLength={5}
          aria-describedby={hint ? `${id}-h` : undefined}
          value={text ?? String(value)}
          onChange={(e) => {
            setText(e.target.value)
            const n = parseNumber(e.target.value)
            if (n !== null && n >= min && n <= max) onChange(Math.round(n * 10) / 10)
          }}
          onBlur={() => setText(null)}
        />
        <button type="button" onClick={() => set(value + step)} disabled={value >= max} aria-label={`เพิ่ม${label}`}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  )
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <svg className="meter" viewBox="0 0 100 4" preserveAspectRatio="none" role="img" aria-label={label}>
      <rect className="meter-track" width="100" height="4" />
      <rect className="meter-fill" width={pct} height="4" />
    </svg>
  )
}

const ICONS = {
  today: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z',
  plan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3',
  progress: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c.6-4 3.900-6 8-6s7.400 2 8 6',
  check: 'M5 12.500l4.500 4.500L19 7',
  warn: 'M12 4 2.500 20h19zM12 10v5M12 17.500v.5',
} as const

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

/** กล่องเตือนเรื่องความปลอดภัย เป็นที่เดียวในแอปที่ใช้สีแดง */
export function Alert({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="alert">
      <h2>
        <Icon name="warn" />
        {title}
      </h2>
      {children}
    </section>
  )
}

/** ลิงก์ไปเอกสารอ้างอิง เปิดแท็บใหม่และไม่ส่งที่อยู่หน้านี้ไปด้วย */
export function SourceLink({ id }: { id: SourceId }) {
  const s = SOURCES[id]
  return (
    <a className="source" href={s.url} target="_blank" rel="noreferrer">
      ที่มา: {`${s.by} ${s.year}`.trim()}
      <span className="sr"> (เปิดแท็บใหม่)</span>
    </a>
  )
}

export function ReasonList({ items }: { items: readonly Reason[] }) {
  return (
    <ul className="reasons">
      {items.map((r) => (
        <li key={r.id}>
          {r.text}
          {r.source && <SourceLink id={r.source} />}
        </li>
      ))}
    </ul>
  )
}

export function Call1669() {
  return (
    <a className="btn btn-danger call" href="tel:1669">
      โทร 1669
    </a>
  )
}
