import { useState } from 'react'
import type { Entry } from '../domain/schema'
import { Button, Stepper } from './kit'

type SetLog = Entry['sets'][number]

/** แก้ตัวเลขของเซ็ตที่บันทึกไปแล้ว หรือลบทิ้ง */
export function SetEditor({ set, weighted, perSide, onSave, onDelete, onClose }: { set: SetLog; weighted: boolean; perSide: boolean; onSave: (s: SetLog) => void; onDelete?: (() => void) | undefined; onClose: () => void }) {
  const [kg, setKg] = useState(set.kg ?? 0)
  const timed = set.sec !== undefined
  const [amount, setAmount] = useState(set.sec ?? set.reps ?? 0)
  return (
    <>
      {(weighted || set.kg !== undefined) && <Stepper label="น้ำหนัก" unit="กก." value={kg} onChange={setKg} step={kg >= 20 ? 2.5 : kg >= 10 ? 1 : 0.5} max={500} />}
      <Stepper
        label={timed ? 'เวลา' : perSide ? 'ครั้งต่อข้าง' : 'จำนวนครั้ง'}
        {...(timed ? { unit: 'วินาที' } : {})}
        value={amount}
        onChange={(n) => setAmount(Math.round(n))}
        step={timed ? 5 : 1}
        max={timed ? 999 : 100}
      />
      <Button className="wide" onClick={() => onSave({ ...(timed ? { sec: amount } : { reps: amount }), ...(kg > 0 ? { kg } : {}) })}>
        บันทึกที่แก้
      </Button>
      <div className="actions">
        <Button tone="plain" onClick={onClose}>
          ไม่แก้
        </Button>
        {onDelete && (
          <Button tone="plain" onClick={onDelete}>
            ลบเซ็ตนี้
          </Button>
        )}
      </div>
    </>
  )
}
