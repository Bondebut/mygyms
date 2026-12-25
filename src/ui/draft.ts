/** คำตอบที่ยังกรอกไม่จบ เก็บเฉพาะแท็บนี้และหายไปเมื่อปิดแท็บ */
const KEY = 'mygyms:draft'

export function readDraft(): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export function saveDraft(value: unknown): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // เก็บร่างไม่ได้ก็ยังตอบต่อได้
  }
}

export function clearDraft(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ไม่มีที่เก็บก็ไม่มีอะไรให้ลบ
  }
}
