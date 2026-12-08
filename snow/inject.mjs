// Nối vào cổng debug của Orca rồi nhét snow.js vào mọi cửa sổ giao diện (renderer) của nó.
// Không sửa gì bên trong Orca.app: đóng Orca là hết tuyết. Chạy: node inject.mjs [port]
import { buildSource } from './build-source.mjs'

const PORT = Number(process.argv[2] ?? process.env.ORCA_NOEL_PORT ?? 9333)
const HOST = '127.0.0.1'
const POLL_MS = 2000
// Orca thoát thì cổng đóng; chờ 5 lần liên tiếp (~10s) để chịu được lúc Orca đang reload cửa sổ.
const MAX_MISSES = 5

const source = await buildSource()
const attached = new Map() // targetId -> WebSocket

// Chỉ nhắm renderer của Orca (file:// hoặc localhost khi dev). Trang web ngoài trong browser
// tích hợp của Orca, devtools:// và about:blank thì bỏ qua để tuyết không dính vào đó.
function isOrcaRenderer(target) {
  if (target.type !== 'page') return false
  try {
    const url = new URL(target.url)
    return url.protocol === 'file:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

function attach(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  attached.set(target.id, ws)
  let id = 0
  const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }))

  ws.addEventListener('open', () => {
    send('Page.enable')
    // Cửa sổ reload thì script tự chạy lại; evaluate lo trang đang mở sẵn.
    send('Page.addScriptToEvaluateOnNewDocument', { source })
    send('Runtime.evaluate', { expression: source })
    console.log(`[noel] snow on: ${target.title || target.url}`)
  })
  ws.addEventListener('close', () => attached.delete(target.id))
  ws.addEventListener('error', () => ws.close())
}

let misses = 0
async function poll() {
  try {
    const res = await fetch(`http://${HOST}:${PORT}/json`)
    const targets = await res.json()
    misses = 0
    for (const target of targets) {
      if (isOrcaRenderer(target) && !attached.has(target.id)) attach(target)
    }
  } catch {
    if (++misses >= MAX_MISSES) {
      console.log('[noel] Orca đã đóng, thoát.')
      process.exit(0)
    }
  }
}

console.log(`[noel] chờ Orca ở ${HOST}:${PORT} …`)
await poll()
setInterval(poll, POLL_MS)
