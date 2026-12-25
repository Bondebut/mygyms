import { useRef, useState, type ReactNode } from 'react'
import { DAY_SHORT, thaiDate } from '../../domain/dates'
import { EXERCISE_BY_ID } from '../../domain/exercises'
import { ENGINE_VERSION } from '../../domain/plan'
import type { AppState, Profile } from '../../domain/schema'
import { SOURCES } from '../../domain/sources'
import { backupText, readBackup } from '../../state/storage'
import { getState, resetAll, update } from '../../state/store'
import { clearDraft } from '../draft'
import { Button, Dialog, PageTitle } from '../kit'
import { go } from '../route'
import { CONDITION_TEXT, FALL_TEXT, GEAR_TEXT, LIMIT_TEXT, MED_TEXT, MODALITY_TEXT, INTENSITY_TEXT } from '../text'
import { Vitals } from '../Vitals'

export const CONTACT = 'https://github.com/Bondebut/mygyms/issues'

const join = (list: string[], none: string) => (list.length ? list.join(', ') : none)

function rows(p: Profile): { step: number; name: string; text: string }[] {
  const { body, health, fitness, setup } = p
  return [
    { step: 0, name: 'ตัวคุณ', text: `เกิด พ.ศ. ${body.birthYear + 543} สูง ${body.heightCm} ซม. หนัก ${body.weightKg} กก.${body.waistCm ? ` เอว ${body.waistCm} ซม.` : ''}` },
    { step: 1, name: 'อาการ', text: health.symptoms.length || health.urgent.length ? `แจ้งไว้ ${health.symptoms.length + health.urgent.length} ข้อ` : 'ไม่มี' },
    { step: 2, name: 'โรคและยา', text: join([...health.conditions.map((c) => CONDITION_TEXT[c]), ...health.meds.map((m) => MED_TEXT[m])], 'ไม่มี') },
    { step: 3, name: 'การออกแรงและการทรงตัว', text: `สัปดาห์ละ ${fitness.activeDays} วัน${fitness.activeDays ? ` วันละ ${fitness.activeMinutes} นาที` : ''} ${join(health.falls.map((f) => FALL_TEXT[f]), '')}` },
    { step: 4, name: 'ส่วนที่ต้องระวัง', text: join(fitness.limitations.map((l) => `${LIMIT_TEXT[l.part]}${l.now ? ' (ยังเจ็บ)' : ''}`), 'ไม่มี') },
    { step: 5, name: 'อุปกรณ์และคาร์ดิโอ', text: `${join(setup.equipment.map((e) => GEAR_TEXT[e]), 'ไม่มีอุปกรณ์')} คาร์ดิโอแบบ${MODALITY_TEXT[setup.modality]}` },
    { step: 6, name: 'วันและเวลา', text: `${[1, 2, 3, 4, 5, 6, 0].filter((d) => setup.days.includes(d)).map((d) => DAY_SHORT[d]).join(' ')} ครั้งละ ${setup.minutes} นาที` },
  ]
}

export function Me({ state, today, update: appUpdate }: { state: AppState; today: string; update: ReactNode }) {
  const { profile, clearance, excluded, swaps } = state
  const [vitals, setVitals] = useState(false)
  return (
    <main className="wrap stack">
      <PageTitle>ข้อมูลของฉัน</PageTitle>
      {appUpdate}

      {profile && (
        <section>
          <h2>คำตอบที่ใช้จัดแผน</h2>
          <p className="soft">แก้แล้วแผนจะปรับให้ทันที ตอบเรื่องสุขภาพล่าสุดเมื่อ {thaiDate(profile.health.answeredOn, true)}</p>
          <ul className="links">
            {rows(profile).map((r) => (
              <li key={r.step}>
                <span>
                  <span className="move-name">{r.name}</span>
                  <span className="soft">{r.text}</span>
                </span>
                <Button tone="plain" onClick={() => go('assess', r.step)} aria-label={`แก้${r.name}`}>
                  แก้
                </Button>
              </li>
            ))}
            <li>
              <span>
                <span className="move-name">ความดันและชีพจร</span>
                <span className="soft">
                  {profile.body.bp ? `${profile.body.bp.sys}/${profile.body.bp.dia}` : 'ยังไม่ได้ใส่ความดัน'} {profile.body.restingHr ? `ชีพจร ${profile.body.restingHr}` : ''}
                </span>
              </span>
              <Button tone="plain" onClick={() => setVitals(!vitals)} aria-expanded={vitals} aria-label={vitals ? 'ปิดช่องใส่ความดันและชีพจร' : 'วัดใหม่ ความดันและชีพจร'}>
                {vitals ? 'ปิด' : 'วัดใหม่'}
              </Button>
            </li>
          </ul>
          {vitals && <Vitals onSaved={() => setVitals(false)} />}
          {clearance && (
            <p className="note">
              ยืนยันว่าแพทย์อนุญาตถึงระดับ{INTENSITY_TEXT[clearance.upTo].name} เมื่อ {thaiDate(clearance.on, true)}
            </p>
          )}
          <Button tone="quiet" onClick={() => go('result')}>
            ดูผลประเมิน
          </Button>
        </section>
      )}

      {(excluded.length > 0 || Object.keys(swaps).length > 0) && (
        <section>
          <h2>ท่าที่ปรับไว้</h2>
          <ul className="links">
            {excluded.map((id) => (
              <li key={id}>
                <span>
                  <span className="move-name">{EXERCISE_BY_ID.get(id)?.name ?? id}</span>
                  <span className="soft">ไม่ใส่ในแผนเพราะเคยเจ็บ</span>
                </span>
                <Button tone="plain" aria-label={`ใส่${EXERCISE_BY_ID.get(id)?.name ?? id}ในแผนได้อีก`} onClick={() => update((s) => ({ ...s, active: null, excluded: s.excluded.filter((x) => x !== id) }))}>
                  ใส่กลับ
                </Button>
              </li>
            ))}
            {Object.entries(swaps).map(([from, to]) => (
              <li key={from}>
                <span>
                  <span className="move-name">{EXERCISE_BY_ID.get(to)?.name ?? to}</span>
                  <span className="soft">ใช้แทน{EXERCISE_BY_ID.get(from)?.name ?? from}</span>
                </span>
                <Button
                  tone="plain"
                  aria-label={`เลิกใช้${EXERCISE_BY_ID.get(to)?.name ?? to}แทน`}
                  onClick={() =>
                    update((s) => {
                      const { [from]: _drop, ...rest } = s.swaps
                      return { ...s, active: null, swaps: rest }
                    })
                  }
                >
                  ยกเลิก
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Backup today={today} />
      <Install />

      <section>
        <h2>แอปนี้ใช้ทำอะไรได้และไม่ได้</h2>
        <p>ใช้ประเมินความพร้อมเบื้องต้นและวางแผนออกกำลังกายเพื่อสุขภาพทั่วไป สำหรับผู้ที่อายุครบ 20 ปีขึ้นไป</p>
        <p>แอปไม่ได้วินิจฉัย รักษา หรือฟื้นฟูโรค และใช้แทนแพทย์ นักกายภาพ หรือครูฝึกไม่ได้ แผนมาจากกฎที่เขียนไว้ตายตัวตามเอกสารด้านล่าง ไม่ได้ใช้ AI</p>
        <details>
          <summary>เอกสารอ้างอิง {Object.keys(SOURCES).length} ฉบับ</summary>
          <ul className="refs">
            {Object.entries(SOURCES).map(([id, s]) => (
              <li key={id}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title}
                  <span className="sr"> (เปิดแท็บใหม่)</span>
                </a>
                <span className="soft">
                  {`${s.by} ${s.year}`.trim()}
                </span>
              </li>
            ))}
          </ul>
        </details>
        <p className="soft">รุ่นของกฎจัดแผน {ENGINE_VERSION}</p>
        <p className="contact">
          <a href={CONTACT} target="_blank" rel="noreferrer">
            แจ้งปัญหาให้ผู้พัฒนา<span className="sr"> (เปิดแท็บใหม่)</span>
          </a>
          <span className="soft">หน้านั้นเปิดให้ทุกคนอ่านได้ อย่าใส่ข้อมูลสุขภาพของคุณ</span>
        </p>
      </section>
    </main>
  )
}

function Backup({ today }: { today: string }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [incoming, setIncoming] = useState<AppState | null>(null)
  const [deleting, setDeleting] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const text = () => backupText(getState(), new Date().toISOString())

  const download = () => {
    const url = URL.createObjectURL(new Blob([text()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `mygyms-${today}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage('สร้างไฟล์สำรองแล้ว ไฟล์นี้มีข้อมูลสุขภาพของคุณ เก็บไว้ในที่ที่คนอื่นเปิดไม่ได้')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text())
      setMessage('คัดลอกข้อมูลสำรองแล้ว วางเก็บไว้ในที่ปลอดภัย')
    } catch {
      setMessage('เบราว์เซอร์ไม่ให้คัดลอก ใช้ปุ่มบันทึกไฟล์แทน')
    }
  }

  return (
    <section>
      <h2>ข้อมูลในเครื่องนี้</h2>
      <p>ทุกอย่างเก็บอยู่ในเบราว์เซอร์ของเครื่องนี้ที่เดียว ถ้าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่องจะหายไป สำรองไว้เดือนละครั้งก็พอ</p>
      <div className="actions">
        <Button tone="plain" onClick={download}>
          บันทึกไฟล์สำรอง
        </Button>
        <Button tone="plain" onClick={() => void copy()}>
          คัดลอกข้อมูลสำรอง
        </Button>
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
            setMessage('')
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
      </div>
      <p role="status" className="soft">
        {message}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Button tone="plain" onClick={() => setDeleting(true)}>
        ถอนความยินยอมและลบข้อมูล
      </Button>

      <Dialog open={incoming !== null} onClose={() => setIncoming(null)} title="แทนที่ข้อมูลในเครื่องนี้">
        {incoming && (
          <>
            <p>
              ไฟล์นี้มีบันทึกการฝึก {incoming.logs.length} ครั้ง และค่าที่วัด {incoming.measures.length} รายการ ข้อมูลที่อยู่ในเครื่องตอนนี้จะถูกแทนที่ทั้งหมด
            </p>
            <p className="soft">คำยืนยันจากแพทย์จะไม่ถูกนำเข้า ต้องยืนยันใหม่ถ้าจำเป็น</p>
            <div className="actions">
              <Button tone="plain" onClick={() => setIncoming(null)}>
                ใช้ข้อมูลเดิม
              </Button>
              <Button
                onClick={() => {
                  update((s) => ({ ...incoming, consentAt: s.consentAt }))
                  setIncoming(null)
                  setMessage('นำเข้าข้อมูลแล้ว')
                }}
              >
                แทนที่ด้วยไฟล์นี้
              </Button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog open={deleting} onClose={() => setDeleting(false)} title="ลบข้อมูลทั้งหมด">
        <p>คำตอบ แผน เป้าหมาย และบันทึกการฝึกทั้งหมดจะถูกลบจากเครื่องนี้ทันทีและกู้คืนไม่ได้ แอปจะจัดแผนให้ไม่ได้จนกว่าคุณจะยินยอมและประเมินใหม่</p>
        <p>ไฟล์สำรองที่คุณบันทึกแยกไว้จะไม่ถูกลบ</p>
        <div className="actions column">
          <Button tone="plain" onClick={download}>
            บันทึกไฟล์สำรองก่อน
          </Button>
          <Button
            onClick={() => {
              setDeleting(false)
              clearDraft()
              resetAll()
              go('today')
            }}
          >
            ลบทั้งหมด
          </Button>
          <Button tone="quiet" onClick={() => setDeleting(false)}>
            ไม่ลบ
          </Button>
        </div>
      </Dialog>
    </section>
  )
}

const installed = () => matchMedia('(display-mode: standalone)').matches

function Install() {
  const [already] = useState(installed)
  if (__SINGLE_FILE__ || already) return null
  return (
    <section>
      <h2>ติดตั้งไว้ในมือถือ</h2>
      <p>ติดตั้งแล้วเปิดใช้ได้แม้ไม่มีเน็ต และข้อมูลไม่ถูกเบราว์เซอร์ลบเองเมื่อไม่ได้เปิดนาน</p>
      <ul>
        <li>iPhone เปิดด้วย Safari แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม” ควรทำก่อนเริ่มกรอกข้อมูล เพราะแอปบนหน้าจอโฮมเก็บข้อมูลแยกจาก Safari</li>
        <li>Android เปิดด้วย Chrome แตะเมนูสามจุด แล้วเลือก “ติดตั้งแอป”</li>
      </ul>
    </section>
  )
}
