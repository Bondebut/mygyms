import { useEffect, useState } from 'react'
import { toIsoDate } from '../domain/dates'

/** วันที่ปัจจุบัน อัปเดตเองเมื่อข้ามเที่ยงคืนหรือกลับมาเปิดแอป */
export function useToday(): string {
  const [day, setDay] = useState(() => toIsoDate(new Date()))
  useEffect(() => {
    const check = () => setDay(toIsoDate(new Date()))
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return day
}
