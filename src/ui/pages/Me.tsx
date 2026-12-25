import { useState, type ReactNode } from 'react'
import { DAY_SHORT, thaiDate } from '../../domain/dates'
import { EXERCISE_BY_ID } from '../../domain/exercises'
import { ENGINE_VERSION } from '../../domain/plan'
import type { AppState, Profile } from '../../domain/schema'
import { SOURCES } from '../../domain/sources'
import { settle } from '../../state/derive'
import { update } from '../../state/store'
import { ClearanceForm } from '../Clearance'
import { DeleteAll, ImportBackup, canDownload, currentBackup, downloadBackup } from '../Data'
import { installed } from '../installed'
import { Button, PageTitle } from '../kit'
import { go } from '../route'
import { CONDITION_TEXT, FALL_TEXT, GEAR_TEXT, INTENSITY_TEXT, LIMIT_TEXT, MED_SHORT, MODALITY_TEXT, factLines } from '../text'
import { Vitals } from '../Vitals'

export const CONTACT = 'https://github.com/Bondebut/mygyms/issues'

const join = (list: string[], none: string) => (list.length ? list.join(', ') : none)

function rows(p: Profile): { step: number; name: string; text: string }[] {
  const { body, health, fitness, setup } = p
  return [
    { step: 0, name: 'ตัวคุณ', text: `เกิด พ.ศ. ${body.birthYear + 543} สูง ${body.heightCm} ซม. หนัก ${body.weightKg} กก.${body.waistCm ? ` เอว ${body.waistCm} ซม.` : ''}` },
    { step: 1, name: 'อาการ', text: health.symptoms.length || health.urgent.length ? `แจ้งไว้ ${health.symptoms.length + health.urgent.length} ข้อ` : 'ไม่มี' },
    { step: 2, name: 'โรคและยา', text: join([...health.conditions.map((c) => CONDITION_TEXT[c]), ...health.meds.map((m) => MED_SHORT[m])], 'ไม่มี') },
    { step: 3, name: 'การออกแรงและการทรงตัว', text: `สัปดาห์ละ ${fitness.activeDays} วัน${fitness.activeDays ? ` วันละ ${fitness.activeMinutes} นาที` : ''} ${join(health.falls.map((f) => FALL_TEXT[f]), '')}` },
    { step: 4, name: 'ส่วนที่ต้องระวัง', text: join(fitness.limitations.map((l) => `${LIMIT_TEXT[l.part]}${l.now ? ' (ยังเจ็บ)' : ''}`), 'ไม่มี') },
    { step: 5, name: 'อุปกรณ์และคาร์ดิโอ', text: `${join(setup.equipment.map((e) => GEAR_TEXT[e]), 'ไม่มีอุปกรณ์')} คาร์ดิโอแบบ${MODALITY_TEXT[setup.modality]}` },
    { step: 6, name: 'วันและเวลา', text: `${[1, 2, 3, 4, 5, 6, 0].filter((d) => setup.days.includes(d)).map((d) => DAY_SHORT[d]).join(' ')} ครั้งละ ${setup.minutes} นาที` },
  ]
}

export function Me({ state, today, update: appUpdate }: { state: AppState; today: string; update: ReactNode }) {
  const { profile, clearance, excluded, swaps } = state
  const [vitals, setVitals] = useState(false)
  const [doctor, setDoctor] = useState(false)
  return (
    <main className="wrap stack panels">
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
          {(clearance || factLines(profile).length > 0) && (
            <>
              <Button tone="plain" onClick={() => setDoctor(!doctor)} aria-expanded={doctor}>
                {doctor ? 'ปิดแบบฟอร์มคำอนุญาต' : clearance ? 'อัปเดตคำอนุญาตจากแพทย์' : 'เพิ่มคำอนุญาตจากแพทย์'}
              </Button>
              {doctor && <ClearanceForm today={today} onSaved={() => setDoctor(false)} />}
            </>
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
                <Button tone="plain" aria-label={`ใส่${EXERCISE_BY_ID.get(id)?.name ?? id}ในแผนได้อีก`} onClick={() => update((s) => {
                  const b = settle(s, today)
                  return { ...b, excluded: b.excluded.filter((x) => x !== id) }
                })}>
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
                      const b = settle(s, today)
                      const { [from]: _drop, ...rest } = b.swaps
                      return { ...b, swaps: rest }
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
        {!__SINGLE_FILE__ && (
          <a href="./licenses.txt" target="_blank" rel="noreferrer">
            สัญญาอนุญาตของฟอนต์และไลบรารี<span className="sr"> (เปิดแท็บใหม่)</span>
          </a>
        )}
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
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(currentBackup())
      setMessage('คัดลอกข้อมูลสำรองแล้ว วางเก็บไว้ในที่ปลอดภัย')
    } catch {
      setMessage(canDownload ? 'เบราว์เซอร์ไม่ให้คัดลอก ใช้ปุ่มบันทึกไฟล์แทน' : 'เบราว์เซอร์ไม่ให้คัดลอก')
    }
  }
  return (
    <section>
      <h2>ข้อมูลในเครื่องนี้</h2>
      <p>ทุกอย่างเก็บอยู่ในเบราว์เซอร์ของเครื่องนี้ที่เดียว ถ้าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่องจะหายไป สำรองไว้เดือนละครั้งก็พอ</p>
      <div className="actions">
        {canDownload && (
          <Button
            tone="plain"
            onClick={() => {
              downloadBackup(today)
              setMessage('สร้างไฟล์สำรองแล้ว ไฟล์นี้มีข้อมูลสุขภาพของคุณ เก็บไว้ในที่ที่คนอื่นเปิดไม่ได้')
            }}
          >
            บันทึกไฟล์สำรอง
          </Button>
        )}
        <Button tone="plain" onClick={() => void copy()}>
          คัดลอกข้อมูลสำรอง
        </Button>
        <ImportBackup onDone={() => setMessage('นำเข้าข้อมูลแล้ว')} />
      </div>
      <p role="status" className="soft">
        {message}
      </p>
      <DeleteAll today={today} />
    </section>
  )
}

function Install() {
  const [already] = useState(installed)
  if (__SINGLE_FILE__ || already) return null
  return (
    <section>
      <h2>ติดตั้งไว้ในมือถือ</h2>
      <p>ติดตั้งแล้วเปิดใช้ได้แม้ไม่มีเน็ต และเบราว์เซอร์มีโอกาสล้างข้อมูลเองน้อยลง</p>
      <ul>
        <li>iPhone เปิดด้วย Safari แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม” แอปบนหน้าจอโฮมเก็บข้อมูลแยกจาก Safari จึงต้องกด “บันทึกไฟล์สำรอง” ก่อนติดตั้ง จากนั้นเปิดแอปจากหน้าจอโฮม แล้วกด “นำเข้าไฟล์สำรอง” ที่ขั้นแรกของแบบประเมิน</li>
        <li>Android เปิดด้วย Chrome แตะเมนูสามจุด แล้วเลือก “ติดตั้งแอป”</li>
      </ul>
    </section>
  )
}
