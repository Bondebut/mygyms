import { useState } from 'react'
import { toCalendar, upcoming } from '../domain/calendar'
import type { View } from '../state/derive'
import { canDownload, download } from './Data'
import { Button, Dialog, RadioGroup } from './kit'

const REMIND = [
  { value: '0', label: 'ตอนถึงเวลา' },
  { value: '30', label: 'ก่อน 30 นาที' },
  { value: '60', label: 'ก่อน 1 ชั่วโมง' },
  { value: 'none', label: 'ไม่เตือน' },
] as const

/** ใส่วันฝึกที่เหลือลงแอปปฏิทินของผู้ใช้เอง แอปนี้จึงไม่ต้องขอส่งการแจ้งเตือน */
export function CalendarButton({ view }: { view: View & { program: NonNullable<View['program']>; start: string } }) {
  const [open, setOpen] = useState(false)
  const [time, setTime] = useState('18:00')
  const [remind, setRemind] = useState<(typeof REMIND)[number]['value']>('30')
  const { program, start, today, done } = view
  const count = upcoming(program, { start, today, done }).length
  if (count === 0) return null
  const save = () => {
    const text = toCalendar(program, { start, today, done, time, remind: remind === 'none' ? null : Number(remind), now: new Date().toISOString() })
    download(`mygyms-${today}.ics`, text, 'text/calendar;charset=utf-8')
    setOpen(false)
  }
  return (
    <>
      <Button tone="plain" onClick={() => setOpen(true)}>
        ใส่วันฝึกลงปฏิทิน
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="ใส่วันฝึกลงปฏิทิน">
        <p>ได้ไฟล์ปฏิทินของวันฝึกที่เหลือ {count} ครั้ง เปิดไฟล์แล้วกดเพิ่มลงแอปปฏิทินของคุณ ถ้าใช้ Google ปฏิทิน ต้องนำเข้าไฟล์จากคอมพิวเตอร์</p>
        <div className="field">
          <label htmlFor="cal-time">เวลาที่จะฝึก</label>
          <input id="cal-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <RadioGroup legend="เตือนเมื่อไร" columns options={[...REMIND]} value={remind} onChange={setRemind} />
        <p className="soft">ในไฟล์มีชื่อการฝึกและชื่อท่า ถ้าเปลี่ยนวันฝึกหรือเปลี่ยนแผน ให้ลบนัดเดิมในปฏิทินแล้วดาวน์โหลดใหม่</p>
        {!canDownload && <p className="note">หน้าทดลองนี้ดาวน์โหลดไฟล์ไม่ได้ ใช้ได้เมื่อเปิดจากเว็บของแอปจริง</p>}
        <div className="actions">
          <Button tone="plain" onClick={() => setOpen(false)}>
            ปิด
          </Button>
          <Button onClick={save} disabled={!canDownload || !/^\d\d:\d\d$/.test(time)}>
            ดาวน์โหลดไฟล์ปฏิทิน
          </Button>
        </div>
      </Dialog>
    </>
  )
}
