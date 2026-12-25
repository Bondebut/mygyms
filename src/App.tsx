import { useEffect, useState } from 'react'
import { useView } from './state/derive'
import { deleteBrokenCopy, loadStatus, useAppState, useSaved } from './state/store'
import { Button, Icon, markOpened } from './ui/kit'
import { Assess, STEPS } from './ui/pages/Assess'
import { Failed, Gate } from './ui/pages/Gate'
import { GoalPage } from './ui/pages/Goal'
import { Me } from './ui/pages/Me'
import { Plan } from './ui/pages/Plan'
import { Progress } from './ui/pages/Progress'
import { Result } from './ui/pages/Result'
import { SessionPage, Stopped } from './ui/pages/Session'
import { Today } from './ui/pages/Today'
import { Welcome } from './ui/pages/Welcome'
import { useRoute, type Route } from './ui/route'
import { useToday } from './ui/useToday'
import { useUpdate } from './ui/useUpdate'

const NAV = [
  { name: 'today', label: 'วันนี้' },
  { name: 'plan', label: 'แผน' },
  { name: 'progress', label: 'ผลลัพธ์' },
  { name: 'me', label: 'ข้อมูลของฉัน' },
] as const

const TITLES: Record<Route, string> = {
  today: 'วันนี้', plan: 'แผน', progress: 'ผลลัพธ์', me: 'ข้อมูลของฉัน', session: 'ฝึก', assess: 'แบบประเมิน', result: 'ผลประเมิน', goal: 'เป้าหมาย',
}

export function App() {
  const state = useAppState()
  const saved = useSaved()
  const today = useToday()
  const view = useView(state, today)
  const { name, arg } = useRoute()
  const applyUpdate = useUpdate()
  const [broken, setBroken] = useState(loadStatus === 'broken')

  useEffect(markOpened, [])

  useEffect(() => {
    document.title = state.consentAt ? `${TITLES[name]} - MyGyms` : 'MyGyms ผู้ช่วยวางแผนออกกำลังกาย'
  }, [name, state.consentAt])

  const banner = (
    <>
      {!saved && (
        <p className="banner" role="alert">
          เบราว์เซอร์นี้ไม่ให้บันทึกข้อมูล สิ่งที่กรอกจะหายเมื่อปิดหน้านี้ ลองเปิดในหน้าต่างปกติที่ไม่ใช่โหมดส่วนตัว
        </p>
      )}
      {broken && !state.profile && (
        <div className="banner" role="alert">
          <p>
          อ่านข้อมูลเดิมในเครื่องไม่ได้ จึงต้องเริ่มใหม่ แอปเก็บสำเนาของข้อมูลเดิมไว้ในเครื่องแล้ว ถ้ามีไฟล์สำรอง นำเข้าได้ที่ขั้นแรกของแบบประเมิน
          </p>
          <Button
            tone="quiet"
            onClick={() => {
              deleteBrokenCopy()
              setBroken(false)
            }}
          >
            ลบสำเนาที่อ่านไม่ได้
          </Button>
        </div>
      )}
    </>
  )

  if (!state.consentAt) {
    return (
      <>
        {banner}
        <Welcome />
      </>
    )
  }

  const { profile, active } = state
  if (!profile || name === 'assess') {
    const step = arg === '' ? NaN : Number(arg)
    const only = profile && Number.isInteger(step) && step >= 0 && step < STEPS.length ? step : null
    return (
      <>
        {banner}
        <Assess key={`${only}`} today={today} only={only} />
      </>
    )
  }

  const { screening, permit, program, fit, start } = view
  const page = () => {
    if (name === 'session' && arg === 'stopped' && state.holdSince) return <Stopped maternity={profile.health.maternity} />
    if (name === 'me') {
      return (
        <Me
          state={state}
          today={today}
          update={
            applyUpdate && (
              <section className="note">
                <p>มีรุ่นใหม่พร้อมใช้</p>
                <Button tone="plain" onClick={applyUpdate}>
                  อัปเดตตอนนี้
                </Button>
              </section>
            )
          }
        />
      )
    }
    if (name === 'progress') return <Progress state={state} view={view} today={today} />
    if (view.failed) return <Failed />
    if (screening && screening.status !== 'ok') return <Gate key={screening.status} screening={screening} today={today} />
    if (!permit) return <Failed />
    if (name === 'result') return <Result profile={profile} permit={permit} hasGoal={state.goal !== null} />
    if (name === 'goal' || !program || !fit || !start) return <GoalPage profile={profile} permit={permit} today={today} />
    const ready = { ...view, permit, program, fit, start }
    if (name === 'session') return <SessionPage view={ready} state={state} profile={profile} id={arg} />
    if (name === 'plan') return <Plan view={ready} />
    return <Today view={ready} state={state} />
  }

  // ระหว่างฝึกไม่มีเมนู เพื่อไม่ให้แตะออกโดยไม่ตั้งใจ
  const training = name === 'session' && active !== null && screening?.status === 'ok'
  return (
    <div className={training ? 'app training' : 'app'}>
      {banner}
      {!training && (
        <nav className="tabs" aria-label="เมนูหลัก">
          {NAV.map((n) => (
            <a key={n.name} href={`#${n.name}`} aria-current={name === n.name ? 'page' : undefined}>
              <Icon name={n.name} />
              {n.label}
            </a>
          ))}
        </nav>
      )}
      {page()}
    </div>
  )
}
