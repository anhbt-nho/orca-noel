// Trang trí phía trên: sao băng thỉnh thoảng vút qua và dây đèn nhấp nháy ở mép trên. Chạy trong worker cùng
// snow-worker.js (inject.mjs ghép file này vào giữa snow-pile.js và snow-worker.js).
globalThis.__noelCreateSky = ctx => {
  // Sao băng lần đầu sau 8–15 giây (để người dùng thấy ngay mà biết có), các lần sau cách nhau 40–90 giây:
  // đủ thưa để là điểm nhấn bất ngờ chứ không thành thứ lặp đi lặp lại khi đang đọc.
  const FIRST_DELAY = [8, 15]
  const INTERVAL = [40, 90]
  const DURATION = 0.9
  const SPEED = 900
  const TAIL = 150

  // Một nhịp dây dài ~230px: ngắn hơn thì dây trông như răng cưa, dài hơn thì võng quá sâu che thanh tab.
  const SPAN = 230
  const BULBS_PER_SPAN = 5
  // Võng 11px và treo sát mép trên: thanh tab của Orca cao 36px, đèn chỉ lấn vào nửa trên của nó.
  const SAG = 11
  const WIRE_TOP = 1
  const BULB_COLORS = ['#ff5a5f', '#ffd166', '#4ade80', '#6cc4ff']
  // Bật/tắt dây đèn mờ dần trong ~0,3 giây (rate 3/giây) thay vì hiện đột ngột.
  const FADE_RATE = 3

  const PALETTES = {
    dark: { star: '255,246,214', wire: '#1f4d34' },
    light: { star: '214,158,46', wire: '#3b6a4c' },
  }

  let palette = PALETTES.dark
  let width = 0
  let height = 0
  let nextStar = 0
  let star = null
  let bulbs = []
  let wire = []
  let lightsTarget = 0
  let lightsLevel = 0

  const rand = (min, max) => min + Math.random() * (max - min)
  const sag = t => WIRE_TOP + SAG * 4 * t * (1 - t)

  function resize(w, h) {
    width = w
    height = h
    const spans = Math.max(2, Math.round(w / SPAN))
    const spanWidth = w / spans
    bulbs = []
    wire = []
    for (let s = 0; s < spans; s++) {
      const x0 = s * spanWidth
      const points = []
      for (let k = 0; k <= 12; k++) points.push([x0 + (spanWidth * k) / 12, sag(k / 12)])
      wire.push(points)
      for (let k = 0; k < BULBS_PER_SPAN; k++) {
        const t = (k + 0.5) / BULBS_PER_SPAN
        bulbs.push({ x: x0 + spanWidth * t, y: sag(t), color: BULB_COLORS[(s * BULBS_PER_SPAN + k) % BULB_COLORS.length], phase: Math.random() * 6.28 })
      }
    }
  }

  function setLights(on) {
    lightsTarget = on ? 1 : 0
  }

  function setPalette(name) {
    palette = PALETTES[name] ?? PALETTES.dark
  }

  function launchStar() {
    const angle = rand(0.35, 0.6)
    star = { x: rand(width * 0.05, width * 0.6), y: rand(height * 0.04, height * 0.3), dx: Math.cos(angle), dy: Math.sin(angle), age: 0 }
  }

  function update(dt, now) {
    if (!nextStar) nextStar = now + rand(...FIRST_DELAY) * 1000
    if (!star && now >= nextStar) {
      launchStar()
      nextStar = now + rand(...INTERVAL) * 1000
    }
    if (star) {
      star.age += dt
      star.x += star.dx * SPEED * dt
      star.y += star.dy * SPEED * dt
      if (star.age >= DURATION) star = null
    }
    lightsLevel += Math.sign(lightsTarget - lightsLevel) * Math.min(Math.abs(lightsTarget - lightsLevel), FADE_RATE * dt)
  }

  function drawStar() {
    // Độ sáng lên rồi tắt theo nửa sóng sin trên suốt thời gian bay.
    const alpha = Math.sin((Math.PI * star.age) / DURATION)
    const tailX = star.x - star.dx * TAIL
    const tailY = star.y - star.dy * TAIL
    const trail = ctx.createLinearGradient(star.x, star.y, tailX, tailY)
    trail.addColorStop(0, `rgba(${palette.star},${alpha})`)
    trail.addColorStop(1, `rgba(${palette.star},0)`)
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
    ctx.strokeStyle = trail
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(star.x, star.y)
    ctx.lineTo(tailX, tailY)
    ctx.stroke()
    ctx.fillStyle = `rgba(${palette.star},${alpha})`
    ctx.beginPath()
    ctx.arc(star.x, star.y, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }

  function drawLights(now) {
    ctx.shadowBlur = 0
    ctx.globalAlpha = lightsLevel
    ctx.strokeStyle = palette.wire
    ctx.lineWidth = 1.2
    for (const points of wire) {
      ctx.beginPath()
      ctx.moveTo(points[0][0], points[0][1])
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1])
      ctx.stroke()
    }
    const t = now / 1000
    for (const b of bulbs) {
      // Mỗi bóng nhấp nháy lệch pha nhau để cả dây không sáng tắt cùng lúc.
      const glow = 0.55 + 0.45 * Math.sin(t * 1.6 + b.phase)
      ctx.fillStyle = b.color
      ctx.globalAlpha = lightsLevel * glow * 0.25
      ctx.beginPath()
      ctx.arc(b.x, b.y + 4, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = lightsLevel * (0.6 + 0.4 * glow)
      ctx.beginPath()
      ctx.ellipse(b.x, b.y + 4, 2.2, 3.2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  function draw(now) {
    if (star) drawStar()
    if (lightsLevel > 0) drawLights(now)
    ctx.globalAlpha = 1
  }

  return { resize, setLights, setPalette, update, draw }
}
