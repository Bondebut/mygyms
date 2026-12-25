import { BMI_LABEL, LEVEL_LABEL, bmi, bmiClass, hrZones, strengthLevel, waistHigh, weeklyActiveMinutes } from '../../domain/assessment'
import type { Profile } from '../../domain/schema'
import type { Permit } from '../../domain/screening'
import { Button, PageTitle, ReasonList, SourceLink } from '../kit'
import { go } from '../route'
import { INTENSITY_TEXT } from '../text'

const BANDS = [
  { to: 18.5, name: 'น้อย' },
  { to: 23, name: 'ปกติ' },
  { to: 25, name: 'เกิน' },
  { to: 30, name: 'อ้วน' },
  { to: 40, name: 'อ้วนมาก' },
] as const

/** แถบบอกตำแหน่ง BMI บนเกณฑ์ไทย */
function BmiScale({ v }: { v: number }) {
  const lo = 15
  const x = (n: number) => ((Math.min(40, Math.max(lo, n)) - lo) / (40 - lo)) * 300
  return (
    <svg className="bmi" viewBox="0 0 300 46" role="img" aria-label={`BMI ${v.toFixed(1)} อยู่ในช่วง${BMI_LABEL[bmiClass(v)]}`}>
      {BANDS.map((b, i) => {
        const from = i ? (BANDS[i - 1]?.to ?? lo) : lo
        return (
          <g key={b.name}>
            <rect className={bmiClass(v) === bmiClass((from + b.to) / 2) ? 'band on' : 'band'} x={x(from) + 1} y="16" width={x(b.to) - x(from) - 2} height="10" />
            <text x={(x(from) + x(b.to)) / 2} y="42">
              {b.name}
            </text>
          </g>
        )
      })}
      <path className="pin" d={`M${x(v)} 14l-6 -10h12z`} />
    </svg>
  )
}

export function Result({ profile, permit, hasGoal }: { profile: Profile; permit: Permit; hasGoal: boolean }) {
  const { body, fitness } = profile
  const v = bmi(body)
  const waist = waistHigh(body)
  const zones = hrZones(permit.age, body.restingHr)
  const active = weeklyActiveMinutes(fitness)
  const level = strengthLevel(fitness)
  const later = permit.vigorousFromWeek !== null && permit.vigorousFromWeek > 1 ? permit.vigorousFromWeek : null
  const now = later === null ? permit.ceiling : 'moderate'
  return (
    <main className="wrap stack panels">
      <PageTitle focusKey="result">ผลประเมินของคุณ</PageTitle>

      <section className="verdict sky">
        <p className="big">เริ่มออกกำลังกายได้ ที่ระดับ{INTENSITY_TEXT[now].name}</p>
        <p>
          ระดับนี้คือ{INTENSITY_TEXT[now].feel}
          {later !== null && ` ถ้าฝึกต่อเนื่อง เพิ่มช่วงหนักได้ตั้งแต่สัปดาห์ที่ ${later}`}
        </p>
      </section>

      {permit.notes.length > 0 && (
        <section>
          <h2>เรื่องที่แผนจะระวังให้</h2>
          <ReasonList items={permit.notes} />
        </section>
      )}

      <section>
        <h2>ร่างกายตอนนี้</h2>
        <dl className="facts">
          {permit.weightTalkOk && !permit.pregnant && (
            <div>
              <dt>ดัชนีมวลกาย (BMI)</dt>
              <dd>
                {v.toFixed(1)} {BMI_LABEL[bmiClass(v)]}
                <BmiScale v={v} />
                <span className="soft">BMI แยกกล้ามเนื้อกับไขมันไม่ได้ ใช้ดูคร่าวๆ ร่วมกับรอบเอว</span>
                <SourceLink id="thaiBmi" />
              </dd>
            </div>
          )}
          {permit.weightTalkOk && !permit.pregnant && waist !== null && (
            <div>
              <dt>รอบเอว</dt>
              <dd>
                {body.waistCm} ซม. {waist ? 'เกินเกณฑ์' : 'อยู่ในเกณฑ์'}
                <span className="soft">เกณฑ์คือไม่เกินครึ่งหนึ่งของส่วนสูง{body.sex === 'male' ? ' และไม่ถึง 90 ซม.' : body.sex === 'female' ? ' และไม่ถึง 80 ซม.' : ''}</span>
              </dd>
            </div>
          )}
          <div>
            <dt>คาร์ดิโอต่อสัปดาห์</dt>
            <dd>
              {active} นาที
              <span className="soft">{active >= 150 ? 'ถึงเป้าที่ WHO แนะนำแล้ว คืออย่างน้อย 150 นาที' : `WHO แนะนำอย่างน้อย 150 นาที แผนจะค่อยๆ เพิ่มให้`}</span>
              <SourceLink id="who" />
            </dd>
          </div>
          <div>
            <dt>พื้นฐานการฝึกกล้ามเนื้อ</dt>
            <dd>{LEVEL_LABEL[level]}</dd>
          </div>
          <div>
            <dt>ชีพจรเป้าหมาย</dt>
            {permit.heartRateOk ? (
              <dd>
                ปานกลาง {zones.moderate[0]} ถึง {zones.moderate[1]} ครั้งต่อนาที
                {permit.ceiling === 'vigorous' && (
                  <>
                    <br />
                    หนัก {zones.vigorous[0]} ถึง {zones.vigorous[1]} ครั้งต่อนาที
                  </>
                )}
                <span className="soft">คำนวณจากอายุ{zones.personal ? 'และชีพจรขณะพัก' : ''} คลาดเคลื่อนได้ราว 10 ครั้ง ให้เชื่อความรู้สึกของตัวเองก่อน</span>
                <SourceLink id="hrmax" />
              </dd>
            ) : (
              <dd>
                ใช้ความรู้สึกแทนชีพจร
                <span className="soft">{permit.pregnant ? 'ช่วงตั้งครรภ์ชีพจรเปลี่ยนไปจากปกติ' : 'ยาที่ใช้อยู่ทำให้หัวใจเต้นช้าลง ตัวเลขชีพจรจึงบอกความหนักไม่ได้'} ให้ดูว่ายังพูดเป็นประโยคได้หรือไม่</span>
                <SourceLink id={permit.pregnant ? 'pregnancy' : 'betaBlocker'} />
              </dd>
            )}
          </div>
        </dl>
      </section>

      <div className="actions">
        {hasGoal ? <Button onClick={() => go('today')}>ไปที่แผนวันนี้</Button> : <Button onClick={() => go('templates')}>เลือกแผนฝึก</Button>}
      </div>
    </main>
  )
}
