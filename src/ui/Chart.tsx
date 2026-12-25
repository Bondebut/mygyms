import { useId, useState, type PointerEvent, type ReactNode } from 'react'
import { daysBetween, thaiDate } from '../domain/dates'

const W = 360
const H = 200
const PAD = { l: 38, r: 14, t: 16, b: 28 }

/** ขีดแกนตั้งที่ลงตัวเลขกลม */
function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 3 || 1
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.999; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

function Tip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div className="tip" style={{ left: `clamp(5.5rem, ${(x / W) * 100}%, calc(100% - 5.5rem))`, top: `${(y / H) * 100}%` }}>
      {children}
    </div>
  )
}

/** ยกนิ้วแล้วค่ายังค้างให้อ่าน ส่วนเมาส์เลื่อนออกแล้วหาย */
const leave = (hide: () => void) => (e: PointerEvent) => {
  if (e.pointerType !== 'touch') hide()
}

/** แปลงตำแหน่งนิ้วหรือเมาส์เป็นพิกัดของกราฟ */
const at = (e: PointerEvent<SVGSVGElement>) => {
  const r = e.currentTarget.getBoundingClientRect()
  return ((e.clientX - r.left) / r.width) * W
}

export interface Point {
  on: string
  value: number
}

function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details>
      <summary>ดูเป็นตาราง</summary>
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

export function LineChart({ title, points, unit, target, endOn }: { title: string; points: Point[]; unit: string; target?: number; endOn?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const id = useId()
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return null
  const values = [...points.map((p) => p.value), ...(target !== undefined ? [target] : [])]
  const spread = Math.max(...values) - Math.min(...values)
  const pad = spread * 0.1 || Math.max(1, last.value * 0.02)
  const ys = ticks(Math.max(0, Math.min(...values) - pad), Math.max(...values) + pad)
  const lo = ys[0] ?? 0
  const hi = ys.at(-1) ?? 1
  const end = endOn && endOn > last.on ? endOn : last.on
  const span = Math.max(1, daysBetween(first.on, end))
  const x = (on: string) => PAD.l + (daysBetween(first.on, on) / span) * (W - PAD.l - PAD.r)
  const y = (v: number) => H - PAD.b - ((v - lo) / (hi - lo)) * (H - PAD.t - PAD.b)
  const focus = hover === null ? null : points[hover]
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const px = at(e)
    let best = 0
    points.forEach((p, i) => {
      if (Math.abs(x(p.on) - px) < Math.abs(x(points[best]?.on ?? p.on) - px)) best = i
    })
    setHover(best)
  }
  const summary = `${title} จาก ${first.value} เป็น ${last.value} ${unit}${target !== undefined ? ` เป้าหมาย ${target} ${unit}` : ''}`
  return (
    <figure className="chart" aria-labelledby={id}>
      <figcaption id={id}>
        {title} <span className="soft">({unit})</span>
      </figcaption>
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} onPointerMove={move} onPointerDown={move} onPointerLeave={leave(() => setHover(null))}>
          {ys.map((v) => (
            <g key={v}>
              <path className="grid" d={`M${PAD.l} ${y(v)}H${W - PAD.r}`} />
              <text className="tick-y" x={PAD.l - 6} y={y(v) + 4}>
                {v}
              </text>
            </g>
          ))}
          {target !== undefined && (
            <>
              <path className="goal-line" d={`M${PAD.l} ${y(target)}H${W - PAD.r}`} />
              <text className="goal-text" x={W - PAD.r} y={y(target) - 6}>
                เป้า {target}
              </text>
            </>
          )}
          {focus && <path className="cross" d={`M${x(focus.on)} ${PAD.t}V${H - PAD.b}`} />}
          <path className="line" d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p.on).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} />
          {points.map((p, i) => (
            <circle key={`${p.on}-${i}`} className="dot" cx={x(p.on)} cy={y(p.value)} r={i === hover ? 6 : points.length > 20 ? 2.5 : 4.5} />
          ))}
          <text className="tick-x" x={PAD.l} y={H - 8}>
            {thaiDate(first.on)}
          </text>
          {end !== first.on && (
            <text className="tick-x end" x={W - PAD.r} y={H - 8}>
              {thaiDate(end)}
            </text>
          )}
        </svg>
        {focus && (
          <Tip x={x(focus.on)} y={y(focus.value)}>
            <strong>
              {focus.value} {unit}
            </strong>{' '}
            {thaiDate(focus.on)}
          </Tip>
        )}
      </div>
      <DataTable head={['วันที่', `ค่า (${unit})`]} rows={points.toReversed().map((p) => [thaiDate(p.on, true), String(p.value)])} />
    </figure>
  )
}

export interface Bar {
  label: string
  value: number
  extra?: number
}

/** แท่งรายสัปดาห์ ส่วนทึบนับเข้าเป้า ส่วนโปร่งคือส่วนที่ไม่นับ มีเมื่อส่ง legend มา */
export function BarChart({ title, bars: list, target, unit, legend }: { title: string; bars: Bar[]; target: number; unit: string; legend?: [string, string] }) {
  const bars = list.map((b) => ({ ...b, extra: b.extra ?? 0 }))
  const [hover, setHover] = useState<number | null>(null)
  const id = useId()
  const top = Math.max(target * 1.15, ...bars.map((b) => b.value + b.extra))
  const ys = ticks(0, top)
  const hi = ys.at(-1) ?? top
  const y = (v: number) => H - PAD.b - (v / hi) * (H - PAD.t - PAD.b)
  const slot = (W - PAD.l - PAD.r) / Math.max(bars.length, 4)
  const w = Math.min(26, slot - 6)
  const x = (i: number) => PAD.l + slot * i + (slot - w) / 2
  const focus = hover === null ? undefined : bars[hover]
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const i = Math.floor((at(e) - PAD.l) / slot)
    setHover(i >= 0 && i < bars.length ? i : null)
  }
  const every = Math.ceil(bars.length / 6)
  const cap = (px: number, py: number, h: number) => (h <= 0 ? '' : `M${px} ${py + h}V${py + Math.min(4, h)}q0 -${Math.min(4, h)} 4 -${Math.min(4, h)}h${w - 8}q4 0 4 ${Math.min(4, h)}V${py + h}z`)
  return (
    <figure className="chart" aria-labelledby={id}>
      <figcaption id={id}>
        {title} <span className="soft">({unit})</span>
      </figcaption>
      {legend && (
        <ul className="legend">
          <li>
            <span className="key solid" /> {legend[0]}
          </li>
          <li>
            <span className="key open" /> {legend[1]}
          </li>
        </ul>
      )}
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} สัปดาห์ล่าสุด ${bars.at(-1)?.value ?? 0} ${unit} เป้าหมาย ${target} ${unit}`} onPointerMove={move} onPointerDown={move} onPointerLeave={leave(() => setHover(null))}>
          {ys.map((v) => (
            <g key={v}>
              <path className="grid" d={`M${PAD.l} ${y(v)}H${W - PAD.r}`} />
              <text className="tick-y" x={PAD.l - 6} y={y(v) + 4}>
                {v}
              </text>
            </g>
          ))}
          {bars.map((b, i) => {
            const solid = y(0) - y(b.value)
            const open = y(0) - y(b.extra)
            const gap = solid > 0 && open > 0 ? 2 : 0
            return (
              <g key={b.label}>
                <path className="bar" d={cap(x(i), y(b.value), solid)} />
                <path className="bar-open" d={cap(x(i), y(b.value) - open - gap, open)} />
                {i % every === 0 && (
                  <text className="tick-x mid" x={x(i) + w / 2} y={H - 8}>
                    {b.label}
                  </text>
                )}
              </g>
            )
          })}
          <path className="goal-line" d={`M${PAD.l} ${y(target)}H${W - PAD.r}`} />
          <text className="goal-text" x={W - PAD.r} y={y(target) - 6}>
            เป้า {target}
          </text>
        </svg>
        {focus && (
          <Tip x={x(hover ?? 0) + w / 2} y={y(focus.value + focus.extra)}>
            <strong>
              {focus.value} {unit}
            </strong>
            {focus.extra > 0 && ` และเบา ${focus.extra}`} สัปดาห์ {focus.label}
          </Tip>
        )}
      </div>
      <DataTable head={['สัปดาห์ที่เริ่ม', ...(legend ?? [unit])]} rows={bars.toReversed().map((b) => [b.label, String(b.value), ...(legend ? [String(b.extra)] : [])])} />
    </figure>
  )
}
