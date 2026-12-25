import { useSyncExternalStore } from 'react'
import type { AppState } from '../domain/schema'
import { KEY, browserStorage, canWrite, dropBroken, load, save, wipe, EMPTY, type LoadStatus } from './storage'

const store = browserStorage()
const first = load(store)

let state: AppState = first.state
let saved = canWrite(store)
export const loadStatus: LoadStatus = first.status

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const getState = () => state

export function update(fn: (s: AppState) => AppState): void {
  state = fn(state)
  saved = save(store, state)
  emit()
}

export const deleteBrokenCopy = () => dropBroken(store)

export function resetAll(): void {
  wipe(store)
  state = EMPTY
  emit()
}

// เปิดสองแท็บพร้อมกัน ให้แท็บที่ไม่ได้แก้ตามข้อมูลล่าสุด
globalThis.addEventListener?.('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return
  state = load(store).state
  emit()
})

export const useAppState = () => useSyncExternalStore(subscribe, getState)
/** false เมื่อบันทึกลงเครื่องไม่ได้ เช่น พื้นที่เต็มหรือเปิดแบบส่วนตัว */
export const useSaved = () => useSyncExternalStore(subscribe, () => saved)

/** ขอให้เบราว์เซอร์ไม่ลบข้อมูลเองเมื่อพื้นที่เหลือน้อย */
export function askToPersist(): void {
  void navigator.storage?.persist?.().catch(() => false)
}
