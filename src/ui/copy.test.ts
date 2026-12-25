import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.ts', '/index.html', '/public/manifest.webmanifest'], { query: '?raw', import: 'default', eager: true })

/** ข้อความที่ผู้ใช้เห็น ตัดคอมเมนต์ในโค้ดออก */
const lines = Object.entries(sources).flatMap(([f, code]) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((text) => ({ f, text: text.replace(/(^|\s)\/\/.*$/, '') }))
    .filter((l) => /[ก-๙]/.test(l.text)),
)

// คำที่ทำให้แอปดูเหมือนเครื่องมือแพทย์ ใช้ได้เฉพาะในประโยคปฏิเสธ
const MEDICAL = /วินิจฉัย|บำบัด|บรรเทา|ป้องกันโรค|หายจากโรค|รักษาโรค|รักษาอาการ|ฟื้นฟูโรค|ฟื้นฟูผู้ป่วย/
const DENIAL = /ไม่ได้วินิจฉัย/

describe('ข้อความในแอป', () => {
  it('อ่านไฟล์มาตรวจได้จริง', () => expect(lines.length).toBeGreaterThan(500))
  it('ไม่อ้างผลทางการแพทย์', () => {
    expect(lines.filter((l) => MEDICAL.test(l.text) && !DENIAL.test(l.text)).map((l) => `${l.f}: ${l.text.trim()}`)).toEqual([])
  })
  it('ไม่อ้างการรับรองที่ไม่มี', () => {
    expect(lines.filter((l) => /ได้รับการรับรอง|รับรองโดย|ผ่านมาตรฐาน|ปลอดภัย 100|รับประกัน/.test(l.text)).map((l) => l.text.trim())).toEqual([])
  })
  it('ไม่มีขีดยาวหรือลูกศรในประโยค', () => {
    expect(lines.filter((l) => /[—→]/.test(l.text)).map((l) => `${l.f}: ${l.text.trim()}`)).toEqual([])
  })
})
