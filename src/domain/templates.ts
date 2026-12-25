import type { Focus } from './plan'
import type { Goal, GoalType, Modality, Setup } from './schema'
import type { Equipment, Level, Pattern } from './types'

/**
 * แผนสำเร็จรูป กำหนดว่าแต่ละวันฝึกอะไรและใช้ท่าไหนก่อน
 * ส่วนจำนวนเซ็ต ครั้ง ความหนัก และการตัดท่าที่ไม่เหมาะ ยังมาจากกฎชุดเดียวกับแผนที่แอปจัดให้ (ดู plan.ts)
 */

/** กลุ่มท่า ตามด้วยท่าที่อยากใช้เรียงจากตัวเลือกแรก ถ้าใช้ไม่ได้สักท่าแอปจะเลือกท่าอื่นในกลุ่มเดียวกันให้ */
export type Slot = readonly [Pattern, string, ...string[]]

export interface TemplateDay {
  focus: Focus
  /** ชื่อของวัน ใช้แยกวันที่ฝึกส่วนเดียวกันแต่คนละท่า */
  name: string
  moves: readonly Slot[]
  /** สัดส่วนเวลาที่แบ่งให้คาร์ดิโอในวันฝึกกล้ามเนื้อ */
  cardio?: number
}

export interface PlanTemplate {
  id: string
  name: string
  about: string
  /** ผู้ที่เหมาะกับแผนนี้ */
  fits: string
  goal: GoalType
  weeks: Goal['weeks']
  minutes: Setup['minutes']
  place: 'home' | 'gym'
  /** อุปกรณ์ที่ต้องมีเพื่อให้ได้ท่าตามที่ออกแบบไว้ */
  needs: readonly Equipment[]
  /** พื้นฐานการฝึกกล้ามเนื้อขั้นต่ำ */
  level: Level
  modality?: Modality
  /** วันที่แนะนำ 0 คือวันอาทิตย์ */
  suggested: readonly number[]
  days: readonly TemplateDay[]
}

const SQUAT: Slot = ['squat', 'bodyweight-squat', 'sit-to-stand']
const PUSH: Slot = ['push-h', 'incline-pushup', 'wall-pushup']
const BRIDGE: Slot = ['hinge', 'glute-bridge', 'hip-hinge']
const HINGE: Slot = ['hinge', 'hip-hinge']
const BUG: Slot = ['core-front', 'dead-bug', 'standing-knee-raise']
const DOG: Slot = ['core-front', 'bird-dog', 'incline-plank', 'standing-knee-raise']
const CALF: Slot = ['calf', 'calf-raise']
const GOBLET: Slot = ['squat', 'goblet-squat', 'bodyweight-squat', 'sit-to-stand']
const ROW: Slot = ['pull-h', 'one-arm-row', 'wall-slide']
const CURL: Slot = ['arm-front', 'biceps-curl']

export const TEMPLATES: readonly PlanTemplate[] = [
  {
    id: 'home-start',
    name: 'เริ่มต้นที่บ้าน',
    about: 'ฝึกทั้งตัวด้วยน้ำหนักตัว เรียนรู้ท่าพื้นฐานให้มั่นใจก่อน',
    fits: 'ไม่เคยฝึก หรือหยุดไปนาน',
    goal: 'health', weeks: 8, minutes: 30, place: 'home', needs: [], level: 1, suggested: [2, 5],
    days: [
      { focus: 'full', name: 'ทั้งตัว 1', cardio: 0.25, moves: [SQUAT, PUSH, BRIDGE, ['pull-h', 'wall-slide', 'prone-w'], BUG, CALF] },
      { focus: 'full', name: 'ทั้งตัว 2', cardio: 0.25, moves: [HINGE, ['push-h', 'knee-pushup', 'wall-pushup'], ['squat', 'sit-to-stand'], ['pull-h', 'prone-w', 'wall-slide'], DOG, ['hip', 'hip-abduction', 'clamshell']] },
    ],
  },
  {
    id: 'daily-20',
    name: 'วันละ 20 นาที',
    about: 'ช่วงบนสลับช่วงล่าง ครั้งละไม่กี่ท่า จบได้ก่อนไปทำงาน',
    fits: 'เวลาน้อย แต่ฝึกได้หลายวัน',
    goal: 'health', weeks: 8, minutes: 20, place: 'home', needs: [], level: 1, suggested: [1, 2, 4, 5],
    days: [
      { focus: 'upper', name: 'ช่วงบน 1', moves: [PUSH, ['pull-h', 'wall-slide', 'prone-w'], BUG] },
      { focus: 'lower', name: 'ช่วงล่าง 1', moves: [SQUAT, BRIDGE, CALF] },
      { focus: 'upper', name: 'ช่วงบน 2', moves: [['push-h', 'knee-pushup', 'wall-pushup'], ['pull-h', 'prone-w', 'wall-slide'], DOG] },
      { focus: 'lower', name: 'ช่วงล่าง 2', moves: [HINGE, ['squat', 'sit-to-stand'], ['hip', 'hip-abduction', 'clamshell']] },
    ],
  },
  {
    id: 'band-3',
    name: 'ยางยืดเส้นเดียว',
    about: 'ดึง ดัน และเกร็งแกนกลางด้วยยางยืด พกไปฝึกที่ไหนก็ได้',
    fits: 'เดินทางบ่อย หรือมีที่ฝึกน้อย',
    goal: 'health', weeks: 12, minutes: 30, place: 'home', needs: ['band'], level: 1, suggested: [1, 3, 5],
    days: [
      { focus: 'full', name: 'ทั้งตัว 1', moves: [['pull-h', 'band-row', 'wall-slide'], SQUAT, ['push-h', 'band-chest-press', 'incline-pushup', 'wall-pushup'], BRIDGE, ['core-side', 'pallof-press', 'side-plank-knee']] },
      { focus: 'full', name: 'ทั้งตัว 2', moves: [['pull-v', 'band-pulldown'], HINGE, ['push-v', 'band-shoulder-press', 'lateral-raise'], ['lunge', 'split-squat', 'sit-to-stand'], BUG] },
      { focus: 'full', name: 'ทั้งตัว 3', moves: [['squat', 'bodyweight-squat', 'sit-to-stand'], ['pull-v', 'face-pull'], ['push-h', 'band-chest-press', 'wall-pushup'], CURL, ['arm-back', 'triceps-pressdown']] },
    ],
  },
  {
    id: 'lose-4',
    name: 'ลดน้ำหนัก 4 วัน',
    about: 'ฝึกกล้ามเนื้อสลับคาร์ดิโอ ใช้ของในบ้านเป็นน้ำหนักได้',
    fits: 'อยากลดไขมันและรักษากล้ามเนื้อไว้',
    goal: 'lose', weeks: 12, minutes: 45, place: 'home', needs: ['household'], level: 1, suggested: [1, 2, 4, 6],
    days: [
      { focus: 'full', name: 'ทั้งตัว 1', cardio: 0.3, moves: [GOBLET, ['push-h', 'db-floor-press', 'incline-pushup', 'wall-pushup'], ROW, ['hinge', 'weighted-hinge', 'db-rdl', 'glute-bridge', 'hip-hinge'], BUG] },
      { focus: 'cardio', name: 'คาร์ดิโอ', moves: [] },
      { focus: 'full', name: 'ทั้งตัว 2', cardio: 0.3, moves: [['hinge', 'glute-bridge', 'hip-hinge'], ROW, ['push-v', 'db-shoulder-press', 'lateral-raise'], ['lunge', 'split-squat', 'sit-to-stand'], ['core-side', 'side-plank-knee', 'suitcase-hold']] },
      { focus: 'cardio', name: 'คาร์ดิโอ', moves: [] },
    ],
  },
  {
    id: 'walk-run',
    name: 'จากเดินสู่วิ่งเหยาะ',
    about: 'เดินเร็วให้ชินก่อน แล้วค่อยสลับวิ่งช่วงสั้นๆ พร้อมฝึกขาหนึ่งวัน',
    fits: 'อยากวิ่ง แต่ยังไม่เคยวิ่งต่อเนื่อง',
    goal: 'cardio', weeks: 12, minutes: 30, place: 'home', needs: [], level: 1, modality: 'jog', suggested: [2, 4, 6],
    days: [
      { focus: 'cardio', name: 'เดินหรือวิ่ง 1', moves: [] },
      { focus: 'full', name: 'ขาและแกนกลาง', moves: [SQUAT, CALF, BRIDGE, ['hip', 'hip-abduction', 'clamshell'], DOG] },
      { focus: 'cardio', name: 'เดินหรือวิ่ง 2', moves: [] },
    ],
  },
  {
    id: 'balance-3',
    name: 'ทรงตัวดี ขามั่นคง',
    about: 'ฝึกทรงตัว ลุกนั่ง และยืดเหยียด โดยมีเก้าอี้หรือผนังให้จับ',
    fits: 'ผู้สูงอายุ หรือรู้สึกว่ายืนไม่มั่นคง',
    goal: 'mobility', weeks: 8, minutes: 30, place: 'home', needs: [], level: 1, suggested: [1, 3, 5],
    days: [
      { focus: 'full', name: 'ขาและทรงตัว 1', moves: [['squat', 'sit-to-stand'], ['push-h', 'wall-pushup'], CALF, ['pull-h', 'wall-slide']] },
      { focus: 'mobility', name: 'ทรงตัวและยืดเหยียด', moves: [] },
      { focus: 'full', name: 'ขาและทรงตัว 2', moves: [HINGE, ['hip', 'hip-abduction'], ['pull-h', 'wall-slide'], ['core-front', 'standing-knee-raise']] },
    ],
  },
  {
    id: 'dumbbell-3',
    name: 'ดัมเบลทั้งตัว 3 วัน',
    about: 'ท่าหลักครบทุกส่วนในทุกครั้ง กล้ามเนื้อแต่ละมัดได้ฝึกสัปดาห์ละหลายรอบ',
    fits: 'มีดัมเบลหนึ่งคู่ อยากเพิ่มกล้ามเนื้อ',
    goal: 'muscle', weeks: 12, minutes: 45, place: 'home', needs: ['dumbbell'], level: 1, suggested: [1, 3, 5],
    days: [
      { focus: 'full', name: 'ทั้งตัว 1', moves: [GOBLET, ['push-h', 'db-floor-press', 'incline-pushup', 'wall-pushup'], ROW, ['hinge', 'db-rdl', 'glute-bridge', 'hip-hinge'], BUG, CURL] },
      { focus: 'full', name: 'ทั้งตัว 2', moves: [['hinge', 'db-rdl', 'glute-bridge', 'hip-hinge'], ['push-v', 'db-shoulder-press', 'lateral-raise'], ROW, ['lunge', 'split-squat', 'bodyweight-squat', 'sit-to-stand'], ['arm-back', 'triceps-kickback'], ['core-side', 'side-plank-knee']] },
      { focus: 'full', name: 'ทั้งตัว 3', moves: [GOBLET, ROW, ['push-h', 'pushup', 'knee-pushup', 'incline-pushup'], ['push-v', 'lateral-raise'], ['hip', 'hip-abduction'], CALF] },
    ],
  },
  {
    id: 'gym-start',
    name: 'เข้ายิมครั้งแรก',
    about: 'ใช้เครื่องที่ปรับน้ำหนักง่ายและคุมท่าให้ แทรกคาร์ดิโอหนึ่งวัน',
    fits: 'เพิ่งสมัครยิม ยังไม่รู้จะเริ่มเครื่องไหน',
    goal: 'health', weeks: 8, minutes: 45, place: 'gym', needs: ['machine'], level: 1, suggested: [1, 3, 5],
    days: [
      { focus: 'full', name: 'ทั้งตัวด้วยเครื่อง 1', cardio: 0.2, moves: [['squat', 'leg-press', 'bodyweight-squat', 'sit-to-stand'], ['push-h', 'chest-press-machine', 'incline-pushup', 'wall-pushup'], ['pull-h', 'cable-row', 'band-row', 'wall-slide'], ['hinge', 'leg-curl', 'glute-bridge', 'hip-hinge'], ['core-side', 'pallof-press', 'side-plank-knee']] },
      { focus: 'cardio', name: 'คาร์ดิโอ', moves: [] },
      { focus: 'full', name: 'ทั้งตัวด้วยเครื่อง 2', cardio: 0.2, moves: [['pull-v', 'lat-pulldown', 'band-pulldown'], ['squat', 'leg-press', 'bodyweight-squat', 'sit-to-stand'], ['push-v', 'shoulder-press-machine', 'lateral-raise'], ['hinge', 'leg-curl', 'glute-bridge', 'hip-hinge'], BUG] },
    ],
  },
  {
    id: 'upper-lower-4',
    name: 'ช่วงบนสลับช่วงล่าง 4 วัน',
    about: 'แต่ละส่วนได้ฝึกสัปดาห์ละสองครั้ง มีเวลาให้ท่าเสริมมากขึ้น',
    fits: 'ฝึกมาบ้างแล้ว อยากเพิ่มกล้ามเนื้อ',
    goal: 'muscle', weeks: 12, minutes: 60, place: 'gym', needs: ['machine', 'dumbbell', 'bench'], level: 2, suggested: [1, 2, 4, 5],
    days: [
      { focus: 'upper', name: 'ช่วงบน 1', moves: [['push-h', 'db-bench-press', 'db-floor-press', 'chest-press-machine', 'pushup'], ['pull-h', 'cable-row', 'one-arm-row', 'band-row'], ['push-v', 'db-shoulder-press', 'shoulder-press-machine', 'band-shoulder-press'], ['pull-v', 'lat-pulldown', 'band-pulldown'], CURL, ['arm-back', 'triceps-pressdown', 'triceps-kickback']] },
      { focus: 'lower', name: 'ช่วงล่าง 1', moves: [['squat', 'leg-press', 'goblet-squat', 'bodyweight-squat'], ['hinge', 'db-rdl', 'weighted-hinge', 'glute-bridge'], ['lunge', 'split-squat'], CALF, ['core-front', 'plank', 'incline-plank', 'dead-bug']] },
      { focus: 'upper', name: 'ช่วงบน 2', moves: [['pull-v', 'lat-pulldown', 'band-pulldown'], ['push-h', 'chest-press-machine', 'pushup', 'db-floor-press'], ['pull-h', 'one-arm-row', 'cable-row', 'band-row'], ['push-v', 'lateral-raise'], ['arm-back', 'triceps-kickback', 'triceps-pressdown'], CURL] },
      { focus: 'lower', name: 'ช่วงล่าง 2', moves: [['hip', 'hip-thrust', 'glute-bridge', 'hip-abduction'], ['squat', 'goblet-squat', 'leg-press', 'bodyweight-squat'], ['hinge', 'leg-curl', 'single-leg-bridge', 'glute-bridge'], CALF, ['core-side', 'pallof-press', 'side-plank-knee']] },
    ],
  },
  {
    id: 'barbell-3',
    name: 'บาร์เบลท่าหลัก 3 วัน',
    about: 'สควอท เบนช์เพรส และเดดลิฟต์ จำนวนครั้งน้อย พักนาน',
    fits: 'ใช้บาร์เบลเป็นแล้ว อยากยกได้หนักขึ้น',
    goal: 'strength', weeks: 12, minutes: 60, place: 'gym', needs: ['barbell', 'bench', 'dumbbell', 'machine'], level: 3, suggested: [1, 3, 5],
    days: [
      { focus: 'full', name: 'สควอทและเบนช์', moves: [['squat', 'barbell-back-squat', 'leg-press', 'goblet-squat'], ['push-h', 'barbell-bench-press', 'db-bench-press', 'chest-press-machine'], ['pull-h', 'barbell-row', 'cable-row', 'one-arm-row'], ['core-front', 'plank', 'dead-bug']] },
      { focus: 'full', name: 'เดดลิฟต์และดันเหนือหัว', moves: [['hinge', 'barbell-deadlift', 'barbell-rdl', 'db-rdl'], ['push-v', 'barbell-press', 'db-shoulder-press', 'shoulder-press-machine'], ['pull-v', 'lat-pulldown', 'band-pulldown'], ['core-side', 'side-plank', 'side-plank-knee']] },
      { focus: 'full', name: 'สควอทและดึง', moves: [['squat', 'barbell-back-squat', 'leg-press', 'goblet-squat'], ['pull-v', 'lat-pulldown', 'pullup', 'band-pulldown'], ['push-h', 'db-bench-press', 'chest-press-machine', 'pushup'], ['hinge', 'leg-curl', 'single-leg-bridge']] },
    ],
  },
  {
    id: 'push-pull-legs',
    name: 'ดัน ดึง ขา 6 วัน',
    about: 'แยกวันดัน วันดึง และวันขา วนสองรอบต่อสัปดาห์ เหลือวันพักหนึ่งวัน',
    fits: 'ฝึกสม่ำเสมอเกิน 6 เดือน และฟื้นตัวทัน',
    goal: 'muscle', weeks: 12, minutes: 60, place: 'gym', needs: ['machine', 'dumbbell', 'barbell', 'bench', 'pullupBar'], level: 3, suggested: [1, 2, 3, 4, 5, 6],
    days: [
      { focus: 'push', name: 'ดัน 1', moves: [['push-h', 'barbell-bench-press', 'db-bench-press', 'chest-press-machine', 'pushup'], ['push-v', 'db-shoulder-press', 'shoulder-press-machine', 'band-shoulder-press'], ['push-h', 'chest-press-machine', 'pushup', 'db-floor-press'], ['push-v', 'lateral-raise'], ['arm-back', 'triceps-pressdown', 'triceps-kickback']] },
      { focus: 'pull', name: 'ดึง 1', moves: [['pull-v', 'lat-pulldown', 'pullup', 'band-pulldown'], ['pull-h', 'barbell-row', 'cable-row', 'band-row'], ['pull-h', 'one-arm-row', 'cable-row'], CURL, ['core-front', 'plank', 'dead-bug']] },
      { focus: 'lower', name: 'ขา 1', moves: [['squat', 'barbell-back-squat', 'leg-press', 'goblet-squat'], ['hinge', 'db-rdl', 'barbell-rdl', 'glute-bridge'], ['lunge', 'split-squat'], ['hinge', 'leg-curl', 'single-leg-bridge'], CALF] },
      { focus: 'push', name: 'ดัน 2', moves: [['push-v', 'db-shoulder-press', 'shoulder-press-machine', 'band-shoulder-press'], ['push-h', 'db-bench-press', 'chest-press-machine', 'pushup'], ['push-h', 'pushup', 'chest-press-machine'], ['push-v', 'lateral-raise'], ['arm-back', 'triceps-kickback', 'triceps-pressdown']] },
      { focus: 'pull', name: 'ดึง 2', moves: [['pull-h', 'cable-row', 'one-arm-row', 'band-row'], ['pull-v', 'pullup', 'lat-pulldown', 'band-pulldown'], ['pull-h', 'one-arm-row', 'barbell-row'], CURL, ['core-side', 'pallof-press', 'side-plank']] },
      { focus: 'lower', name: 'ขา 2', moves: [['hinge', 'barbell-rdl', 'db-rdl', 'glute-bridge'], ['squat', 'leg-press', 'goblet-squat', 'bodyweight-squat'], ['hip', 'hip-thrust', 'glute-bridge', 'hip-abduction'], ['hinge', 'leg-curl', 'single-leg-bridge'], ['calf', 'single-leg-calf-raise', 'calf-raise']] },
    ],
  },
]

export const TEMPLATE_BY_ID: ReadonlyMap<string, PlanTemplate> = new Map(TEMPLATES.map((t) => [t.id, t]))
