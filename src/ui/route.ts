import { useSyncExternalStore } from 'react'

export const ROUTES = ['today', 'plan', 'progress', 'me', 'session', 'assess', 'result', 'goal', 'templates'] as const
export type Route = (typeof ROUTES)[number]

/** ที่อยู่หน้าเป็น #ชื่อหน้า หรือ #ชื่อหน้า/ค่า */
const parse = (hash: string): { name: Route; arg: string } => {
  const [name = '', arg = ''] = hash.slice(1).split('/')
  return { name: (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'today', arg }
}
const subscribe = (l: () => void) => {
  addEventListener('hashchange', l)
  return () => removeEventListener('hashchange', l)
}
export const useRoute = () => parse(useSyncExternalStore(subscribe, () => location.hash))
export const go = (name: Route, arg?: string | number) => {
  location.hash = arg === undefined ? name : `${name}/${arg}`
}
