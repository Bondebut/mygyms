import { useEffect, useState } from 'react'

export interface ClockState {
  /** วินาทีที่สะสมไว้ก่อนหยุดชั่วคราว */
  done: number
  /** เวลาที่เริ่มเดินรอบนี้ null คือหยุดอยู่ */
  since: number | null
}

/**
 * นาฬิกาจับเวลาที่เดินตามเวลาจริง สลับไปแอปอื่นแล้วกลับมาเวลาก็ยังตรง
 * ถ้าส่ง `saved` กับ `onChange` มา จะเดินต่อจากเดิมได้แม้โหลดหน้าใหม่
 */
export function useClock({ autoStart = false, saved, onChange }: { autoStart?: boolean; saved?: ClockState | undefined; onChange?: (c: ClockState) => void } = {}) {
  const [clock, setClock] = useState<ClockState>(() => saved ?? { done: 0, since: autoStart ? Date.now() : null })
  const [now, setNow] = useState(() => Date.now())
  const running = clock.since !== null

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [running])

  const at = (time: number) => clock.done + (clock.since === null ? 0 : Math.max(0, (time - clock.since) / 1000))
  const change = (next: ClockState) => {
    setNow(Date.now())
    setClock(next)
    onChange?.(next)
  }
  return {
    running,
    elapsed: at(now),
    start: () => {
      allowSound()
      change({ done: clock.done, since: Date.now() })
    },
    pause: () => change({ done: at(Date.now()), since: null }),
    reset: () => change({ done: 0, since: null }),
  }
}

let audio: AudioContext | null = null

/** ต้องเรียกตอนผู้ใช้แตะปุ่ม เบราว์เซอร์จึงจะยอมให้มีเสียงทีหลัง */
export function allowSound(): void {
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(() => undefined)
  } catch {
    // ไม่มีเสียงก็ยังมีตัวเลขบนจอ
  }
}

/** บอกว่าครบเวลา ทั้งสั่นและมีเสียงสั้นๆ เพราะ iPhone สั่นจากเว็บไม่ได้ */
export function buzz(): void {
  navigator.vibrate?.(200)
  if (audio?.state !== 'running') return
  const t = audio.currentTime
  const tone = audio.createOscillator()
  const gain = audio.createGain()
  tone.frequency.value = 880
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
  tone.connect(gain).connect(audio.destination)
  tone.start(t)
  tone.stop(t + 0.4)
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
