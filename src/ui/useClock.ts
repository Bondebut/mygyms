import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * นาฬิกาจับเวลาที่เดินตามเวลาจริง สลับไปแอปอื่นแล้วกลับมาเวลาก็ยังตรง
 * คืนค่าเป็นวินาทีที่ผ่านไป
 */
export function useClock(autoStart = false) {
  const [running, setRunning] = useState(autoStart)
  const [elapsed, setElapsed] = useState(0)
  const base = useRef(0)
  const from = useRef(0)

  useEffect(() => {
    if (!running) return
    from.current = Date.now()
    const tick = () => setElapsed(base.current + (Date.now() - from.current) / 1000)
    const t = setInterval(tick, 250)
    return () => {
      clearInterval(t)
      base.current += (Date.now() - from.current) / 1000
    }
  }, [running])

  const reset = useCallback((run: boolean) => {
    base.current = 0
    from.current = Date.now()
    setElapsed(0)
    setRunning(run)
  }, [])

  return { running, elapsed, start: () => setRunning(true), pause: () => setRunning(false), reset }
}

export const buzz = () => {
  navigator.vibrate?.(200)
}

/** กันหน้าจอดับระหว่างฝึก ถ้าอุปกรณ์รองรับ */
export function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const take = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (gone) void l.release()
          else lock = l
        },
        () => undefined,
      )
    }
    take()
    document.addEventListener('visibilitychange', take)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', take)
      void lock?.release()
    }
  }, [on])
}
