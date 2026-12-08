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
  // Quét sạch đống tuyết trong 0,8 giây: đủ nhanh để thấy là "gạt đi" chứ không phải biến mất đột ngột,
  // mà không kéo dài tới mức che mất ô nhập ở đáy lâu hơn lúc đang đọng.
  const SWEEP_SECONDS = 0.8

  let heights = new Float32Array(0)
  let width = 0
  let height = 0
  let gradient = null
  let palette = PALETTES.dark
  // Số px từ đáy cửa sổ lên tới "kệ" mà tuyết đọng lên: bằng chiều cao thanh trạng thái để không đè chữ.
  let ground = 0
  // Hoành độ mép quét đang tiến từ trái sang phải; -1 là không đang quét.
  let sweepX = -1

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
    sweepX = 0
  }

  function update(dt) {
    if (sweepX >= 0) {
      sweepX += (width / SWEEP_SECONDS) * dt
      const upTo = Math.min(heights.length, Math.ceil(sweepX / COLUMN))
      for (let i = 0; i < upTo; i++) heights[i] = BASE
      if (sweepX >= width) sweepX = -1
    }
    const k = Math.min(1, dt * SMOOTH)
    for (let i = 1; i < heights.length - 1; i++) {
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
  }

  return { reset, setGround, setPalette, surface, land, clear, update, draw }
}
