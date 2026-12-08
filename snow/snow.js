// Phần chạy ở main thread: gắn 1 canvas phủ cả cửa sổ (pointer-events none nên không chặn click/gõ phím),
// giao quyền vẽ cho worker qua OffscreenCanvas và điều khiển bật/tắt. Mô phỏng nằm ở snow-worker.js.
// Được inject qua CDP bởi inject.mjs (kèm window.__noelWorkerSource); chạy lại an toàn nhờ guard __noelSnow.
(() => {
  if (window.__noelSnow) return

  // Overlay tuyết không cần nét theo màn retina: DPR 1 giảm 4 lần số pixel phải raster/ghép lớp mỗi frame.
  const MAX_DPR = 1
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646;'

  let worker = null
  let enabled = true
  // Dây đèn mặc định TẮT (có thể che mép trên thanh tab); lựa chọn được nhớ qua lần mở sau.
  let lightsOn = localStorage.getItem('noelLights') === '1'

  const size = () => ({
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, MAX_DPR),
  })
  // Ẩn cửa sổ / bật giảm chuyển động / người dùng tắt thì dừng vòng lặp, khỏi đốt CPU khi không ai nhìn.
  const sync = () => worker?.postMessage({ type: 'run', on: enabled && !document.hidden && !reduceMotion.matches })

  function toggle() {
    enabled = !enabled
    canvas.style.display = enabled ? '' : 'none'
    sync()
    return enabled
  }

  const clear = () => worker?.postMessage({ type: 'clear' })

  // Đọc thống kê khung hình từ worker (xem snow-worker.js): window.__noelSnow.stats().then(console.log)
  const stats = () =>
    new Promise(resolve => {
      const onMessage = e => {
        if (e.data?.type !== 'stats') return
        worker.removeEventListener('message', onMessage)
        resolve(e.data)
      }
      worker.addEventListener('message', onMessage)
      worker.postMessage({ type: 'stats' })
    })

  function toggleLights() {
    lightsOn = !lightsOn
    localStorage.setItem('noelLights', lightsOn ? '1' : '0')
    worker?.postMessage({ type: 'lights', on: lightsOn })
    return lightsOn
  }

  // Nền sáng hay tối: đọc độ sáng của --background (Orca đặt biến này cho cả theme plugin lẫn có sẵn, mọi định dạng
  // màu đều qua được canvas). Không có biến (trang thử nghiệm) thì dựa vào class "dark" trên <html>.
  function themeName() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
    if (!raw) return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    probe.fillStyle = raw
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
    // Ngưỡng 128 là điểm giữa thang 0–255 của công thức độ sáng cảm nhận (0,299R + 0,587G + 0,114B).
    return 0.299 * r + 0.587 * g + 0.114 * b > 128 ? 'light' : 'dark'
  }

  // Chiều cao thanh dưới cùng (thanh trạng thái của Orca, 24px): tuyết đọng lên trên nó thay vì đè mất chữ.
  // Tìm ngược từ phần tử ở đáy cửa sổ lên tới tổ tiên rộng ≥90% cửa sổ, sát đáy và thấp ≤48px; thanh cao hơn
  // 48px thì coi như là vùng nội dung chứ không phải thanh. Không tìm thấy (thanh bị ẩn) thì tuyết đọng sát đáy.
  const MAX_BAR_HEIGHT = 48
  function measureGround() {
    const w = window.innerWidth
    const h = window.innerHeight
    let el = document.elementFromPoint(w / 2, h - 3)
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const rect = el.getBoundingClientRect()
      if (rect.width >= w * 0.9 && rect.bottom >= h - 1 && rect.height <= MAX_BAR_HEIGHT) return Math.round(rect.height)
    }
    return 0
  }

  // Chỉ gửi khi đổi: giao diện Orca dựng sau khi script chạy, và người dùng có thể đổi theme / ẩn thanh trạng thái
  // bất cứ lúc nào, nên đo lại theo chu kỳ (4 giây: đủ để thấy thay đổi, mà một lần đo gần như không tốn gì).
  let lastTheme = ''
  let lastGround = -1
  function syncLayout() {
    if (!worker) return
    const name = themeName()
    if (name !== lastTheme) {
      lastTheme = name
      worker.postMessage({ type: 'theme', name })
    }
    const ground = measureGround()
    if (ground !== lastGround) {
      lastGround = ground
      worker.postMessage({ type: 'ground', offset: ground })
    }
  }

  // Chạy qua addScriptToEvaluateOnNewDocument thì lúc này <html> chưa có: gắn canvas khi DOM sẵn sàng.
  function mount() {
    try {
      document.documentElement.appendChild(canvas)
      const offscreen = canvas.transferControlToOffscreen()
      const url = URL.createObjectURL(new Blob([window.__noelWorkerSource], { type: 'text/javascript' }))
      worker = new Worker(url)
      // Lỗi trong worker không tự hiện đâu cả (tuyết chỉ lặng lẽ ngừng vẽ), nên đưa ra console để dễ lần.
      worker.addEventListener('error', e => console.warn('[noel] lỗi worker:', e.message, `dòng ${e.lineno}`))
      worker.postMessage({ type: 'init', canvas: offscreen, ...size() }, [offscreen])
      sync()
      worker.postMessage({ type: 'lights', on: lightsOn })
      syncLayout()
      setInterval(syncLayout, 4000)
      new MutationObserver(syncLayout).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] })
    } catch (error) {
      canvas.remove()
      console.warn('[noel] không khởi động được worker tuyết:', error)
    }
  }

  if (document.documentElement) mount()
  else document.addEventListener('readystatechange', mount, { once: true })

  // Gửi vị trí chuột cho worker để tuyết né; tối đa ~30 lần/giây (33ms) vì worker chỉ cần biết con trỏ ở khoảng nào.
  let lastPointer = 0
  window.addEventListener(
    'pointermove',
    e => {
      const now = performance.now()
      if (e.pointerType !== 'mouse' || now - lastPointer < 33) return
      lastPointer = now
      worker?.postMessage({ type: 'pointer', x: e.clientX, y: e.clientY })
    },
    { capture: true, passive: true },
  )

  window.addEventListener('resize', () => {
    worker?.postMessage({ type: 'resize', ...size() })
    syncLayout()
  })
  document.addEventListener('visibilitychange', sync)
  reduceMotion.addEventListener('change', sync)
  // Ctrl+Alt+S bật/tắt tuyết khi đang cần tập trung; Ctrl+Alt+C quét sạch tuyết đã đọng ở đáy;
  // Ctrl+Alt+L bật/tắt dây đèn.
  // Nghe ở pha capture: xterm của Orca xử lý keydown ngay trên ô nhập ẩn của nó và chặn nổi bọt, nên listener
  // thường không bao giờ nhận được phím khi con trỏ đang trong terminal. Capture chạy trước nó; phím của mình
  // bị chặn luôn để terminal không gửi Ctrl+Alt+C xuống shell như một ký tự điều khiển.
  window.addEventListener(
    'keydown',
    e => {
      if (!e.ctrlKey || !e.altKey || !['KeyS', 'KeyC', 'KeyL'].includes(e.code)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.code === 'KeyS') toggle()
      else if (e.code === 'KeyC') clear()
      else toggleLights()
    },
    true,
  )

  window.__noelSnow = { toggle, clear, toggleLights, stats, canvas }
})()
