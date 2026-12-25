import { useRef, useState } from 'react'
import { thaiDate } from '../domain/dates'
import type { AppState } from '../domain/schema'
import { backupText, mergeBackup, readBackup } from '../state/storage'
import { getState, resetAll, update } from '../state/store'
import { clearDraft } from './draft'
import { Button, Dialog } from './kit'
import { go } from './route'

export const currentBackup = () => backupText(getState(), new Date().toISOString())

/** หน้าทดลองแบบไฟล์เดียวเปิดในกรอบที่ห้ามดาวน์โหลด จึงมีแค่ปุ่มคัดลอก */
export const canDownload = !__SINGLE_FILE__

export const downloadBackup = (today: string): void => download(`mygyms-${today}.json`, currentBackup(), 'application/json')

export function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** เลือกไฟล์สำรอง ตรวจ แล้วให้ยืนยันก่อนแทนที่ข้อมูลเดิม */
export function ImportBackup({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState('')
  const [incoming, setIncoming] = useState<AppState | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const merged = incoming && mergeBackup(getState(), incoming)
  return (
    <>
      <Button tone="plain" onClick={() => file.current?.click()}>
        นำเข้าไฟล์สำรอง
      </Button>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="เลือกไฟล์สำรอง"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setError('')
          f.text().then(
            (t) => {
              const r = readBackup(t)
              if (r.ok) setIncoming(r.state)
              else setError(r.error)
            },
            () => setError('เปิดไฟล์ไม่ได้ ลองเลือกใหม่อีกครั้ง'),
          )
        }}
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Dialog open={incoming !== null} onClose={() => setIncoming(null)} title="แทนที่ข้อมูลในเครื่องนี้">
        {merged && (
          <>
            <p>
              ไฟล์นี้มีบันทึกการฝึก {merged.logs.length} ครั้ง และค่าที่วัด {merged.measures.length} รายการ ข้อมูลที่อยู่ในเครื่องตอนนี้จะถูกแทนที่ทั้งหมด
            </p>
            <p className="soft">คำยืนยันจากแพทย์จะไม่ถูกนำเข้า ต้องยืนยันใหม่ถ้าจำเป็น</p>
            {merged.holdSince && <p className="note">แผนยังพักอยู่เพราะเคยแจ้งว่ามีอาการเมื่อ {thaiDate(merged.holdSince, true)} ต้องให้แพทย์ประเมินก่อน</p>}
            <div className="actions">
              <Button tone="plain" onClick={() => setIncoming(null)}>
                ใช้ข้อมูลเดิม
              </Button>
              <Button
                onClick={() => {
                  update((s) => (incoming ? mergeBackup(s, incoming) : s))
                  setIncoming(null)
                  onDone()
                }}
              >
                แทนที่ด้วยไฟล์นี้
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  )
}

/** ถอนความยินยอมต้องทำได้ทุกเมื่อ แม้ยังตอบแบบประเมินไม่จบ */
export function DeleteAll({ today, tone = 'plain' }: { today: string; tone?: 'plain' | 'quiet' }) {
  const [open, setOpen] = useState(false)
  const has = getState().profile !== null
  return (
    <>
      <Button tone={tone} onClick={() => setOpen(true)}>
        ถอนความยินยอมและลบข้อมูล
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="ลบข้อมูลทั้งหมด">
        <p>คำตอบ แผน เป้าหมาย และบันทึกการฝึกทั้งหมดจะถูกลบจากเครื่องนี้ทันทีและกู้คืนไม่ได้ แอปจะจัดแผนให้ไม่ได้จนกว่าคุณจะยินยอมและประเมินใหม่</p>
        {has && <p>ไฟล์สำรองที่คุณบันทึกแยกไว้จะไม่ถูกลบ</p>}
        <div className="actions column">
          {has && canDownload && (
            <Button tone="plain" onClick={() => downloadBackup(today)}>
              บันทึกไฟล์สำรองก่อน
            </Button>
          )}
          <Button
            onClick={() => {
              setOpen(false)
              resetAll()
              clearDraft()
              go('today')
            }}
          >
            ลบทั้งหมด
          </Button>
          <Button tone="quiet" onClick={() => setOpen(false)}>
            ไม่ลบ
          </Button>
        </div>
      </Dialog>
    </>
  )
}
