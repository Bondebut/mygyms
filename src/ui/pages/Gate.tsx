import { useState } from 'react'
import type { Screening } from '../../domain/screening'
import { update, useAppState } from '../../state/store'
import { ClearanceForm } from '../Clearance'
import { Alert, Button, Call1669, Dialog, PageTitle, ReasonList } from '../kit'
import { go } from '../route'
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
            ตอบคำถามเรื่องอาการอีกครั้ง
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

function NeedsDoctor({ screening, today }: { screening: Extract<Blocked, { status: 'clearance' }>; today: string }) {
  const { holdSince } = useAppState()
  const [mistake, setMistake] = useState(false)
  const measured = screening.reasons.some((r) => r.id === 'bp160' || r.id === 'hr100')
  return (
    <main className="wrap narrow stack">
      <PageTitle focusKey="clearance">ให้แพทย์ดูก่อน แล้วค่อยเริ่มแผน</PageTitle>
      <section>
        <p>จากคำตอบของคุณ มีเรื่องที่ควรให้แพทย์ประเมินก่อนออกกำลังกาย</p>
        <ReasonList items={screening.reasons} />
        {screening.renew && <p className="note">คำอนุญาตครั้งก่อนใช้ไม่ได้แล้ว เพราะมีเรื่องใหม่เพิ่มเข้ามาหรือเกิน 12 เดือน จึงต้องถามแพทย์อีกครั้ง</p>}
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

      <section>
        <h2>พบแพทย์แล้ว</h2>
        <ClearanceForm today={today} onSaved={() => go('result')} />
      </section>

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
