// Ghép mã tuyết thành 1 chuỗi để inject vào renderer: mã worker (pile + sky + worker) nhúng thành chuỗi cho
// snow.js dựng Blob Worker, rồi tới snow.js (main thread). Dùng chung cho injector và lúc nạp thử bằng tay,
// để hai nơi không bao giờ ghép lệch nhau (thiếu một module là worker chết ngay khi khởi tạo, không báo lỗi).
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const read = file => readFile(fileURLToPath(new URL(file, import.meta.url)), 'utf8')

export async function buildSource() {
  // Thứ tự quan trọng: snow-worker.js gọi __noelCreatePile / __noelCreateSky khi nhận init nên hai file kia đứng trước.
  const parts = await Promise.all(['./snow-pile.js', './snow-sky.js', './snow-worker.js'].map(read))
  // Cấu hình điều khiển lấy từ biến môi trường của injector (xem README): ORCA_NOEL_CONTROLS, ORCA_NOEL_KEYS.
  const config = {
    controls: process.env.ORCA_NOEL_CONTROLS || 'both',
    keys: process.env.ORCA_NOEL_KEYS !== '0',
  }
  return (
    `window.__noelConfig = ${JSON.stringify(config)};\n` +
    // Ảnh cây chổi (PNG nền trong) nhúng dạng data URL; snow.js đổi thành ImageBitmap rồi chuyển cho worker.
    `window.__noelBroom = "data:image/png;base64,${(await readFile(fileURLToPath(new URL('./broom.png', import.meta.url)))).toString('base64')}";\n` +
    `window.__noelWorkerSource = ${JSON.stringify(parts.join('\n'))};\n` +
    (await read('./snow.js'))
  )
}
