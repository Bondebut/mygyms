import { EXERCISE_BY_ID } from '../../domain/exercises'

/**
 * จังหวะที่อนิเมชันใช้นำท่า
 * หนึ่งครั้งใช้ 4 วินาทีเท่ากับที่แผนใช้คิดเวลา ช่วงออกแรงสั้นกว่าช่วงผ่อน และหายใจออกตอนออกแรง
 */

export interface Beat {
  /** ปลายทางของช่วงนี้ 0 คือท่าเริ่ม 1 คือท่าจบ */
  to: 0 | 1
  say: string
  sec: number
  breath: 'in' | 'out'
}
export type Guide = { kind: 'move'; beats: readonly [Beat, Beat] } | { kind: 'hold'; say: string }

const EFFORT = 1.6
const EASE = 2.4
/** ออกแรงขาไป แล้วผ่อนกลับ */
const push = (go: string, back: string): Guide => ({ kind: 'move', beats: [{ to: 1, say: go, sec: EFFORT, breath: 'out' }, { to: 0, say: back, sec: EASE, breath: 'in' }] })
/** ผ่อนลงก่อน แล้วออกแรงกลับ */
const lower = (go: string, back: string): Guide => ({ kind: 'move', beats: [{ to: 1, say: go, sec: EASE, breath: 'in' }, { to: 0, say: back, sec: EFFORT, breath: 'out' }] })
/** เคลื่อนไหวต่อเนื่องสองข้างเท่ากัน */
const sway = (go: string, back: string, sec: number): Guide => ({ kind: 'move', beats: [{ to: 1, say: go, sec, breath: 'in' }, { to: 0, say: back, sec, breath: 'out' }] })
const hold = (say: string): Guide => ({ kind: 'hold', say })

const SQUAT = lower('ย่อลงช้าๆ', 'ลุกขึ้นยืน')
const HINGE = lower('ดันสะโพกไปข้างหลัง', 'ดันสะโพกกลับมายืน')
const BRIDGE = push('ยกสะโพกขึ้น', 'ลดลงช้าๆ')
const LIFT = push('ยืนขึ้น', 'วางลงช้าๆ')
const PUSHUP = lower('ลดอกลงช้าๆ', 'ดันตัวขึ้น')
const OUT = push('ดันออก', 'ผ่อนกลับช้าๆ')
const UP = push('ดันขึ้น', 'ลดลงช้าๆ')
const ROW = push('ดึงเข้าหาตัว', 'ผ่อนกลับช้าๆ')
const ROW_UP = push('ดึงศอกขึ้น', 'ลดลงช้าๆ')
const DOWN = push('ดึงลง', 'ผ่อนขึ้นช้าๆ')
const PULLUP = push('ดึงตัวขึ้น', 'ลดตัวลงช้าๆ')
const CALF = push('เขย่งขึ้น', 'ลดส้นเท้าลงช้าๆ')
const STILL = hold('ค้างท่านี้ไว้')
const STRETCH = hold('ค้างไว้เท่าที่ตึงพอดี')

const GUIDES: Readonly<Record<string, Guide>> = {
  'sit-to-stand': push('ลุกขึ้นยืน', 'ย่อลงนั่งช้าๆ'),
  'bodyweight-squat': SQUAT,
  'goblet-squat': SQUAT,
  'barbell-back-squat': SQUAT,
  'leg-press': push('ดันออก', 'งอเข่ากลับช้าๆ'),
  'step-up': push('ดันตัวขึ้น', 'หย่อนขาลงช้าๆ'),
  'split-squat': lower('ย่อลงตรงๆ', 'ดันตัวขึ้น'),
  'reverse-lunge': lower('ก้าวถอยแล้วย่อลง', 'ดันกลับมายืน'),
  'bulgarian-split-squat': lower('ย่อลงตรงๆ', 'ดันตัวขึ้น'),
  'hip-hinge': HINGE,
  'easy-hinge': HINGE,
  'db-rdl': HINGE,
  'barbell-rdl': HINGE,
  'glute-bridge': BRIDGE,
  'single-leg-bridge': BRIDGE,
  'hip-thrust': BRIDGE,
  'weighted-hinge': LIFT,
  'barbell-deadlift': LIFT,
  'leg-curl': push('งอเข่าเข้า', 'ผ่อนกลับช้าๆ'),
  'hip-abduction': push('กางขาออก', 'หุบกลับช้าๆ'),
  clamshell: push('เปิดเข่าขึ้น', 'หุบกลับช้าๆ'),
  'wall-pushup': lower('พับศอกเข้าหาผนัง', 'ดันตัวออก'),
  'incline-pushup': PUSHUP,
  'knee-pushup': PUSHUP,
  pushup: PUSHUP,
  'band-chest-press': OUT,
  'chest-press-machine': OUT,
  'db-floor-press': UP,
  'db-bench-press': UP,
  'barbell-bench-press': UP,
  'lateral-raise': push('กางแขนขึ้น', 'ลดลงช้าๆ'),
  'db-shoulder-press': UP,
  'band-shoulder-press': UP,
  'shoulder-press-machine': UP,
  'barbell-press': UP,
  'prone-w': push('ยกแขนขึ้น', 'ลดลงช้าๆ'),
  'wall-slide': push('เลื่อนแขนขึ้น', 'เลื่อนลงช้าๆ'),
  'band-row': ROW,
  'cable-row': ROW,
  'one-arm-row': ROW_UP,
  'barbell-row': ROW_UP,
  'band-pulldown': DOWN,
  'lat-pulldown': DOWN,
  'assisted-pullup': PULLUP,
  pullup: PULLUP,
  'face-pull': push('ดึงเข้าหาหน้าผาก', 'ผ่อนกลับช้าๆ'),
  'biceps-curl': push('งอศอกยกขึ้น', 'ลดลงช้าๆ'),
  'triceps-pressdown': push('กดลง', 'ผ่อนขึ้นช้าๆ'),
  'triceps-kickback': push('เหยียดศอกไปหลัง', 'งอกลับช้าๆ'),
  'dead-bug': push('เหยียดแขนและขาออก', 'ดึงกลับช้าๆ'),
  'bird-dog': push('เหยียดแขนและขา', 'ดึงกลับช้าๆ'),
  'standing-knee-raise': push('ยกเข่าขึ้น', 'วางลงช้าๆ'),
  'pallof-press': push('ดันมือออก', 'ดึงกลับช้าๆ'),
  'calf-raise': CALF,
  'single-leg-calf-raise': CALF,
  'half-squat': lower('ย่อครึ่งทาง', 'ลุกขึ้นยืน'),
  'cat-cow': sway('แอ่นหลังเบาๆ', 'โก่งหลังขึ้น', 3),
  march: sway('ยกเข่าข้างหนึ่ง', 'สลับอีกข้าง', 0.8),
  'arm-circles': sway('หมุนแขนขึ้น', 'หมุนแขนลง', 1),
  'weight-shift': sway('ถ่ายน้ำหนักไปข้างหนึ่ง', 'กลับมาอีกข้าง', 2.5),
  'heel-toe-walk': sway('ก้าวให้ส้นชิดปลายเท้า', 'ก้าวอีกข้าง', 1.6),
  'suitcase-hold': sway('ก้าวช้าๆ ลำตัวตรง', 'ก้าวอีกข้าง', 1.2),
  'incline-plank': STILL,
  plank: STILL,
  'side-plank-knee': STILL,
  'side-plank': STILL,
  'tandem-stand': STILL,
  'single-leg-stand': STILL,
  'calf-stretch': STRETCH,
  'hamstring-stretch': STRETCH,
  'hip-flexor-stretch': STRETCH,
  'chest-stretch': STRETCH,
  'shoulder-stretch': STRETCH,
  'childs-pose': STRETCH,
}

export const guideOf = (id: string): Guide => GUIDES[id] ?? (EXERCISE_BY_ID.get(id)?.mode === 'time' ? STILL : UP)

/** วินาทีต่อหนึ่งครั้ง */
export const repSeconds = (g: Guide) => (g.kind === 'move' ? g.beats[0].sec + g.beats[1].sec : 8)

export interface Moment {
  /** ตำแหน่งระหว่างท่าเริ่มกับท่าจบ */
  t: number
  /** ช่วงที่เท่าไรของครั้งนี้ */
  beat: 0 | 1
  say: string
  breath: 'in' | 'out'
  /** ช่วงนี้ผ่านไปแล้วเท่าไร 0 ถึง 1 */
  part: number
  /** ทำครบไปแล้วกี่ครั้ง */
  reps: number
}

const smooth = (x: number) => x * x * (3 - 2 * x)
/** ท่าค้างใช้เวลาเข้าท่าเท่านี้ */
const ENTER = 1.8

/** อนิเมชันอยู่ตรงไหนเมื่อเวลาผ่านไป sec วินาที */
export function momentAt(g: Guide, sec: number): Moment {
  if (g.kind === 'hold') {
    const half = sec % 8 < 4
    // เข้าท่าแล้วขยับตามลมหายใจเล็กน้อย
    const t = sec < ENTER ? smooth(sec / ENTER) : 1 - 0.05 * (1 - Math.cos(((sec - ENTER) / 4) * Math.PI)) * 0.5
    return { t, beat: half ? 0 : 1, say: sec < ENTER ? 'เข้าท่าช้าๆ' : g.say, breath: half ? 'in' : 'out', part: (sec % 4) / 4, reps: 0 }
  }
  const [a, b] = g.beats
  const whole = a.sec + b.sec
  const reps = Math.floor(sec / whole)
  const at = sec - reps * whole
  const first = at < a.sec
  const beat = first ? a : b
  const part = Math.min(1, first ? at / a.sec : (at - a.sec) / b.sec)
  // ถึงปลายทางก่อนหมดช่วงเล็กน้อย ให้เห็นท่าที่ถูกชัดๆ
  const x = smooth(Math.min(1, part / 0.85))
  return { t: beat.to === 1 ? x : 1 - x, beat: first ? 0 : 1, say: beat.say, breath: beat.breath, part, reps }
}
