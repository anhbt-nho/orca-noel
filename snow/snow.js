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
      // Ảnh cây chổi cho hoạt ảnh quét; lỗi thì worker tự vẽ chổi bằng path.
      if (window.__noelBroom)
        fetch(window.__noelBroom)
          .then(r => r.blob())
          .then(createImageBitmap)
          .then(bitmap => worker.postMessage({ type: 'broom', bitmap }, [bitmap]))
          .catch(error => console.warn('[noel] không nạp được ảnh chổi:', error))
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
  // Điều khiển: khối "❄ Orca Noel" trên thanh trạng thái (bấm mở menu, kéo để dời chỗ) và/hoặc phím ⌃⌥S/C/L.
  // Chọn lúc chạy bằng ORCA_NOEL_CONTROLS = both (mặc định) | block | keys; phím tắt bật/tắt được ngay trong menu
  // (nhớ qua lần mở sau), mặc định theo ORCA_NOEL_KEYS (1 = bật).
  const config = window.__noelConfig ?? {}
  const mode = ['both', 'block', 'keys'].includes(config.controls) ? config.controls : 'both'
  const storedKeys = localStorage.getItem('noelKeys')
  let keysOn = mode === 'keys' || (storedKeys === null ? config.keys !== false : storedKeys === '1')

  // Nghe ở pha capture: xterm của Orca xử lý keydown ngay trên ô nhập ẩn của nó và chặn nổi bọt, nên listener
  // thường không bao giờ nhận được phím khi con trỏ đang trong terminal. Capture chạy trước nó; phím của mình
  // bị chặn luôn để terminal không gửi Ctrl+Alt+C xuống shell như một ký tự điều khiển.
  window.addEventListener(
    'keydown',
    e => {
      if (!keysOn || !e.ctrlKey || !e.altKey || !['KeyS', 'KeyC', 'KeyL'].includes(e.code)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.code === 'KeyS') toggle()
      else if (e.code === 'KeyC') clear()
      else toggleLights()
    },
    true,
  )

  function setKeys(on) {
    keysOn = on
    localStorage.setItem('noelKeys', on ? '1' : '0')
  }

  // Khối nằm gọn trong thanh trạng thái (cao bằng thanh), mặc định ở giữa vì chỗ đó Orca để trống. Kéo để dời;
  // vị trí lưu theo tỉ lệ chiều ngang + khoảng cách tới đáy, nên đổi cỡ cửa sổ không bị văng ra ngoài.
  function mountBlock() {
    const root = document.createElement('div')
    root.style.cssText =
      'position:fixed;z-index:2147483647;font:600 12px -apple-system,system-ui,sans-serif;user-select:none;' +
      '-webkit-app-region:no-drag;transform:translateX(-50%);'
    const pill = document.createElement('div')
    pill.innerHTML = '<span style="font-size:15px;line-height:1">❄</span><span>Orca Noel</span>'
    pill.title = 'Orca Noel: click for the menu, drag to move, double-click to reset'
    pill.style.cssText =
      'display:flex;align-items:center;gap:6px;padding:0 12px;border-radius:999px;cursor:pointer;white-space:nowrap;' +
      'color:#fff;background:linear-gradient(90deg,#1f6f4a,#b3263a);box-shadow:0 1px 6px rgba(0,0,0,.35);' +
      'opacity:.85;transition:opacity .15s;'
    const menu = document.createElement('div')
    menu.style.cssText =
      'display:none;position:absolute;left:50%;transform:translateX(-50%);min-width:210px;padding:5px;border-radius:10px;' +
      'background:rgba(24,28,36,.97);color:#eee;font-weight:400;font-size:13px;box-shadow:0 8px 28px rgba(0,0,0,.45);'
    const open = () => menu.style.display !== 'none'
    const hide = () => {
      menu.style.display = 'none'
      pill.style.opacity = '.85'
    }
    const item = (run, closeAfter = false) => {
      const row = document.createElement('div')
      row.style.cssText = 'display:flex;justify-content:space-between;gap:16px;padding:7px 10px;border-radius:6px;cursor:pointer;white-space:nowrap;'
      row.onmouseenter = () => (row.style.background = 'rgba(255,255,255,.12)')
      row.onmouseleave = () => (row.style.background = '')
      row.onclick = e => {
        e.stopPropagation()
        run()
        if (closeAfter) hide()
        else render()
      }
      menu.appendChild(row)
      return row
    }
    const label = (row, text, hint) =>
      (row.innerHTML = `<span>${text}</span><span style="opacity:.5">${keysOn && hint ? hint : ''}</span>`)
    const rowSnow = item(toggle)
    const rowClear = item(clear, true)
    const rowLights = item(toggleLights)
    const line = document.createElement('div')
    line.style.cssText = 'height:1px;margin:4px 6px;background:rgba(255,255,255,.12);'
    menu.appendChild(line)
    const rowKeys = item(() => setKeys(!keysOn))
    function render() {
      label(rowSnow, enabled ? 'Turn snow off' : 'Turn snow on', '⌃⌥S')
      label(rowClear, 'Sweep the snow', '⌃⌥C')
      rowClear.style.display = enabled ? '' : 'none'
      label(rowLights, lightsOn ? 'Turn lights off' : 'Turn lights on', '⌃⌥L')
      rowKeys.innerHTML = `<span>Shortcuts ⌃⌥S / C / L</span><span style="opacity:.7">${keysOn ? 'On' : 'Off'}</span>`
    }

    // Vị trí: x = tỉ lệ chiều ngang tâm khối, y = khoảng từ đáy tới đáy khối. Mặc định giữa thanh trạng thái.
    let pos = null
    try {
      pos = JSON.parse(localStorage.getItem('noelBlockPos'))
    } catch {}
    function place() {
      const bar = measureGround()
      const h = Math.max(22, bar ? bar - 2 : 26)
      pill.style.height = `${h}px`
      const x = Math.min(0.98, Math.max(0.02, pos?.x ?? 0.5))
      const y = pos?.y ?? (bar ? 1 : 6)
      root.style.left = `${x * window.innerWidth}px`
      root.style.bottom = `${Math.max(0, Math.min(window.innerHeight - h, y))}px`
      // Menu mở lên nếu khối ở nửa dưới, mở xuống nếu ở nửa trên.
      const upward = y < window.innerHeight / 2
      menu.style.bottom = upward ? `${h + 6}px` : ''
      menu.style.top = upward ? '' : `${h + 6}px`
    }

    let drag = null
    pill.addEventListener('pointerdown', e => {
      if (e.button !== 0) return
      e.stopPropagation()
      const rect = root.getBoundingClientRect()
      drag = { sx: e.clientX, sy: e.clientY, cx: rect.left + rect.width / 2, by: window.innerHeight - rect.bottom, moved: false }
      pill.setPointerCapture(e.pointerId)
    })
    pill.addEventListener('pointermove', e => {
      if (!drag) return
      const dx = e.clientX - drag.sx
      const dy = e.clientY - drag.sy
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      drag.moved = true
      hide()
      pos = { x: (drag.cx + dx) / window.innerWidth, y: drag.by - dy }
      place()
    })
    pill.addEventListener('pointerup', e => {
      if (!drag) return
      const moved = drag.moved
      drag = null
      if (moved) {
        localStorage.setItem('noelBlockPos', JSON.stringify(pos))
        return
      }
      if (open()) return hide()
      render()
      menu.style.display = 'block'
      pill.style.opacity = '1'
    })
    // Bấm đúp: trả khối về giữa thanh trạng thái.
    pill.addEventListener('dblclick', () => {
      pos = null
      localStorage.removeItem('noelBlockPos')
      hide()
      place()
    })
    pill.onmouseenter = () => (pill.style.opacity = '1')
    pill.onmouseleave = () => open() || (pill.style.opacity = '.85')
    window.addEventListener('pointerdown', e => root.contains(e.target) || hide(), true)
    window.addEventListener('resize', place)
    root.append(menu, pill)
    document.documentElement.appendChild(root)
    place()
    setInterval(place, 4000)
  }
  if (mode !== 'keys') {
    if (document.documentElement) mountBlock()
    else document.addEventListener('readystatechange', mountBlock, { once: true })
  }

  window.__noelSnow = { toggle, clear, toggleLights, setKeys, stats, canvas }
})()
