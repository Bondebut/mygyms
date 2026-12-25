import { useMemo, type ReactNode } from 'react'
import { EXERCISE_BY_ID } from '../../domain/exercises'
import type { Muscle } from '../../domain/types'
import { GROUND, along, capsule, leadPath, lerpPose, skeleton, type Limbs, type Pose, type Pt, type Skeleton } from './geometry'
import { DEMOS, type Prop } from './poses'

const line = (...pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')
const circle = (c: Pt, r: number) => capsule(c, r, c, r)

// ───────── รูปร่าง ─────────

function Leg({ l, far }: { l: Limbs; far?: boolean }) {
  return (
    <g className={far ? 'fig-far' : undefined}>
      <path className="fig-skin" d={capsule(l.hipJoint, 4.6, l.knee, 3.3) + capsule(l.knee, 3.3, l.ankle, 2.1)} />
      <path className="fig-short" d={capsule(l.hipJoint, 5, along(l.hipJoint, l.knee, 0.52), 4.5)} />
      <path className="fig-shoe" d={capsule(l.ankle, 2.5, l.toe, 1.9)} />
    </g>
  )
}

function Arm({ l, far }: { l: Limbs; far?: boolean }) {
  return (
    <g className={far ? 'fig-far' : undefined}>
      <path className="fig-skin" d={capsule(l.shoulder, 2.9, l.elbow, 2.3) + capsule(l.elbow, 2.3, l.hand, 1.7) + circle(l.hand, 2.1)} />
      <path className="fig-top" d={capsule(l.shoulder, 3.3, along(l.shoulder, l.elbow, 0.45), 2.9)} />
    </g>
  )
}

/** จุดบนแนวหลัง t นับจากคอลงไปสะโพก รวมความโค้งของหลัง */
const onSpine = (k: Skeleton, t: number, out = 0): Pt => {
  const p = along(k.hip, k.neck, 1 - t, -out)
  return [p[0], p[1] + k.arc * 4 * t * (1 - t)]
}

function Torso({ k }: { k: Skeleton }) {
  if (k.front) return <path className="fig-top fig-chest" d={line(k.far.shoulder, k.near.shoulder, k.near.hipJoint, k.far.hipJoint) + 'Z'} />
  const [top, chest, waist] = [onSpine(k, 0.04), onSpine(k, 0.3), onSpine(k, 0.68)]
  return <path className="fig-top" d={capsule(top, 3.6, chest, 5.4) + capsule(chest, 5.4, waist, 4.3) + capsule(waist, 4.3, k.hip, 4.9)} />
}

function Head({ k }: { k: Skeleton }) {
  const up: Pt = [(k.head[0] - k.neck[0]) / 9, (k.head[1] - k.neck[1]) / 9]
  // ด้านหน้าของใบหน้าคือทิศเดียวกับหน้าอก
  const face: Pt = [-up[1], up[0]]
  const at = (deg: number, r: number): Pt => {
    const a = (deg * Math.PI) / 180
    return [k.head[0] + (up[0] * Math.cos(a) + face[0] * Math.sin(a)) * r, k.head[1] + (up[1] * Math.cos(a) + face[1] * Math.sin(a)) * r]
  }
  const [from, to] = k.front ? [-82, 82] : [-138, 48]
  const arc = Array.from({ length: 15 }, (_, i) => at(from + ((to - from) * i) / 14, 6.1))
  const inner = k.front ? [at(50, 3.4), at(-50, 3.4)] : [at(40, 3), at(-70, 1.6)]
  return (
    <>
      <path className="fig-skin" d={capsule(k.neck, 2.4, k.head, 2.2) + circle(k.head, 5.6)} />
      <path className="fig-hair" d={line(...arc, ...inner) + 'Z'} />
    </>
  )
}

/** ไฮไลต์มัดที่ออกแรง วาดทับเฉพาะด้านที่กล้ามเนื้อมัดนั้นอยู่ */
function workPaths(k: Skeleton, muscles: readonly Muscle[]) {
  const has = (m: Muscle) => muscles.includes(m)
  const sides = k.front ? [k.near, k.far] : [k.near]
  const legs = sides
    .map((l) => {
      const o = k.front ? 0 : 1.5
      return [
        has('quads') && capsule(along(l.hipJoint, l.knee, 0.15, o), 2.9, along(l.hipJoint, l.knee, 0.88, o * 0.7), 2),
        has('hamstrings') && capsule(along(l.hipJoint, l.knee, 0.25, -o), 2.8, along(l.hipJoint, l.knee, 0.9, -o * 0.7), 1.9),
        has('calves') && capsule(along(l.knee, l.ankle, 0.12, -o * 0.6), 2.3, along(l.knee, l.ankle, 0.6, -o * 0.3), 1.6),
        has('glutes') && circle(k.front ? l.hipJoint : along(k.hip, k.neck, 0.02, 2), 3.6),
      ]
    })
    .flat()
  const arms = sides
    .map((l) => {
      const o = k.front ? 0 : 0.8
      return [
        has('biceps') && capsule(along(l.shoulder, l.elbow, 0.35, o), 1.9, along(l.shoulder, l.elbow, 0.85, o), 1.5),
        has('triceps') && capsule(along(l.shoulder, l.elbow, 0.3, -o), 1.9, along(l.shoulder, l.elbow, 0.85, -o), 1.5),
        has('shoulders') && circle(l.shoulder, 3.1),
      ]
    })
    .flat()
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const trunk = k.front
    ? [
        has('chest') && capsule(along(k.far.shoulder, k.hip, 0.22), 3.4, along(k.near.shoulder, k.hip, 0.22), 3.4),
        has('back') && capsule(along(k.far.shoulder, k.hip, 0.3), 3.6, along(k.near.shoulder, k.hip, 0.3), 3.6),
        has('core') && capsule(mid(k.neck, k.hip), 3.6, along(k.neck, k.hip, 0.86), 3.2),
      ]
    : [
        has('chest') && capsule(onSpine(k, 0.16, 2.4), 2.6, onSpine(k, 0.36, 2.6), 2.4),
        has('back') && capsule(onSpine(k, 0.14, -2.2), 2.4, onSpine(k, 0.5, -2.2), 2.2),
        has('core') && capsule(onSpine(k, 0.5, 1.6), 2.6, onSpine(k, 0.84, 1.6), 2.6),
      ]
  return { legs: legs.filter(Boolean).join(''), arms: arms.filter(Boolean).join(''), trunk: trunk.filter(Boolean).join('') }
}

// ───────── อุปกรณ์ ─────────

function Bell({ at }: { at: Pt }) {
  return (
    <g className="fig-load">
      <rect x={at[0] - 6} y={at[1] - 3.8} width={4} height={7.6} rx={1.4} />
      <rect x={at[0] + 2} y={at[1] - 3.8} width={4} height={7.6} rx={1.4} />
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

function Person({ pose, props = [], muscles = [], effort = 1 }: { pose: Pose; props?: Prop[] | undefined; muscles?: readonly Muscle[]; effort?: number }) {
  const k = skeleton(pose)
  const behind = props.filter((p) => p.k === 'bar' && p.on === 'neck')
  const front = props.filter((p) => !behind.includes(p))
  const work = workPaths(k, muscles)
  return (
    <>
      <Arm l={k.far} far={!k.front} />
      <Leg l={k.far} far={!k.front} />
      {behind.map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
      <Head k={k} />
      <Leg l={k.near} />
      {work.legs && <path className="fig-work" opacity={effort} d={work.legs} />}
      <Torso k={k} />
      {work.trunk && <path className="fig-work" opacity={effort} d={work.trunk} />}
      {front.filter(isBand).map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
      <Arm l={k.near} />
      {work.arms && <path className="fig-work" opacity={effort} d={work.arms} />}
      {front.filter((p) => !isBand(p)).map((p, i) => (
        <Held key={i} p={p} k={k} />
      ))}
    </>
  )
}

/** เงาของท่าปลายทาง ให้เห็นว่าต้องไปหยุดตรงไหน */
function Ghost({ pose }: { pose: Pose }) {
  const k = skeleton(pose)
  const limb = (l: Limbs) =>
    capsule(l.hipJoint, 4.6, l.knee, 3.3) + capsule(l.knee, 3.3, l.ankle, 2.1) + capsule(l.ankle, 2.5, l.toe, 1.9) + capsule(l.shoulder, 2.9, l.elbow, 2.3) + capsule(l.elbow, 2.3, l.hand, 1.7)
  const [chest, waist] = [onSpine(k, 0.3), onSpine(k, 0.68)]
  const trunk = k.front ? line(k.far.shoulder, k.near.shoulder, k.near.hipJoint, k.far.hipJoint) + 'Z' : capsule(k.neck, 3.6, chest, 5.4) + capsule(chest, 5.4, waist, 4.3) + capsule(waist, 4.3, k.hip, 4.9)
  return <path className="fig-ghost" d={limb(k.far) + limb(k.near) + trunk + circle(k.head, 5.6)} />
}

/** เส้นทางที่มือ เท้า หรือสะโพกต้องไป หัวลูกศรชี้ทิศของช่วงนี้ */
function Trail({ pts, t, to }: { pts: Pt[]; t: number; to: 0 | 1 }) {
  const end = (to === 1 ? pts.at(-1) : pts[0]) as Pt
  const before = (to === 1 ? pts.at(-3) : pts[2]) as Pt
  const at = pts[Math.round(t * (pts.length - 1))] as Pt
  const a = Math.atan2(end[1] - before[1], end[0] - before[0])
  const tip = (turn: number, r: number): Pt => [end[0] + Math.cos(a + turn) * r, end[1] + Math.sin(a + turn) * r]
  return (
    <g className="fig-trail">
      <path d={line(...pts)} />
      <path className="fig-tip" d={line(tip(0, 7), tip(0.62, 3.6), tip(-0.62, 3.6)) + 'Z'} />
      {[pts[0] as Pt, pts.at(-1) as Pt].map((p, i) => (
        <rect key={i} x={p[0] - 1.7} y={p[1] - 1.7} width={3.4} height={3.4} />
      ))}
      <circle cx={at[0]} cy={at[1]} r={2.2} />
    </g>
  )
}

const VIEWBOX = '-4 -14 112 110'

function Frame({ children, label }: { children: ReactNode; label?: string | undefined }) {
  return (
    <svg className="fig" viewBox={VIEWBOX} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path className="fig-ground" d={`M-4 ${GROUND + 1.5}H108`} />
      {children}
    </svg>
  )
}

const musclesOf = (id: string) => EXERCISE_BY_ID.get(id)?.muscles ?? []

/** ภาพนิ่งหนึ่งจังหวะ ใช้ในรายการ */
export function FigureStill({ id, at = 1, label }: { id: string; at?: 0 | 1; label?: string }) {
  const d = DEMOS[id]
  if (!d) return null
  return (
    <Frame label={label}>
      {d.props?.map((p, i) => <Fixed key={i} p={p} />)}
      <Person pose={d.p[at]} props={d.props} muscles={musclesOf(id)} />
    </Frame>
  )
}

/** ภาพที่ตำแหน่ง t ระหว่างท่าเริ่มกับท่าจบ พร้อมเงาปลายทางและเส้นนำสายตา */
export function FigureAt({ id, t, to, effort, label }: { id: string; t: number; to: 0 | 1 | null; effort: number; label: string }) {
  const d = DEMOS[id]
  const trail = useMemo(() => (d ? leadPath(d.p[0], d.p[1]) : null), [d])
  if (!d) return null
  return (
    <Frame label={label}>
      {d.props?.map((p, i) => <Fixed key={i} p={p} />)}
      {to !== null && trail && <Ghost pose={d.p[to]} />}
      <Person pose={lerpPose(d.p[0], d.p[1], t)} props={d.props} muscles={musclesOf(id)} effort={effort} />
      {to !== null && trail && <Trail pts={trail} t={t} to={to} />}
    </Frame>
  )
}
