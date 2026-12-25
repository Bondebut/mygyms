/** สร้างหน้ารวมภาพท่าทั้งหมดเพื่อตรวจด้วยตา: node scripts/contact-sheet.ts <ไฟล์ปลายทาง.html> */
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const out = process.argv[2]
if (!out) throw new Error('ระบุไฟล์ปลายทาง')
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { EXERCISES } = (await server.ssrLoadModule('/src/domain/exercises.ts')) as typeof import('../src/domain/exercises')
const { FigureStill } = (await server.ssrLoadModule('/src/ui/figure/Figure.tsx')) as typeof import('../src/ui/figure/Figure')
const { renderToStaticMarkup } = await import('react-dom/server')
const { createElement } = await import('react')
const cells = EXERCISES.map(
  (e) =>
    `<figure><div>${renderToStaticMarkup(createElement(FigureStill, { id: e.id, at: 0 }))}${renderToStaticMarkup(createElement(FigureStill, { id: e.id, at: 1 }))}</div><figcaption>${e.id}</figcaption></figure>`,
)
const css = `${readFileSync('src/styles/app.css', 'utf8')}
body{margin:8px;font-size:12px;display:grid;grid-template-columns:repeat(6,1fr);gap:6px}figure{border:1px solid var(--line)}figure div{display:flex}`
writeFileSync(out, `<!doctype html><meta charset=utf-8><style>${css}</style>${cells.join('')}`)
await server.close()
