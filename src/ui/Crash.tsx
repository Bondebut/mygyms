import { Component, type ReactNode } from 'react'
import { toIsoDate } from '../domain/dates'
import { canDownload, downloadBackup } from './Data'
import { Button } from './kit'

/** หน้าจอพังต้องยังเอาข้อมูลออกได้ และต้องไม่มีแผนค้างให้ทำตาม */
export class Crash extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="wrap narrow stack">
        <h1>แอปทำงานผิดพลาด</h1>
        <p>ข้อมูลของคุณยังอยู่ในเครื่อง ลองกลับไปหน้าแรก {canDownload && 'ถ้ายังเป็นเหมือนเดิมให้บันทึกไฟล์สำรองไว้ก่อน'}</p>
        <div className="actions">
          <Button
            onClick={() => {
              location.hash = 'today'
              location.reload()
            }}
          >
            กลับหน้าแรก
          </Button>
          {canDownload && (
            <Button tone="plain" onClick={() => downloadBackup(toIsoDate(new Date()))}>
              บันทึกไฟล์สำรอง
            </Button>
          )}
        </div>
      </main>
    )
  }
}
