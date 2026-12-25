import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GROUND, lerpPose, skeleton, type Limbs, type Pose, type Pt, type Skeleton } from './geometry'
import { DEMOS, type Prop } from './poses'

const line = (...pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')

/** หลังวาดเป็นเส้นโค้ง ความโค้งเป็นศูนย์คือเส้นตรง */
const spine = ({ hip, neck, arc }: Skeleton) => {
  const n = (v: number) => v.toFixed(1)
  return `M${n(hip[0])} ${n(hip[1])}Q${n((hip[0] + neck[0]) / 2)} ${n((hip[1] + neck[1]) / 2 + arc * 2)} ${n(neck[0])} ${n(neck[1])}`
}

function Limb({ l, far }: { l: Limbs; far?: boolean }) {
  return (
    <g className={far ? 'fig-far' : 'fig-near'}>
      <path className="fig-leg" d={line(l.hipJoint, l.knee, l.ankle, l.toe)} />
    </g>
  )
}
function Arm({ l, far }: { l: Limbs; far?: boolean }) {
  return (
    <g className={far ? 'fig-far' : 'fig-near'}>
      <path className="fig-arm" d={line(l.shoulder, l.elbow, l.hand)} />
    </g>
  )
}

function Bell({ at }: { at: Pt }) {
  return (
    <g className="fig-load">
      <rect x={at[0] - 5.5} y={at[1] - 3.4} width={3.6} height={6.8} rx={1.2} />
      <rect x={at[0] + 1.9} y={at[1] - 3.4} width={3.6} height={6.8} rx={1.2} />
      <rect x={at[0] - 2} y={at[1] - 1} width={4} height={2} />
    </g>
  )
}

/** อุปกรณ์ที่อยู่กับที่ วาดไว้หลังตัวคน */
function Fixed({ p }: { p: Prop }): ReactNode {
  switch (p.k) {
    case 'chair': {
      const d = p.flip ? 1 : -1
      const back = p.x + d * 10
      return <path className="fig-prop" d={line([back, 46], [back, GROUND], [back, 75], [p.x - d * 9, 75], [p.x - d * 9, GROUND])} />
    }
    case 'table':
      return <path className="fig-prop" d={line([p.x, p.y], [p.x + 22, p.y], [p.x + 20, p.y], [p.x + 20, GROUND], [p.x + 20, p.y], [p.x + 3, p.y], [p.x + 3, GROUND])} />
    case 'bench':
      return <path className="fig-prop" d={line([p.x, p.y], [p.x + p.w, p.y], [p.x + p.w - 4, p.y], [p.x + p.w - 4, GROUND], [p.x + p.w - 4, p.y], [p.x + 4, p.y], [p.x + 4, GROUND])} />
    case 'step':
      return <rect className="fig-solid" x={p.x} y={p.y} width={p.w} height={GROUND - p.y} rx={1} />
    case 'wall':
      return <path className="fig-prop" d={line([p.x, 2], [p.x, GROUND])} />
    case 'seat':
      return <path className="fig-prop" d={line(p.back, [p.x - 8, p.y], [p.x + 9, p.y], [p.x, p.y], [p.x, GROUND])} />
    case 'anchor':
      return <circle className="fig-solid" cx={p.at[0]} cy={p.at[1]} r={2.4} />
    case 'pullbar':
      return <path className="fig-prop" d={line([24, GROUND], [24, p.y], [80, p.y], [80, GROUND])} />
    default:
      return null
  }
}

/** อุปกรณ์ที่ขยับตามมือหรือบ่า */
function Held({ p, k }: { p: Prop; k: Skeleton }): ReactNode {
  switch (p.k) {
    case 'bell':
      return (
        <>
          <Bell at={k.near.hand} />
          {p.on === 'both' && <Bell at={k.far.hand} />}
        </>
      )
    case 'bar': {
      const at: Pt = p.on === 'neck' ? [k.neck[0] - 3, k.neck[1] + 1] : k.near.hand
      return (
        <g className="fig-load">
          <circle cx={at[0]} cy={at[1]} r={8.5} />
          <circle className="fig-hole" cx={at[0]} cy={at[1]} r={2.2} />
        </g>
      )
    }
    case 'band':
      return <path className="fig-band" d={line(p.from, k.near.hand)} />
    case 'loop':
      return <path className="fig-band" d={line(p.from, k.near.ankle)} />
    case 'grip':
      return <circle className="fig-load" cx={k.near.hand[0]} cy={k.near.hand[1]} r={3} />
    case 'pad': {
      const a = k.near.ankle
      return <circle className="fig-load" cx={a[0] + 2} cy={a[1]} r={3.6} />
    }
    default:
      return null
  }
}

const isBand = (p: Prop) => p.k === 'band' || p.k === 'loop'

function Body({ pose, props = [] }: { pose: Pose; props?: Prop[] | undefined }) {
  const k = skeleton(pose)
  const behind = props.filter((p) => p.k === 'bar' && p.on === 'neck')
  const front = props.filter((p) => !behind.includes(p))
  return (
    <>
      {props.map((p, i) => (
        <Fixed key={i} p={p} />
      ))}
      <Arm l={k.far} far={!k.front} />
      <Limb l={k.far} far={!k.front} />
      {behind.map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
      <Limb l={k.near} />
      <path className="fig-torso" d={k.front ? line(k.far.shoulder, k.near.shoulder, k.near.hipJoint, k.far.hipJoint, k.far.shoulder) + 'Z' : spine(k)} />
      <circle className="fig-head" cx={k.head[0]} cy={k.head[1]} r={6} />
      {front.filter(isBand).map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
      <Arm l={k.near} />
      {front.filter((p) => !isBand(p)).map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
    </>
  )
}

const VIEWBOX = '-4 -14 112 110'

function Frame({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <svg className="fig" viewBox={VIEWBOX} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path className="fig-ground" d={`M-4 ${GROUND + 1.5}H108`} />
      {children}
    </svg>
  )
}

/** ภาพนิ่งหนึ่งจังหวะ ใช้ในรายการ */
export function FigureStill({ id, at = 1 }: { id: string; at?: 0 | 1 }) {
  const d = DEMOS[id]
  if (!d) return null
  return (
    <Frame>
      <Body pose={d.p[at]} props={d.props} />
    </Frame>
  )
}

const prefersStill = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** ภาพสาธิต เล่นวนและกดหยุดได้ เมื่อหยุดจะเห็นจังหวะเริ่มกับจบคู่กัน */
export function FigureDemo({ id, name }: { id: string; name: string }) {
  const d = DEMOS[id]
  const [playing, setPlaying] = useState(() => !prefersStill())
  const [t, setT] = useState(0)
  const raf = useRef(0)
  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    let last = 0
    const tick = (now: number) => {
      // วาดราว 30 ภาพต่อวินาทีเพื่อประหยัดแบตเตอรี่
      if (now - last > 32) {
        last = now
        const phase = ((now - start) / 3600) % 1
        // ค้างที่ปลายทั้งสองเล็กน้อย
        const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2
        const c = Math.min(1, Math.max(0, (tri - 0.12) / 0.76))
        setT(c * c * (3 - 2 * c))
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [playing])
  if (!d) return null
  return (
    <div className="demo">
      {playing ? (
        <Frame label={`ภาพสาธิตท่า ${name}`}>
          <Body pose={lerpPose(d.p[0], d.p[1], t)} props={d.props} />
        </Frame>
      ) : (
        <div className="demo-pair">
          <Frame label={`จังหวะเริ่มของท่า ${name}`}>
            <Body pose={d.p[0]} props={d.props} />
          </Frame>
          <Frame label={`จังหวะสุดท้ายของท่า ${name}`}>
            <Body pose={d.p[1]} props={d.props} />
          </Frame>
        </div>
      )}
      <button type="button" className="btn-quiet demo-toggle" onClick={() => setPlaying((v) => !v)}>
        {playing ? 'หยุดภาพ' : 'เล่นภาพ'}
      </button>
    </div>
  )
}
