// Gộp gói bản thể hiện hóa đơn của cổng thuế (nhiều file rời: html + js + ảnh)
// thành 1 file HTML TỰ CHỨA — nhúng script + ảnh (base64) vào thẳng trong html
// để mở một file là hiển thị đầy đủ nền/khung, không cần các file phụ đi kèm.
//
// Trả về: { html: string } nếu gộp được, hoặc null nếu gói không phải dạng này.

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml' }

function u8ToBase64(u8) {
  let s = ''
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192))
  return btoa(s)
}

export async function gopSelfContained(u8zip, JSZip) {
  let zip
  try { zip = await JSZip.loadAsync(u8zip) } catch { return null }
  const files = Object.keys(zip.files).filter((n) => !zip.files[n].dir)
  const htmlNames = files.filter((n) => /\.html?$/i.test(n))
  if (htmlNames.length === 0) return null

  // File html chính = file lớn nhất (bản đầy đủ, thường ~32KB so với bản rút gọn ~7KB)
  let mainName = htmlNames[0], mainSize = -1
  for (const n of htmlNames) {
    const sz = (await zip.files[n].async('uint8array')).length
    if (sz > mainSize) { mainSize = sz; mainName = n }
  }
  let html = await zip.files[mainName].async('string')

  // Nhúng các file .js được tham chiếu qua <script src="...">
  for (const n of files.filter((f) => /\.js$/i.test(f))) {
    const base = n.split('/').pop()
    const js = await zip.files[n].async('string')
    const re = new RegExp(`<script[^>]*src=["'][^"']*${base.replace(/[.]/g, '\\.')}["'][^>]*>\\s*</script>`, 'i')
    html = html.replace(re, `<script>\n${js}\n</script>`)
  }

  // Nhúng ảnh (thay mọi tham chiếu tên file bằng data URI base64)
  for (const n of files.filter((f) => /\.(jpe?g|png|gif|svg)$/i.test(f))) {
    const base = n.split('/').pop()
    const ext = base.split('.').pop().toLowerCase()
    const b64 = u8ToBase64(await zip.files[n].async('uint8array'))
    const dataUri = `data:${MIME[ext] || 'image/jpeg'};base64,${b64}`
    // thay trong url(...) của CSS và src="..." của <img>, cả có/không dấu nháy
    html = html.split(base).join(dataUri)
  }

  return { html }
}

// Tải 1 chuỗi/blob về máy
export function taiVe(data, filename, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
