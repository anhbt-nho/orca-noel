// Chạy trong Web Worker: mô phỏng + vẽ tuyết lên OffscreenCanvas. Main thread của Orca hay bận (render React,
// terminal WebGL) và từng kéo dài mỗi tác vụ lên 300–400ms khi canvas nằm trên main thread, làm tuyết đứng hình;
// ở worker thì tuyết vẫn chạy mượt lúc đó. snow-pile.js được ghép lên trên file này (dùng chung scope).
// Ba lớp độ sâu: gần thì to, nhanh, rõ; xa thì nhỏ, chậm, mờ → cảm giác chiều sâu.
const LAYERS = [
  { share: 0.5, radius: [0.8, 1.4], speed: [28, 48], alpha: [0.35, 0.55], sway: 10 },
  { share: 0.35, radius: [1.4, 2.4], speed: [50, 80], alpha: [0.5, 0.75], sway: 18 },
  { share: 0.15, radius: [2.6, 4], speed: [85, 125], alpha: [0.6, 0.85], sway: 26, blur: 1.2 },
]
// Mật độ tính theo diện tích (1 bông / 9000 px²) và chặn trần để máy yếu không bị nặng.
const PIXELS_PER_FLAKE = 9000
const MAX_FLAKES = 180
// dt tối đa 50ms: khi tab bị treo rồi quay lại, bông tuyết không nhảy một đoạn dài.
const MAX_DT = 0.05


// Bông tuyết dạng ký tự to, xoay chậm, rơi xen giữa các chấm tròn. Bộ ký tự lấy ý tưởng từ
// ddosnotification/snow-theme (MIT); code vẽ tự viết trên canvas thay vì mỗi bông một DOM element.
const GLYPHS = ['❄', '❅', '❆']
const GLYPH_SIZE = [11, 20]
const GLYPH_SPEED = [22, 45]
// Chỉ ~8% số bông là ký tự và tối đa 14: fillText đắt hơn arc, và quá nhiều thì rối mắt khi đọc.
const GLYPH_SHARE = 0.08
const MAX_GLYPHS = 14
// Font hệ thống có glyph ❄; thiếu thì canvas tự rơi về font khác, không báo lỗi.
const GLYPH_FONT = '"Apple Symbols","Segoe UI Symbol","DejaVu Sans",sans-serif'


// Màu bông theo nền: trắng nổi trên nền tối, nhưng trên nền sáng phải xanh băng đậm hơn mới còn thấy.
const COLORS = {
  dark: { flake: '#ffffff', glow: 'rgba(210,235,255,0.9)', glyph: '#e8f4ff' },
  light: { flake: '#8fb2d6', glow: 'rgba(120,160,205,0.6)', glyph: '#6f98c4' },
}
let colors = COLORS.dark

// Tuyết né con trỏ: bông trong bán kính 80px bị đẩy ra, mạnh dần về phía tâm (bình phương để rìa nhẹ, tâm rõ).
// 80px đủ lớn để thấy phản ứng mà không gạt cả màn hình; con trỏ đứng im quá 1,5 giây thì thôi né để không
// để lại vòng trống mãi một chỗ.
const DODGE_RADIUS = 80
const DODGE_PUSH = 260
const POINTER_TTL = 1500
let pointer = null

function dodge(item, dt, now) {
  if (!pointer || now - pointer.at > POINTER_TTL) return
  const dx = item.x - pointer.x
  const dy = item.y - pointer.y
  const d2 = dx * dx + dy * dy
  if (d2 >= DODGE_RADIUS * DODGE_RADIUS || d2 < 0.01) return
  const d = Math.sqrt(d2)
  const k = ((1 - d / DODGE_RADIUS) ** 2 * DODGE_PUSH * dt) / d
  item.x += dx * k
  item.y += dy * k
}

// Thống kê khung hình để chẩn đoán giật (đọc qua window.__noelSnow.stats()): số frame trễ hơn 20ms / 50ms,
// khoảng trễ lớn nhất và thời gian vẽ mỗi frame. Mỗi lần đọc xong thì đếm lại từ đầu.
let stats = null
const resetStats = () => (stats = { frames: 0, gap20: 0, gap50: 0, maxGap: 0, drawSum: 0, drawMax: 0, gaps: [], since: performance.now() })
resetStats()

let canvas = null
let ctx = null
let pile = null
let sky = null
let width = 0
let height = 0
let flakes = []
let glyphs = []
let wind = 0
let windTarget = 0
let nextGust = 0
let last = 0
let timer = 0

const rand = (min, max) => min + Math.random() * (max - min)

function makeFlake(layer, anywhere) {
  return {
    layer,
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -10,
    r: rand(...layer.radius),
    v: rand(...layer.speed),
    a: rand(...layer.alpha),
    phase: Math.random() * Math.PI * 2,
    freq: rand(0.4, 1.1),
  }
}


function resize(w, h, dpr) {
  width = w
  height = h
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  pile.reset(width, height)
  sky.resize(w, h)

  const total = Math.min(MAX_FLAKES, Math.round((width * height) / PIXELS_PER_FLAKE))
  flakes = []
  for (const layer of LAYERS) {
    const count = Math.round(total * layer.share)
    for (let i = 0; i < count; i++) flakes.push(makeFlake(layer, true))
  }

  glyphs = []
  const glyphCount = Math.min(MAX_GLYPHS, Math.round(total * GLYPH_SHARE))
  for (let i = 0; i < glyphCount; i++) {
    glyphs.push({
      sprite: i % GLYPHS.length,
      x: Math.random() * width,
      y: Math.random() * height,
      size: rand(...GLYPH_SIZE),
      v: rand(...GLYPH_SPEED),
      a: rand(0.5, 0.85),
      phase: Math.random() * Math.PI * 2,
      freq: rand(0.3, 0.8),
      angle: Math.random() * Math.PI * 2,
      spin: rand(-0.6, 0.6),
    })
  }
}

// Ký tự bông tuyết vẽ MỘT lần vào ảnh nhỏ, mỗi frame chỉ dán + xoay ảnh. Vẽ chữ xoay trực tiếp bằng fillText mỗi
// frame làm worker đứng 200–400ms cứ ~27 giây một lần (đo trên Orca; tắt bông ký tự thì hết, 0 cú trễ trong 110 giây)
// vì glyph cache của canvas bị dọn định kỳ và chữ xoay phải dựng lại từ đường viền. Ảnh vẽ ở 40px rồi thu nhỏ
// về 11–20px khi dán: thu nhỏ giữ nét hơn phóng to.
const SPRITE_SIZE = 40
let glyphSprites = []

function buildGlyphSprites() {
  glyphSprites = GLYPHS.map(ch => {
    const sprite = new OffscreenCanvas(SPRITE_SIZE, SPRITE_SIZE)
    const spriteCtx = sprite.getContext('2d')
    spriteCtx.font = `${SPRITE_SIZE * 0.85}px ${GLYPH_FONT}`
    spriteCtx.textAlign = 'center'
    spriteCtx.textBaseline = 'middle'
    spriteCtx.fillStyle = colors.glyph
    spriteCtx.fillText(ch, SPRITE_SIZE / 2, SPRITE_SIZE / 2)
    return sprite
  })
}

function drawGlyphs(dt, now) {
  ctx.shadowBlur = 0
  for (const g of glyphs) {
    g.phase += g.freq * dt
    g.angle += g.spin * dt
    g.y += g.v * dt
    g.x += (wind * (g.size / 14) + Math.sin(g.phase) * 14) * dt
    dodge(g, dt, now)
    if (g.y - g.size > height) {
      g.y = -g.size
      g.x = Math.random() * width
    }
    if (g.x < -20) g.x = width + 20
    else if (g.x > width + 20) g.x = -20

    ctx.globalAlpha = g.a
    ctx.save()
    ctx.translate(g.x, g.y)
    ctx.rotate(g.angle)
    ctx.drawImage(glyphSprites[g.sprite], -g.size / 2, -g.size / 2, g.size, g.size)
    ctx.restore()
  }
}

function draw(now) {
  const started = now
  const gap = now - last
  const dt = Math.min(gap / 1000, MAX_DT)
  last = now
  stats.frames++
  if (gap > 20) stats.gap20++
  if (gap > 50) {
    stats.gap50++
    // Giờ epoch (Date.now) để đối chiếu với tác vụ dài của main thread, vì mỗi thread có gốc thời gian riêng.
    if (stats.gaps.length < 50) stats.gaps.push([Date.now(), Math.round(gap)])
  }
  stats.maxGap = Math.max(stats.maxGap, gap)

  // Gió đổi hướng ngẫu nhiên mỗi 4–9 giây rồi mượt dần về hướng mới.
  if (now > nextGust) {
    windTarget = rand(-35, 35)
    nextGust = now + rand(4000, 9000)
  }
  wind += (windTarget - wind) * Math.min(dt * 0.6, 1)

  ctx.clearRect(0, 0, width, height)
  for (const f of flakes) {
    f.phase += f.freq * dt
    f.y += f.v * dt
    f.x += (wind * (f.r / 3) + Math.sin(f.phase) * f.layer.sway) * dt
    dodge(f, dt, now)
    // Chạm mặt tuyết đọng thì thêm độ cao cho đống tuyết rồi bông mới rơi lại từ trên.
    if (f.y + f.r >= pile.surface(f.x)) {
      pile.land(f.x, f.r)
      f.y = -f.r
      f.x = Math.random() * width
    }
    if (f.x < -10) f.x = width + 10
    else if (f.x > width + 10) f.x = -10

    ctx.globalAlpha = f.a
    ctx.fillStyle = colors.flake
    ctx.shadowColor = colors.glow
    ctx.shadowBlur = f.layer.blur ? f.r * 2 : 0
    ctx.beginPath()
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
    ctx.fill()
  }
  drawGlyphs(dt, now)
  sky.update(dt, now)
  sky.draw(now)
  pile.update(dt)
  pile.draw()
  ctx.globalAlpha = 1
  const cost = performance.now() - started
  stats.drawSum += cost
  stats.drawMax = Math.max(stats.drawMax, cost)
}


// Vòng lặp bằng timer thay cho requestAnimationFrame: rAF trong worker vẫn do main thread điều nhịp, nên khi Orca
// bận ~400ms (đo được cứ 10–20 giây một lần) thì rAF của worker cũng ngừng và tuyết đứng hình. Vẽ vào OffscreenCanvas
// được đẩy lên màn hình khi hết tác vụ mà không cần rAF. 60fps (16,7ms): đủ mượt cho tuyết rơi chậm, và ít khung
// hình hơn màn 100–120Hz nên bớt việc ghép lớp cho GPU của Orca.
const FRAME_MS = 1000 / 60

function tick() {
  timer = setTimeout(tick, FRAME_MS)
  draw(performance.now())
}

function start() {
  if (timer || !ctx) return
  last = performance.now()
  timer = setTimeout(tick, FRAME_MS)
}

function stop() {
  clearTimeout(timer)
  timer = 0
  if (ctx) ctx.clearRect(0, 0, width, height)
}

// Giao thức với snow.js: init (kèm OffscreenCanvas) → resize khi đổi cỡ cửa sổ → run bật/tắt vòng lặp
// → theme (nền sáng/tối) và ground (chiều cao thanh dưới cùng) → lights bật/tắt dây đèn → pointer (vị trí chuột
// để tuyết né) → clear quét sạch tuyết đọng.
onmessage = e => {
  const m = e.data
  if (m.type === 'init') {
    canvas = m.canvas
    ctx = canvas.getContext('2d')
    buildGlyphSprites()
    pile = globalThis.__noelCreatePile(ctx)
    sky = globalThis.__noelCreateSky(ctx)
    resize(m.width, m.height, m.dpr)
  } else if (m.type === 'resize') {
    resize(m.width, m.height, m.dpr)
  } else if (m.type === 'theme') {
    colors = COLORS[m.name] ?? COLORS.dark
    buildGlyphSprites()
    pile?.setPalette(m.name)
    sky?.setPalette(m.name)
  } else if (m.type === 'ground') {
    pile?.setGround(m.offset)
  } else if (m.type === 'stats') {
    postMessage({ type: 'stats', ...stats, seconds: (performance.now() - stats.since) / 1000, flakes: flakes.length, glyphs: glyphs.length })
    resetStats()
  } else if (m.type === 'lights') {
    sky?.setLights(m.on)
  } else if (m.type === 'pointer') {
    pointer = { x: m.x, y: m.y, at: performance.now() }
  } else if (m.type === 'clear') {
    pile?.clear()
  } else if (m.type === 'broom') {
    pile?.setBroom(m.bitmap)
  } else if (m.type === 'run') {
    m.on ? start() : stop()
  }
}
