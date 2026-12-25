/** หุ่นสาธิตท่า: ระบุตำแหน่งสะโพก ไหล่ มือ เท้า แล้วคำนวณเข่ากับศอกให้เอง ความยาวแขนขาจึงคงที่ทุกท่า */

export type Pt = readonly [number, number]

export interface SidePose {
  view?: 'side'
  /** สะโพก */
  h: Pt
  /** ทิศของไหล่เมื่อมองจากสะโพก */
  s: Pt
  /** ข้อเท้าข้างใกล้และข้างไกล */
  f: Pt
  b?: Pt
  /** มือข้างใกล้และข้างไกล */
  a: Pt
  c?: Pt
  /** ทิศของศีรษะเทียบกับลำตัว หน่วยองศา */
  n?: number
  /** ความโค้งของหลัง ค่าลบคือโก่งขึ้น */
  arc?: number
  /** ทิศปลายเท้า 0 คือชี้ขวา 90 คือชี้ลง */
  ft?: number
  bt?: number
  /** กลับทิศงอเข่าหรือศอก */
  kf?: 1 | -1
  kb?: 1 | -1
  ea?: 1 | -1
  ec?: 1 | -1
}

export interface FrontPose {
  view: 'front'
  /** กึ่งกลางสะโพกและกึ่งกลางไหล่ */
  h: Pt
  s: Pt
  /** ข้อเท้าและมือ ซ้ายขวาตามภาพ */
  f: Pt
  b: Pt
  a: Pt
  c: Pt
  kf?: 1 | -1
  kb?: 1 | -1
  ea?: 1 | -1
  ec?: 1 | -1
}

export type Pose = SidePose | FrontPose

export const GROUND = 92
export const LEN = { torso: 27, neck: 9, upper: 13.5, fore: 13, thigh: 20, shin: 20, foot: 7 } as const
const FRONT = { shoulder: 8.5, hip: 4.5 } as const

export interface Skeleton {
  hip: Pt
  neck: Pt
  head: Pt
  /** near วาดทับ far */
  near: Limbs
  far: Limbs
  front: boolean
  arc: number
}
export interface Limbs {
  shoulder: Pt
  elbow: Pt
  hand: Pt
  hipJoint: Pt
  knee: Pt
  ankle: Pt
  toe: Pt
}

const rad = (d: number) => (d * Math.PI) / 180

/** จุดกลางของแขนขาสองท่อน คืนปลายจริงด้วยเพราะเป้าหมายอาจไกลเกินเอื้อม */
export function twoBone(from: Pt, to: Pt, l1: number, l2: number, side: number): { mid: Pt; end: Pt; reach: number } {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const raw = Math.hypot(dx, dy) || 0.001
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
  const ux = dx / raw
  const uy = dy / raw
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side
  return {
    mid: [from[0] + ux * along + uy * off, from[1] + uy * along - ux * off],
    end: [from[0] + ux * d, from[1] + uy * d],
    reach: raw / (l1 + l2),
  }
}

export function skeleton(p: Pose): Skeleton {
  const vx = p.s[0] - p.h[0]
  const vy = p.s[1] - p.h[1]
  const vl = Math.hypot(vx, vy) || 1
  const u: Pt = [vx / vl, vy / vl]
  const neck: Pt = [p.h[0] + u[0] * LEN.torso, p.h[1] + u[1] * LEN.torso]

  if (p.view === 'front') {
    const px: Pt = [-u[1], u[0]] // ไปทางขวาของภาพเมื่อยืนตรง
    const head: Pt = [neck[0] + u[0] * LEN.neck, neck[1] + u[1] * LEN.neck]
    const build = (sign: 1 | -1, foot: Pt, hand: Pt, k: number, e: number): Limbs => {
      const shoulder: Pt = [neck[0] + px[0] * FRONT.shoulder * sign, neck[1] + px[1] * FRONT.shoulder * sign + 1.5]
      const hipJoint: Pt = [p.h[0] + px[0] * FRONT.hip * sign, p.h[1] + px[1] * FRONT.hip * sign]
      const leg = twoBone(hipJoint, foot, LEN.thigh, LEN.shin, k)
      const arm = twoBone(shoulder, hand, LEN.upper, LEN.fore, e)
      return { shoulder, elbow: arm.mid, hand: arm.end, hipJoint, knee: leg.mid, ankle: leg.end, toe: [leg.end[0] + 3 * sign, leg.end[1] + 1.5] }
    }
    return {
      hip: p.h, neck, head, front: true, arc: 0,
      near: build(1, p.f, p.a, p.kf ?? 1, p.ea ?? 1),
      far: build(-1, p.b, p.c, p.kb ?? -1, p.ec ?? -1),
    }
  }

  const na = Math.atan2(u[1], u[0]) + rad(p.n ?? 0)
  const head: Pt = [neck[0] + Math.cos(na) * LEN.neck, neck[1] + Math.sin(na) * LEN.neck]
  const build = (foot: Pt, hand: Pt, k: number, e: number, toe: number): Limbs => {
    const leg = twoBone(p.h, foot, LEN.thigh, LEN.shin, k)
    const arm = twoBone(neck, hand, LEN.upper, LEN.fore, -e)
    return {
      shoulder: neck, elbow: arm.mid, hand: arm.end, hipJoint: p.h, knee: leg.mid, ankle: leg.end,
      toe: [leg.end[0] + Math.cos(rad(toe)) * LEN.foot, leg.end[1] + Math.sin(rad(toe)) * LEN.foot],
    }
  }
  return {
    hip: p.h, neck, head, front: false, arc: p.arc ?? 0,
    near: build(p.f, p.a, p.kf ?? 1, p.ea ?? 1, p.ft ?? 0),
    far: build(p.b ?? p.f, p.c ?? p.a, p.kb ?? p.kf ?? 1, p.ec ?? p.ea ?? 1, p.bt ?? p.ft ?? 0),
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixPt = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

/** ท่าระหว่างจุดเริ่มกับจุดจบ t อยู่ระหว่าง 0 ถึง 1 */
export function lerpPose(p: Pose, q: Pose, t: number): Pose {
  if (p.view === 'front' && q.view === 'front') {
    return {
      ...p,
      h: mixPt(p.h, q.h, t), s: mixPt(p.s, q.s, t), f: mixPt(p.f, q.f, t),
      b: mixPt(p.b, q.b, t), a: mixPt(p.a, q.a, t), c: mixPt(p.c, q.c, t),
    }
  }
  if (p.view === 'front' || q.view === 'front') return t < 0.5 ? p : q
  return {
    ...p,
    h: mixPt(p.h, q.h, t), s: mixPt(p.s, q.s, t), f: mixPt(p.f, q.f, t),
    b: mixPt(p.b ?? p.f, q.b ?? q.f, t), a: mixPt(p.a, q.a, t), c: mixPt(p.c ?? p.a, q.c ?? q.a, t),
    n: mix(p.n ?? 0, q.n ?? 0, t), arc: mix(p.arc ?? 0, q.arc ?? 0, t), ft: mix(p.ft ?? 0, q.ft ?? 0, t), bt: mix(p.bt ?? p.ft ?? 0, q.bt ?? q.ft ?? 0, t),
  }
}

const n1 = (v: number) => v.toFixed(1)

/** แคปซูลเรียวสองปลาย ใช้วาดแขนขาและลำตัวให้มีเนื้อ */
export function capsule(a: Pt, ra: number, b: Pt, rb: number): string {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (d <= Math.abs(ra - rb) + 0.01) {
    const [c, r] = ra > rb ? [a, ra] : [b, rb]
    return `M${n1(c[0] - r)} ${n1(c[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
  }
  const at = Math.atan2(b[1] - a[1], b[0] - a[0])
  const phi = Math.acos((ra - rb) / d)
  const on = (c: Pt, r: number, angle: number) => `${n1(c[0] + Math.cos(angle) * r)} ${n1(c[1] + Math.sin(angle) * r)}`
  const wide = ra > rb ? 1 : 0
  return `M${on(a, ra, at + phi)}L${on(b, rb, at + phi)}A${rb} ${rb} 0 ${1 - wide} 0 ${on(b, rb, at - phi)}L${on(a, ra, at - phi)}A${ra} ${ra} 0 ${wide} 0 ${on(a, ra, at + phi)}Z`
}

/** จุดบนเส้นจาก a ไป b แล้วเลื่อนออกด้านหน้าของร่างกาย */
export function along(a: Pt, b: Pt, t: number, out = 0): Pt {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = Math.hypot(dx, dy) || 1
  return [a[0] + dx * t + (dy / l) * out, a[1] + dy * t - (dx / l) * out]
}

const JOINTS: readonly ((k: Skeleton) => Pt)[] = [(k) => k.near.hand, (k) => k.near.ankle, (k) => k.near.knee, (k) => k.far.hand, (k) => k.far.ankle, (k) => k.hip, (k) => k.neck]

/** เส้นทางของข้อต่อที่ขยับมากที่สุดจากท่าเริ่มไปท่าจบ ใช้วาดเส้นนำสายตา คืน null ถ้าเป็นท่าค้าง */
export function leadPath(p: Pose, q: Pose): Pt[] | null {
  const a = skeleton(p)
  const b = skeleton(q)
  const moved = JOINTS.map((j) => Math.hypot(j(b)[0] - j(a)[0], j(b)[1] - j(a)[1]))
  const most = Math.max(...moved)
  if (most < 5) return null
  // เมื่อขยับพอกัน ให้ใช้มือหรือเท้าก่อนลำตัว
  const joint = JOINTS[moved.findIndex((m) => m >= most * 0.85)] ?? JOINTS[0]
  return joint ? Array.from({ length: 13 }, (_, i) => joint(skeleton(lerpPose(p, q, i / 12)))) : null
}
