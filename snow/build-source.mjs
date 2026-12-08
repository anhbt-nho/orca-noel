// Ghép mã tuyết thành 1 chuỗi để inject vào renderer: mã worker (pile + sky + worker) nhúng thành chuỗi cho
// snow.js dựng Blob Worker, rồi tới snow.js (main thread). Dùng chung cho injector và lúc nạp thử bằng tay,
// để hai nơi không bao giờ ghép lệch nhau (thiếu một module là worker chết ngay khi khởi tạo, không báo lỗi).
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const read = file => readFile(fileURLToPath(new URL(file, import.meta.url)), 'utf8')

export async function buildSource() {
  // Thứ tự quan trọng: snow-worker.js gọi __noelCreatePile / __noelCreateSky khi nhận init nên hai file kia đứng trước.
  const parts = await Promise.all(['./snow-pile.js', './snow-sky.js', './snow-worker.js'].map(read))
  return `window.__noelWorkerSource = ${JSON.stringify(parts.join('\n'))};\n` + (await read('./snow.js'))
}
