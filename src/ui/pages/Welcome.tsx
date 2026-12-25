import { useState } from 'react'
import { askToPersist, update } from '../../state/store'
import { shouldInstallFirst } from '../installed'
import { Button, Icon, focusFirstError } from '../kit'
import { FigureStill } from '../figure/Figure'
import { go } from '../route'

export function Welcome() {
  const [adult, setAdult] = useState(false)
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)
  const ready = adult && consent
  const [installFirst] = useState(shouldInstallFirst)
  return (
    <main className="welcome">
      <header className="field-hero">
        <div className="wrap hero-split">
          <div>
            <p className="brand">MyGyms</p>
            <h1>แผนออกกำลังกายที่เริ่มจากร่างกายของคุณ</h1>
            <p className="lead">ตอบคำถามราว 5 นาที ตั้งเป้าหมาย แล้วได้แผนรายวันที่ปรับตามผลที่คุณทำได้จริง</p>
          </div>
          <div className="hero-figures" aria-hidden="true">
            <FigureStill id="goblet-squat" at={1} />
            <FigureStill id="band-row" at={1} />
            <FigureStill id="single-leg-stand" at={1} />
          </div>
        </div>
      </header>

      <div className="wrap narrow stack">
        <section>
          <h2>แอปนี้ทำอะไรให้</h2>
          <ul className="ticks">
            <li><Icon name="check" />คัดกรองสุขภาพก่อน ถ้ามีเรื่องที่ควรให้แพทย์ดู แอปจะบอกและยังไม่ให้แผน</li>
            <li><Icon name="check" />เลือกท่าตามอุปกรณ์ที่มี วันที่ว่าง และส่วนที่เคยเจ็บ</li>
            <li><Icon name="check" />ไม่รับเป้าหมายที่เร็วหรือหนักเกินไป พร้อมเสนอเป้าที่เหมาะกว่า</li>
          </ul>
          <p className="soft">แอปนี้ใช้วางแผนออกกำลังกายเพื่อสุขภาพทั่วไป ไม่ได้วินิจฉัยหรือรักษาโรค และใช้แทนคำแนะนำของแพทย์ไม่ได้</p>
        </section>

        <section>
          <h2>ข้อมูลของคุณอยู่ในเครื่องนี้เท่านั้น</h2>
          <p>แอปต้องถามอายุ ส่วนสูง น้ำหนัก โรคประจำตัว อาการ และผลการฝึก เพื่อคัดกรองความปลอดภัยและจัดแผน ถ้าไม่ตอบ แอปจะจัดแผนให้ไม่ได้</p>
          <ul>
            <li>คำตอบเก็บในเบราว์เซอร์ของเครื่องนี้ ไม่ถูกส่งให้ผู้พัฒนาหรือใครอื่น</li>
            <li>ข้อมูลอยู่จนกว่าคุณจะลบเอง หรือเบราว์เซอร์ล้างข้อมูลของเว็บ</li>
            <li>ดู แก้ไข ส่งออก ถอนความยินยอม และลบทั้งหมดได้ที่หน้า “ข้อมูลของฉัน”</li>
            <li>ผู้ให้บริการเว็บที่เก็บไฟล์แอปอาจเห็นที่อยู่ IP ตอนโหลดหน้าเว็บตามปกติ แต่ไม่เห็นคำตอบของคุณ</li>
          </ul>
        </section>

        <section className={`consent ${tried && !ready ? 'has-error' : ''}`}>
          <h2>ก่อนเริ่ม</h2>
          {installFirst && (
            <p className="note">ใช้ iPhone หรือ iPad ควรติดตั้งก่อนเริ่มตอบ โดยแตะปุ่มแชร์ใน Safari เลือก “เพิ่มไปยังหน้าจอโฮม” แล้วเปิดแอปจากหน้าจอโฮม เพราะแอปบนหน้าจอโฮมเก็บข้อมูลแยกจาก Safari</p>
          )}
          <label className="option">
            <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>ฉันอายุครบ 20 ปีแล้ว</span>
          </label>
          <label className="option">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>ฉันยินยอมให้แอปใช้ข้อมูลสุขภาพที่ฉันกรอก เพื่อคัดกรองและจัดแผนออกกำลังกายในเครื่องนี้</span>
          </label>
          {tried && !ready && (
            <p className="error" role="alert">
              ต้องเลือกทั้งสองข้อก่อนจึงจะเริ่มได้
            </p>
          )}
          <Button
            className="wide"
            onClick={() => {
              setTried(true)
              if (!ready) {
                focusFirstError()
                return
              }
              askToPersist()
              update((s) => ({ ...s, consentAt: new Date().toISOString() }))
              go('assess')
            }}
          >
            เริ่มประเมิน
          </Button>
          <p className="soft">อายุต่ำกว่า 20 ปี ควรวางแผนกับผู้ปกครองและครูฝึกโดยตรง แอปนี้ยังไม่รองรับ</p>
        </section>
      </div>
    </main>
  )
}
