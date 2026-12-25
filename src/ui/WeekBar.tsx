import { DAY_NAMES, DAY_SHORT } from '../domain/dates'
import type { Focus, Week } from '../domain/plan'

const KIND: Record<Focus, 'lift' | 'cardio' | 'move'> = { full: 'lift', upper: 'lift', lower: 'lift', push: 'lift', pull: 'lift', cardio: 'cardio', mobility: 'move' }
const SHORT: Record<Focus, string> = { full: 'ทั้งตัว', upper: 'ช่วงบน', lower: 'ช่วงล่าง', push: 'ดัน', pull: 'ดึง', cardio: 'คาร์ดิโอ', mobility: 'ทรงตัว' }

/**
 * แผนหนึ่งสัปดาห์เป็นบาร์เบล หนึ่งแผ่นคือการฝึกหนึ่งครั้ง
 * สูงตามเวลาที่ใช้ สีตามชนิด ทึบเมื่อทำแล้ว
 */
export function WeekBar({ week, done, now, startDay, center }: { week: Week; done: ReadonlySet<string>; now?: string | null; startDay: number; center?: boolean }) {
  const list = week.sessions.toSorted((a, b) => ((a.weekday - startDay + 7) % 7) - ((b.weekday - startDay + 7) % 7))
  const n = list.length
  const w = 34
  // วันฝึกเยอะต้องชิดกัน ไม่อย่างนั้นภาพจะถูกย่อจนอ่านชื่อวันไม่ออก
  const tight = n >= 5
  const gap = tight ? 10 : 18
  const left = tight ? 30 : 46
  const width = left + n * (w + gap) + (tight ? 6 : 30)
  const mid = 62
  const finished = list.filter((s) => done.has(s.id)).length
  return (
    <figure className="weekbar">
      <svg viewBox={`0 0 ${width} 158`} preserveAspectRatio={center ? 'xMidYMid meet' : 'xMinYMid meet'} role="img" aria-label={`สัปดาห์ ${week.index} ฝึกแล้ว ${finished} จาก ${n} ครั้ง`}>
        <rect className="bar-rod" x="0" y={mid - 4} width={left - 12} height="8" />
        <rect className="bar-collar" x={left - 14} y={mid - 14} width="10" height="28" rx="2" />
        <rect className="bar-rod" x={left - 6} y={mid - 6} width={width - left + 2} height="12" rx="3" />
        {list.map((s, i) => {
          const h = 46 + Math.min(1, s.minutes / 75) * 70
          const x = left + i * (w + gap)
          const state = done.has(s.id) ? 'is-done' : s.id === now ? 'is-now' : ''
          return (
            <g key={s.id} className={`plate ${KIND[s.focus]} ${state}`}>
              <rect x={x} y={mid - h / 2} width={w} height={h} rx="6" />
              {done.has(s.id) && <path className="tick" d={`M${x + 10} ${mid}l5 6 10-12`} />}
              <text x={x + w / 2} y="137">
                {DAY_SHORT[s.weekday]}
              </text>
              <text className="kind" x={x + w / 2} y="153">
                {SHORT[s.focus]}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="sr">
        {list.map((s) => `วัน${DAY_NAMES[s.weekday]} ${s.title} ${s.minutes} นาที ${done.has(s.id) ? 'ทำแล้ว' : 'ยังไม่ทำ'}`).join(', ')}
      </figcaption>
    </figure>
  )
}
