import { useEffect, useState } from 'react'

/** ลงทะเบียน service worker และบอกเมื่อมีรุ่นใหม่รอติดตั้ง */
export function useUpdate(): (() => void) | null {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    if (__SINGLE_FILE__ || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let gone = false
    const hadOne = navigator.serviceWorker.controller !== null
    navigator.serviceWorker.register('./sw.js').then(
      (reg) => {
        if (gone) return
        if (reg.waiting && hadOne) setWaiting(reg.waiting)
        reg.addEventListener('updatefound', () => {
          const next = reg.installing
          next?.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) setWaiting(next)
          })
        })
      },
      () => undefined,
    )
    return () => {
      gone = true
    }
  }, [])
  if (!waiting) return null
  return () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage('SKIP_WAITING')
  }
}
