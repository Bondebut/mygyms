import { stateSchema, type AppState } from '../domain/schema'

export const KEY = 'mygyms:v1'
export const BROKEN_KEY = 'mygyms:broken'

export const EMPTY: AppState = {
  v: 1,
  consentAt: null,
  profile: null,
  clearance: null,
  goal: null,
  shiftDays: 0,
  swaps: {},
  excluded: [],
  logs: [],
  measures: [],
  active: null,
  holdSince: null,
}

export type LoadStatus = 'ok' | 'empty' | 'broken' | 'unavailable'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** ที่เก็บที่อ่านได้ พื้นที่เต็มก็ยังต้องอ่านข้อมูลเดิมให้ได้ */
export function browserStorage(): Store | null {
  try {
    const s = globalThis.localStorage
    s.getItem(KEY)
    return s
  } catch {
    return null
  }
}

export function canWrite(store: Store | null): boolean {
  const probe = 'mygyms:probe'
  try {
    store?.setItem(probe, '1')
    store?.removeItem(probe)
    return store !== null
  } catch {
    return false
  }
}

/** ข้อมูลที่อ่านไม่ได้จะไม่ถูกทับ แต่ย้ายไปเก็บแยกไว้ และผู้ใช้ต้องคัดกรองใหม่ */
export function load(store: Store | null): { state: AppState; status: LoadStatus } {
  if (!store) return { state: EMPTY, status: 'unavailable' }
  const raw = store.getItem(KEY)
  if (raw === null) return { state: EMPTY, status: 'empty' }
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw))
    if (parsed.success) return { state: parsed.data, status: 'ok' }
  } catch {
    // ตกลงไปที่กรณีเสียด้านล่าง
  }
  try {
    store.setItem(BROKEN_KEY, raw)
    store.removeItem(KEY)
  } catch {
    // พื้นที่เต็มก็ยังเปิดแอปต่อได้
  }
  return { state: EMPTY, status: 'broken' }
}

export function save(store: Store | null, state: AppState): boolean {
  if (!store) return false
  try {
    store.setItem(KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function wipe(store: Store | null): void {
  store?.removeItem(KEY)
  store?.removeItem(BROKEN_KEY)
}

/** สำเนาของข้อมูลที่อ่านไม่ได้เป็นข้อมูลสุขภาพเหมือนกัน ผู้ใช้ต้องลบเองได้ */
export const dropBroken = (store: Store | null) => store?.removeItem(BROKEN_KEY)

// ───────── ไฟล์สำรอง ─────────

export const MAX_BACKUP_BYTES = 2_000_000

export const backupText = (state: AppState, now: string) => JSON.stringify({ app: 'mygyms', exportedAt: now, state }, null, 2)

export type ImportResult = { ok: true; state: AppState } | { ok: false; error: string }

/** ตรวจไฟล์สำรองทั้งก้อน ผ่านหมดหรือไม่รับเลย และไม่เชื่อใบอนุญาตจากแพทย์ที่มากับไฟล์ */
export function readBackup(text: string): ImportResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: 'ไฟล์ใหญ่เกิน 2 MB ไม่น่าใช่ไฟล์สำรองของแอปนี้' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'อ่านไฟล์ไม่ได้ เลือกไฟล์ .json ที่ส่งออกจากแอปนี้' }
  }
  if (typeof data !== 'object' || data === null || !('app' in data) || data.app !== 'mygyms' || !('state' in data)) {
    return { ok: false, error: 'ไฟล์นี้ไม่ได้มาจาก MyGyms' }
  }
  const parsed = stateSchema.safeParse(data.state)
  if (!parsed.success) return { ok: false, error: 'ข้อมูลในไฟล์ไม่ครบหรือถูกแก้ไข จึงไม่นำเข้า ข้อมูลเดิมของคุณยังอยู่ครบ' }
  const s = parsed.data
  const dates = [s.consentAt, s.holdSince, s.goal?.startOn, s.profile?.health.answeredOn, ...s.logs.map((l) => l.startedAt), ...s.measures.map((m) => m.on)]
  if (dates.some((d) => d && !/^20\d\d-/.test(d))) return { ok: false, error: 'วันที่ในไฟล์ผิดปกติ จึงไม่นำเข้า ข้อมูลเดิมของคุณยังอยู่ครบ' }
  return { ok: true, state: { ...s, clearance: null, active: null } }
}

/** การพักแผนเพราะมีอาการ และท่าที่ตัดออกเพราะเจ็บ ต้องไม่หายไปด้วยการนำเข้าไฟล์เก่า */
export function mergeBackup(current: AppState, incoming: AppState): AppState {
  const holdSince = [current.holdSince, incoming.holdSince].filter((d) => d !== null).sort().at(-1) ?? null
  return { ...incoming, consentAt: current.consentAt, holdSince, excluded: [...new Set([...current.excluded, ...incoming.excluded])] }
}
