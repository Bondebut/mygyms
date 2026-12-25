// เก็บไฟล์ของแอปไว้ใช้ตอนไม่มีเน็ต ไม่แตะข้อมูลของผู้ใช้
const VERSION = '__VERSION__'
const PRECACHE = ['__PRECACHE__']
const CACHE = `mygyms-${VERSION}`

self.addEventListener('install', (event) => {
  // ขอไฟล์จากเซิร์ฟเวอร์ตรงๆ ถ้าได้หน้าเก่าจากแคชของเบราว์เซอร์ จะชี้ไปไฟล์ที่ไม่มีแล้ว
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mygyms-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// เวอร์ชันใหม่จะรอจนผู้ใช้กดอัปเดต เพื่อไม่ให้หน้าเปลี่ยนกลางการฝึก
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = request.mode === 'navigate' && !request.url.endsWith('.txt') ? './index.html' : request
      // ไฟล์ทุกตัวมีรหัสเนื้อหาในชื่อ จึงข้าม Vary ได้ ถ้าไม่ข้าม โฮสต์ที่ส่ง Vary: Origin จะทำให้เปิดแบบไม่มีเน็ตไม่ได้
      return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request)
    }),
  )
})
