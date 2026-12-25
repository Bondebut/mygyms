import { useRef, useState } from 'react'
import { getExercise } from '../../domain/exercises'
import { GOAL_INFO } from '../../domain/goals'
import type { GoalType } from '../../domain/schema'
import { TEMPLATES } from '../../domain/templates'
import { askToPersist, update } from '../../state/store'
import { coverOf } from '../Cover'
import { Coach } from '../figure/Coach'
import { FigureStill } from '../figure/Figure'
import { shouldInstallFirst } from '../installed'
import { Button, Icon, focusFirstError } from '../kit'
import { go } from '../route'
import { setWish } from '../wish'

const MOVES = [
  { id: 'bodyweight-squat', tab: 'ขา' },
  { id: 'pushup', tab: 'อก' },
  { id: 'band-row', tab: 'หลัง' },
  { id: 'bird-dog', tab: 'แกนกลาง' },
] as const

export function Welcome() {
  const [adult, setAdult] = useState(false)
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)
  const [want, setWant] = useState<GoalType | null>(null)
  const [move, setMove] = useState<(typeof MOVES)[number]>(MOVES[0])
  const ready = adult && consent
  const [installFirst] = useState(shouldInstallFirst)
  const start = useRef<HTMLHeadingElement>(null)
  const toStart = () => {
    start.current?.focus({ preventScroll: true })
    start.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <main className="welcome">
      <header className="sky">
        <div className="wrap wide-wrap">
          <div className="site-nav">
            <p className="brand">MyGyms</p>
            <Button tone="plain" onClick={toStart}>เริ่มเลย</Button>
          </div>
          <div className="hero">
            <h1>แผนออกกำลังกายที่เริ่มจากร่างกายของคุณ</h1>
            <p className="lead">ตอบคำถามราว 5 นาที แล้วเลือกแผนสำเร็จรูปหรือให้แอปจัดให้ ทุกท่ามีภาพเคลื่อนไหวนำทำทีละจังหวะ</p>
            <div className="prompt">
              <p className="ask" id="ask">
                {want ? `ฉันอยาก${GOAL_WISH[want]}` : 'คุณอยากได้ผลลัพธ์แบบไหน'}
              </p>
              <div className="chips" role="group" aria-labelledby="ask">
                {(Object.keys(GOAL_INFO) as GoalType[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="chip"
                    aria-pressed={want === g}
                    onClick={() => {
                      const next = want === g ? null : g
                      setWant(next)
                      setWish(next)
                    }}
                  >
                    {GOAL_INFO[g].name}
                  </button>
                ))}
              </div>
              <Button className="wide" onClick={toStart}>
                ดูว่าเริ่มได้แค่ไหน
              </Button>
            </div>
            <p className="soft">ไม่ต้องสมัครสมาชิก คำตอบทั้งหมดอยู่ในเครื่องนี้</p>
          </div>
        </div>
      </header>

      <div className="wrap wide-wrap site">
        <section className="demo-show">
          <div className="section-head center wide">
            <h2>ดูจังหวะ แล้วขยับตาม</h2>
            <p className="lead">เส้นสีน้ำเงินบอกว่าต้องเคลื่อนไปทางไหน สีส้มคือกล้ามเนื้อที่ออกแรง</p>
          </div>
          <div className="chips center-row" role="group" aria-label="เลือกท่าตัวอย่าง">
            {MOVES.map((m) => (
              <button key={m.id} type="button" className="chip" aria-pressed={m === move} onClick={() => setMove(m)}>
                {m.tab}
              </button>
            ))}
          </div>
          <div className="show-stage">
            <Coach key={move.id} id={move.id} name={getExercise(move.id).name} />
          </div>
        </section>

        <div className="features">
          <section className="split">
            <div className="split-text">
              <h2>ดูความพร้อมของร่างกายก่อนให้แผน</h2>
              <p className="lead">ถ้ามีเรื่องที่ควรให้แพทย์ดู แอปจะบอกและยังไม่ให้แผน ถ้าเป้าหมายเร็วหรือหนักเกินไป แอปจะเสนอเป้าที่เหมาะกว่า</p>
              <p className="soft">แอปนี้ใช้วางแผนออกกำลังกายเพื่อสุขภาพทั่วไป ไม่ได้วินิจฉัยหรือรักษาโรค และใช้แทนคำแนะนำของแพทย์ไม่ได้</p>
            </div>
            <div className="mesh health">
              <ul className="sheet">
                {['อาการและโรคประจำตัว', 'ยาที่ใช้อยู่', 'ความดันและชีพจร', 'ส่วนที่เคยเจ็บ', 'การทรงตัว'].map((t) => (
                  <li key={t}>
                    <Icon name="check" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="split flip">
            <div className="split-text">
              <h2>มีอุปกรณ์เท่าไรก็ฝึกได้</h2>
              <p className="lead">บอกแอปว่ามีอะไรบ้าง แผนจะเลือกท่าในกลุ่มเดียวกันที่คุณทำได้ และเปลี่ยนให้เองเมื่อท่าไหนทำแล้วเจ็บ</p>
            </div>
            <div className="mesh muscle">
              <div className="gears">
                {[
                  ['bodyweight-squat', 'มือเปล่า'],
                  ['goblet-squat', 'ดัมเบล'],
                  ['barbell-back-squat', 'บาร์เบล'],
                ].map(([id = '', gear]) => (
                  <figure key={id}>
                    <FigureStill id={id} />
                    <figcaption>{gear}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        </div>

        <section>
          <div className="section-head two wide">
            <h2>แผนสำเร็จรูป {TEMPLATES.length} แบบ</h2>
            <p className="lead">มีทั้งแผนที่บ้าน ในยิม และแผนสำหรับเริ่มต้น หลังประเมินแล้วแอปจะบอกว่าแผนไหนเหมาะกับคุณ</p>
          </div>
          {/* เลื่อนข้างด้วยคีย์บอร์ดได้ */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className="mesh auto reel-box wide" tabIndex={0} role="region" aria-label="ตัวอย่างแผนสำเร็จรูป">
            <ul className="reel">
              {TEMPLATES.map((t) => (
                <li key={t.id}>
                  <span aria-hidden="true">
                    <FigureStill id={coverOf(t)[0] ?? 'march'} />
                  </span>
                  <span className="card-name">{t.name}</span>
                  <span className="soft">
                    สัปดาห์ละ {t.days.length} วัน ครั้งละ {t.minutes} นาที
                  </span>
                  <span>{t.fits}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="start">
          <section>
            <h2>ข้อมูลของคุณอยู่ในเครื่องนี้เท่านั้น</h2>
            <p>แอปต้องถามอายุ ส่วนสูง น้ำหนัก โรคประจำตัว อาการ และผลการฝึก เพื่อคัดกรองความปลอดภัยและจัดแผน ถ้าไม่ตอบ แอปจะจัดแผนให้ไม่ได้</p>
            <ul className="lines">
              <li>คำตอบเก็บในเบราว์เซอร์ของเครื่องนี้ ไม่ถูกส่งให้ผู้พัฒนาหรือใครอื่น</li>
              <li>ข้อมูลอยู่จนกว่าคุณจะลบเอง หรือเบราว์เซอร์ล้างข้อมูลของเว็บ</li>
              <li>ดู แก้ไข ส่งออก ถอนความยินยอม และลบทั้งหมดได้ที่หน้า “ข้อมูลของฉัน”</li>
              <li>ผู้ให้บริการเว็บที่เก็บไฟล์แอปอาจเห็นที่อยู่ IP ตอนโหลดหน้าเว็บตามปกติ แต่ไม่เห็นคำตอบของคุณ</li>
            </ul>
          </section>

          <section className={`panel consent ${tried && !ready ? 'has-error' : ''}`}>
            <h2 ref={start} tabIndex={-1}>
              ก่อนเริ่ม
            </h2>
            {installFirst && (
              <p className="note">ใช้ iPhone หรือ iPad ควรติดตั้งก่อนเริ่มตอบ โดยแตะปุ่มแชร์ใน Safari เลือก “เพิ่มไปยังหน้าจอโฮม” แล้วเปิดแอปจากหน้าจอโฮม เพราะแอปบนหน้าจอโฮมเก็บข้อมูลแยกจาก Safari</p>
            )}
            <label className={`option ${adult ? 'on' : ''}`}>
              <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
              <span>ฉันอายุครบ 20 ปีแล้ว</span>
            </label>
            <label className={`option ${consent ? 'on' : ''}`}>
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
      </div>
    </main>
  )
}

const GOAL_WISH: Record<GoalType, string> = {
  lose: 'ลดน้ำหนัก',
  muscle: 'เพิ่มกล้ามเนื้อ',
  strength: 'แข็งแรงขึ้น',
  cardio: 'อึดขึ้นและเหนื่อยช้าลง',
  health: 'ดูแลสุขภาพโดยรวม',
  mobility: 'เคลื่อนไหวคล่องและทรงตัวดี',
}
