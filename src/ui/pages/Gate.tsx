import { useState } from 'react'
import { addDays, thaiDate } from '../../domain/dates'
import type { Clearance } from '../../domain/schema'
import { VALID_DAYS, type Screening } from '../../domain/screening'
import { update, useAppState } from '../../state/store'
import { Alert, Button, Call1669, Dialog, PageTitle, RadioGroup, ReasonList } from '../kit'
import { go } from '../route'
import { INTENSITY_TEXT } from '../text'
import { Vitals } from '../Vitals'

type Blocked = Exclude<Screening, { status: 'ok' }>

export function Gate({ screening, today }: { screening: Blocked; today: string }) {
  switch (screening.status) {
    case 'emergency':
      return (
        <main className="wrap narrow stack">
          <PageTitle focusKey="emergency">หยุดก่อน แล้วขอความช่วยเหลือทันที</PageTitle>
          <Alert title="อาการนี้ต้องได้รับการตรวจเดี๋ยวนี้">
            <ReasonList items={screening.reasons} />
            <p>อย่าขับรถไปเอง ให้คนใกล้ตัวพาไป หรือโทรเรียกรถพยาบาล</p>
            <Call1669 />
          </Alert>
          <p>แอปจะยังไม่ให้แผนจนกว่าอาการจะหายและแพทย์อนุญาต</p>
          <Button tone="plain" onClick={() => go('assess', 1)}>
            ตอบเรื่องอาการใหม่
          </Button>
        </main>
      )
    case 'blocked':
      return (
        <main className="wrap narrow stack">
          <PageTitle focusKey="blocked">วันนี้ยังออกกำลังกายไม่ได้</PageTitle>
          <Alert title="ค่าที่วัดได้สูงเกินเกณฑ์ปลอดภัย">
            <ReasonList items={screening.reasons} />
            <p>ถ้าเจ็บหน้าอก หายใจไม่ทัน ปวดหัวหรือปวดหลังรุนแรง ตามัว พูดไม่ชัด ชา หรืออ่อนแรงร่วมด้วย ให้โทร 1669 ทันที</p>
            <Call1669 />
          </Alert>
          <section>
            <h2>วัดใหม่แล้วใส่ค่าที่นี่</h2>
            <Vitals />
          </section>
        </main>
      )
    case 'expired':
      return (
        <main className="wrap narrow stack">
          <PageTitle focusKey="expired">ถึงเวลาประเมินใหม่</PageTitle>
          <p>คำตอบเรื่องสุขภาพของคุณเก่ากว่า 12 เดือนแล้ว สุขภาพอาจเปลี่ยนไป ตอบใหม่ก่อนแล้วแผนจะกลับมา บันทึกการฝึกเดิมยังอยู่ครบ</p>
          <Button onClick={() => go('assess')}>ตอบแบบประเมินใหม่</Button>
        </main>
      )
    case 'clearance':
      return <NeedsDoctor screening={screening} today={today} />
  }
}

function NeedsDoctor({ screening, today }: { screening: Blocked; today: string }) {
  const { holdSince } = useAppState()
  const [on, setOn] = useState('')
  const [upTo, setUpTo] = useState<Clearance['upTo'] | null>(null)
  const [sure, setSure] = useState(false)
  const [tried, setTried] = useState(false)
  const [mistake, setMistake] = useState(false)
  const earliest = [addDays(today, -VALID_DAYS), holdSince ?? ''].sort().at(-1) ?? today
  const dateError = !on ? 'ใส่วันที่พบแพทย์' : on > today ? 'วันที่ยังมาไม่ถึง' : on < earliest ? `ต้องเป็นวันที่ ${thaiDate(earliest, true)} หรือหลังจากนั้น` : undefined
  const measured = screening.reasons.some((r) => r.id === 'bp160' || r.id === 'hr100')
  return (
    <main className="wrap narrow stack">
      <PageTitle focusKey="clearance">ให้แพทย์ดูก่อน แล้วค่อยเริ่มแผน</PageTitle>
      <section>
        <p>จากคำตอบของคุณ มีเรื่องที่ควรให้แพทย์ประเมินก่อนออกกำลังกาย</p>
        <ReasonList items={screening.reasons} />
        <p className="soft">แอปไม่ได้บอกว่าคุณเป็นโรคอะไร เพียงแต่เรื่องเหล่านี้ต้องใช้การตรวจจริง</p>
      </section>

      {measured && (
        <section>
          <h2>วัดใหม่อีกครั้ง</h2>
          <Vitals />
        </section>
      )}

      <section>
        <h2>ถามแพทย์ว่าอะไรบ้าง</h2>
        <ul>
          <li>ออกกำลังกายได้ถึงระดับไหน เบา ปานกลาง หรือหนัก</li>
          <li>มีท่าหรือกิจกรรมที่ต้องเลี่ยงไหม ยกน้ำหนักได้หรือไม่</li>
          <li>ยาที่กินอยู่มีผลกับชีพจร ความดัน หรือน้ำตาลตอนออกแรงไหม</li>
          <li>อาการแบบไหนที่ต้องหยุดฝึกและกลับไปพบแพทย์</li>
        </ul>
      </section>

      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          if (dateError || !upTo || !sure) return
          update((s) => ({ ...s, clearance: { on, upTo } }))
          go('result')
        }}
      >
        <h2>พบแพทย์แล้ว</h2>
        <div className={`field ${tried && dateError ? 'has-error' : ''}`}>
          <label htmlFor="clear-on">วันที่แพทย์ประเมิน</label>
          <input id="clear-on" type="date" value={on} max={today} min={earliest} onChange={(e) => setOn(e.target.value)} aria-invalid={tried && dateError ? true : undefined} aria-describedby="clear-on-e" />
          <p id="clear-on-e" className="error">
            {tried ? dateError : ''}
          </p>
        </div>
        <RadioGroup
          legend="แพทย์อนุญาตถึงระดับไหน"
          options={(['light', 'moderate', 'vigorous'] as const).map((v) => ({ value: v, label: INTENSITY_TEXT[v].name, hint: INTENSITY_TEXT[v].feel }))}
          value={upTo}
          onChange={setUpTo}
          error={tried && !upTo ? 'เลือกระดับที่แพทย์บอก ถ้าไม่แน่ใจให้เลือกเบา' : undefined}
        />
        <div className={tried && !sure ? 'has-error' : ''}>
          <label className="option">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            <span>แพทย์รู้เรื่องที่แอปแจ้งไว้ข้างบนแล้ว และอนุญาตให้ฉันออกกำลังกาย</span>
          </label>
          {tried && !sure && <p className="error">ต้องยืนยันข้อนี้ก่อน</p>}
        </div>
        <p className="soft">แอปบันทึกตามที่คุณยืนยัน ไม่ได้ตรวจสอบกับแพทย์</p>
        <Button type="submit">บันทึกและดูผลประเมิน</Button>
      </form>

      <div className="actions">
        <Button tone="quiet" onClick={() => go('assess')}>
          ตอบแบบประเมินใหม่
        </Button>
        {holdSince && (
          <Button tone="quiet" onClick={() => setMistake(true)}>
            ฉันกดแจ้งอาการผิด
          </Button>
        )}
      </div>
      <Dialog open={mistake} onClose={() => setMistake(false)} title="ยืนยันว่าไม่ได้มีอาการ">
        <p>แผนถูกพักไว้เพราะมีการแจ้งว่ามีอาการเตือน เช่น เจ็บแน่นหน้าอก หายใจลำบาก หน้ามืด หรือใจสั่น</p>
        <p>
          ปลดได้เฉพาะเมื่อ<strong>ไม่เคยมีอาการเหล่านี้เลย</strong>และกดผิดเท่านั้น ถ้าอาการเกิดขึ้นจริงแต่หายแล้ว ยังต้องพบแพทย์ก่อน
        </p>
        <div className="actions">
          <Button tone="plain" onClick={() => setMistake(false)}>
            พักแผนไว้ต่อ
          </Button>
          <Button
            onClick={() => {
              setMistake(false)
              update((s) => ({ ...s, holdSince: null }))
            }}
          >
            ฉันกดผิด ไม่เคยมีอาการ
          </Button>
        </div>
      </Dialog>
    </main>
  )
}

/** จัดแผนไม่ได้เพราะข้อผิดพลาดในโปรแกรม ไม่แสดงแผนที่อาจผิด */
export function Failed() {
  return (
    <main className="wrap narrow stack">
      <PageTitle>จัดแผนไม่สำเร็จ</PageTitle>
      <p>แอปคำนวณแผนจากคำตอบชุดนี้ไม่ได้ จึงไม่แสดงแผนเพื่อความปลอดภัย ข้อมูลและบันทึกของคุณยังอยู่ครบ</p>
      <p>ลองเปลี่ยนวันฝึก เวลา หรืออุปกรณ์แล้วดูใหม่อีกครั้ง</p>
      <div className="actions">
        <Button onClick={() => go('assess', 6)}>เปลี่ยนวันและเวลา</Button>
        <Button tone="plain" onClick={() => go('assess', 5)}>
          เปลี่ยนอุปกรณ์
        </Button>
      </div>
    </main>
  )
}
