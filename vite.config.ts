import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

/**
 * หน้าเว็บนี้ไม่คุยกับเซิร์ฟเวอร์อื่นเลย CSP จึงปิดทุกอย่างก่อนแล้วเปิดเฉพาะไฟล์ของตัวเอง
 * connect-src 'self' มีไว้ให้ service worker ดึงไฟล์ของแอปเท่านั้น
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function cspMeta(): Plugin {
  return {
    name: 'mygyms-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  }
}

/** คำอธิบายสำหรับหน้าทดลองแบบไฟล์เดียว ใช้ให้ค้นเจอ ไม่มีข้อมูลของผู้ใช้ */
const PREVIEW_SEARCH =
  'แอปผู้ช่วยออกกำลังกายภาษาไทย ตอบแบบคัดกรองสุขภาพ เลือกแผนสำเร็จรูป 11 แบบหรือให้แอปจัดแผนให้ มีภาพเคลื่อนไหวนำท่า บอกจังหวะและการหายใจ และนับครั้งให้ หน้าตาพื้นสีกระดาษ หัวหน้าไล่สีฟ้าม่วงส้ม การ์ดขาวมุมมน Thai workout planner with plan templates and animated exercise guide.'

function searchMeta(): Plugin {
  return {
    name: 'mygyms-search',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('</title>', `</title>\n    <meta name="claude:search" content="${PREVIEW_SEARCH}" />`),
  }
}

/** เติมรายชื่อไฟล์ที่ต้องเก็บไว้ใช้ออฟไลน์ลงใน sw.js หลัง build เสร็จ */
function precacheManifest(): Plugin {
  let outDir = 'dist'
  return {
    name: 'mygyms-precache',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir
    },
    closeBundle() {
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((f) => {
          const p = join(dir, f)
          return statSync(p).isDirectory() ? walk(p) : [p]
        })
      const swPath = join(outDir, 'sw.js')
      const files = walk(outDir)
        .filter((p) => p !== swPath && !/\.(map|woff)$/.test(p) && !p.endsWith('_headers'))
        .sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(readFileSync(f))
      const urls = files.map((f) => './' + relative(outDir, f).split(sep).join('/'))
      const sw = readFileSync(swPath, 'utf8')
        .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("['__PRECACHE__']", JSON.stringify(urls))
      writeFileSync(swPath, sw)
    },
  }
}

export default defineConfig(({ mode }) => {
  const single = mode === 'preview-single'
  return {
    base: './',
    plugins: single ? [react(), searchMeta(), viteSingleFile()] : [react(), cspMeta(), precacheManifest()],
    define: { __SINGLE_FILE__: JSON.stringify(single) },
    build: {
      target: 'es2022',
      outDir: single ? 'dist-preview' : 'dist',
      // ฟอนต์ต้องเป็นไฟล์แยก ไม่ฝังเป็น data: เพราะ CSP อนุญาตเฉพาะ font-src 'self'
      assetsInlineLimit: single ? 100_000_000 : 0,
      modulePreload: { polyfill: false },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
      coverage: { include: ['src/domain/**', 'src/state/**'], reporter: ['text-summary', 'text'] },
    },
  }
})
