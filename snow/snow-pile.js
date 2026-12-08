// Tuyết đọng ở đáy cửa sổ: bản đồ độ cao theo cột. Bông chạm đất thì cộng độ cao vào vài cột kề nhau,
// sau đó mặt tuyết tự dàn phẳng và tan nhẹ. Chạy trong worker cùng snow-worker.js (inject.mjs ghép 2 file).
globalThis.__noelCreatePile = ctx => {
  // Mỗi cột 6px: đủ mịn để mép tuyết gợn nhẹ mà cửa sổ 1500px chỉ cần ~250 cột.
  const COLUMN = 6
  // Lớp tuyết mỏng luôn có sẵn để mép đáy không trống trơn ngay từ đầu.
  const BASE = 1.5
  // Không có trần riêng: để treo máy thì tuyết cứ đọng dần cho tới khi đầy tới đỉnh cửa sổ (maxHeight), và
  // người dùng tự quét bằng ⌃⌥C. Đây là chủ ý (đã từng giới hạn 12px để khỏi che chữ, bị đổi theo yêu cầu).
  // Màu chuyển sắc (trắng → xanh nhạt) chỉ trải trên 40px sát kệ; phần cao hơn trắng hẳn, khỏi kéo dãn theo cả đống.
  const GRADIENT_DEPTH = 40
  // Màu theo nền: trên nền tối tuyết trắng nổi sẵn; trên nền sáng phải có viền xanh đậm hơn mới thấy mép.
  const PALETTES = {
    dark: { top: '#ffffff', bottom: '#cfe6f7', edge: 'rgba(140,175,210,0.9)' },
    light: { top: '#ffffff', bottom: '#d6e8f5', edge: 'rgba(90,135,182,0.95)' },
  }
  // Độ cao cộng vào mỗi đơn vị bán kính bông chạm đất; với mật độ mặc định thì đống tuyết cao thêm ~4px/phút.
  const GAIN = 2.5
  // Một bông rải lên 5 cột (tổng trọng số = 1) để đống tuyết thành gò thay vì cột nhọn.
  const SPREAD = [0.1, 0.2, 0.4, 0.2, 0.1]
  // Tan 0,02px/giây mỗi cột: chậm hơn nhiều so với lúc tuyết rơi nên đống tuyết vẫn đầy dần.
  const MELT = 0.02
  const SMOOTH = 1.5
  // Quét sạch đống tuyết trong 1,6 giây: đủ chậm để thấy cây chổi quét qua, mà không kéo dài tới mức che mất
  // ô nhập ở đáy lâu hơn lúc đang đọng.
  const SWEEP_SECONDS = 1.6

  let heights = new Float32Array(0)
  let width = 0
  let height = 0
  let gradient = null
  let palette = PALETTES.dark
  // Số px từ đáy cửa sổ lên tới "kệ" mà tuyết đọng lên: bằng chiều cao thanh trạng thái để không đè chữ.
  let ground = 0
  // Hoành độ mép quét đang tiến từ trái sang phải; -1 là không đang quét.
  let sweepX = -1
  // Chiều cao cây chổi (px) chọn lúc bắt đầu quét theo đỉnh đống tuyết, để chổi không bị vùi mất.
  let broomSize = 0
  // Ảnh chổi (ImageBitmap từ snow.js); chưa có thì vẽ chổi bằng path.
  let broomImage = null
  let broomTime = 0

  // Chiều cao tối đa của đống tuyết: từ kệ (trên thanh trạng thái) lên tới đỉnh cửa sổ.
  const maxHeight = () => Math.max(BASE, height - ground)
  const column = x => Math.max(0, Math.min(heights.length - 1, Math.floor(x / COLUMN)))

  function reset(w, h) {
    width = w
    height = h
    heights = new Float32Array(Math.ceil(w / COLUMN) + 1).fill(BASE)
    buildGradient()
  }

  function buildGradient() {
    const floor = height - ground
    gradient = ctx.createLinearGradient(0, floor - GRADIENT_DEPTH, 0, floor)
    gradient.addColorStop(0, palette.top)
    gradient.addColorStop(1, palette.bottom)
  }

  function setGround(px) {
    ground = px
    buildGradient()
  }

  function setPalette(name) {
    palette = PALETTES[name] ?? PALETTES.dark
    buildGradient()
  }

  // Tung độ mặt tuyết tại x: bông có đáy chạm tới đây là đã đáp xuống.
  const surface = x => height - ground - heights[column(x)]

  function land(x, radius) {
    const center = column(x)
    for (let k = -2; k <= 2; k++) {
      const i = center + k
      if (i >= 0 && i < heights.length) {
        heights[i] = Math.min(maxHeight(), heights[i] + radius * GAIN * SPREAD[k + 2])
      }
    }
  }

  function clear() {
    if (sweepX >= 0) return
    let peak = 0
    for (let i = 0; i < heights.length; i++) peak = Math.max(peak, heights[i])
    broomSize = Math.max(90, Math.min(260, peak * 1.4))
    broomTime = 0
    sweepX = 0
  }

  function update(dt) {
    if (sweepX >= 0) {
      sweepX += (width / SWEEP_SECONDS) * dt
      broomTime += dt
      const upTo = Math.min(heights.length, Math.ceil(sweepX / COLUMN))
      // Chổi đi tới đâu sạch tới đó; không dồn tuyết sang phía trước (dồn thì ụ tuyết cao vọt lên khi quét).
      for (let i = 0; i < upTo; i++) heights[i] = BASE
      if (sweepX >= width + broomSize) sweepX = -1
    }
    const k = Math.min(1, dt * SMOOTH)
    // Lúc đang quét, không dàn phẳng phần đã quét (tránh tuyết bên phải "chảy" ngược về sau chổi).
    const from = sweepX >= 0 ? Math.max(1, Math.ceil(sweepX / COLUMN)) : 1
    for (let i = from; i < heights.length - 1; i++) {
      heights[i] += ((heights[i - 1] + heights[i + 1]) / 2 - heights[i]) * k
    }
    for (let i = 0; i < heights.length; i++) {
      heights[i] = Math.max(BASE, heights[i] - MELT * dt)
    }
  }

  function trace() {
    for (let i = 0; i < heights.length; i++) ctx.lineTo(i * COLUMN, height - ground - heights[i])
  }

  function draw() {
    ctx.shadowBlur = 0
    ctx.globalAlpha = 0.92
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(0, height - ground)
    trace()
    ctx.lineTo(width, height - ground)
    ctx.closePath()
    ctx.fill()
    // Viền xanh trên mép: không có nó thì tuyết trắng chìm mất trên theme sáng.
    ctx.globalAlpha = 0.6
    ctx.strokeStyle = palette.edge
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, height - ground - heights[0])
    trace()
    ctx.stroke()
    if (sweepX >= 0) (broomImage ? drawBroomImage() : drawBroom())
  }

  // Chổi bằng ảnh: tâm xoay ở chân chổi (chạm kệ tại sweepX). Lắc qua lại hai bên ±22° như đang quét,
  // nghiêng sẵn một chút về sau vì đang đẩy sang phải; chân chổi nảy nhẹ theo mỗi nhịp quét.
  function drawBroomImage() {
    const h = broomSize * 1.25
    const w = (h * broomImage.width) / broomImage.height
    const floor = height - ground
    const phase = broomTime * 11
    const angle = -0.18 + Math.sin(phase) * 0.38
    const lift = Math.abs(Math.cos(phase)) * h * 0.03
    ctx.save()
    ctx.globalAlpha = 1
    ctx.translate(sweepX, floor - lift)
    ctx.rotate(angle)
    ctx.drawImage(broomImage, -w / 2, -h, w, h)
    ctx.restore()
  }

  // Cây chổi rơm (dự phòng khi chưa nạp được ảnh): chân chổi tì xuống kệ tại sweepX, cán ngả về sau (đang đẩy sang phải),
  // lắc nhẹ theo nhịp quét. Vẽ bằng path nên không phụ thuộc font emoji trong worker.
  function drawBroom() {
    const s = broomSize
    const floor = height - ground
    const wobble = Math.sin(broomTime * 14) * 0.06
    ctx.save()
    ctx.globalAlpha = 1
    ctx.translate(sweepX, floor)
    ctx.rotate(-0.42 + wobble)
    // Cán gỗ
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#7a4a24'
    ctx.lineWidth = Math.max(3, s * 0.05)
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.32)
    ctx.lineTo(0, -s)
    ctx.stroke()
    // Bó rơm: hình thang loe xuống
    const top = -s * 0.36
    const wTop = s * 0.1
    const wBot = s * 0.26
    ctx.fillStyle = '#e0b04a'
    ctx.beginPath()
    ctx.moveTo(-wTop, top)
    ctx.lineTo(wTop, top)
    ctx.lineTo(wBot, 0)
    ctx.lineTo(-wBot, 0)
    ctx.closePath()
    ctx.fill()
    // Sợi rơm
    ctx.strokeStyle = '#a8761f'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let t = -0.8; t <= 0.81; t += 0.2) {
      ctx.moveTo(wTop * t, top + 2)
      ctx.lineTo(wBot * t, -1)
    }
    ctx.stroke()
    // Dây buộc đỏ kiểu Noel
    ctx.fillStyle = '#c8283a'
    ctx.fillRect(-wTop * 1.15, top - s * 0.03, wTop * 2.3, s * 0.06)
    ctx.restore()
  }

  const setBroom = bitmap => (broomImage = bitmap)

  return { reset, setGround, setPalette, surface, land, clear, update, draw, setBroom }
}
