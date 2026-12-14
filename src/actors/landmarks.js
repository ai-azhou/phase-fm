// Lightweight local heuristic for a starting crop. Deliberately leaves user-set
// face coordinates untouched, including non-human and heavily stylized subjects.
export function findHead(pixels, w, h, top, bottom, xHint, portrait) {
  const span = bottom - top
  const ideal = (portrait ? .23 : .098) * span
  const targetY = top + span * (portrait ? .26 : .099)
  const rows = Math.min(bottom, Math.ceil(top + span * (portrait ? .66 : .28)))
  const area = w * rows
  const mask = new Uint8Array(area)
  for (let i = top * w; i < area; i++) {
    const idx = i * 4
    const r = pixels[idx], g = pixels[idx + 1], b = pixels[idx + 2]
    if (pixels[idx+3] < 142 || r < 71 || r <= g + 3 || r < b + 7 || b > g + 9) continue
    if (g < .45 * r || b < .31 * r || g > b + .29 * r || r - g > 110) continue
    mask[i] = 1
  }
  const queue = new Int32Array(area)
  let best = 0, result
  for (let i = top * w; i < area; i++) {
    if (!mask[i]) continue
    let n = 1, l = w, r = 0, a = rows, b = 0
    queue[0] = i
    mask[i] = 0
    for (let q = 0; q < n; q++) {
      const p = queue[q], x = p % w, y = Math.floor(p / w)
      l = Math.min(l, x)
      r = Math.max(r, x)
      a = Math.min(a, y)
      b = Math.max(b, y)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const next = p + dy * w + dx
        if (x + dx < 0 || x + dx >= w || !mask[next]) continue
        mask[next] = 0
        queue[n++] = next
      }
    }
    const dx = r - l + 1, dy = b - a + 1
    if (n < ideal * ideal * .058 || dx < ideal * .25 || dx > ideal * 2.4 || dy < ideal * .27) continue
    // Crop adjoining neck or bare shoulders before estimating the face's center.
    const effective = Math.min(dy, dx * 1.22, ideal * 1.62)
    let mass = 0, sx = 0
    for (let j = 0; j < n; j++) {
      const p = queue[j], y = Math.floor(p / w)
      if (y - a > effective * .91) continue
      mass++
      sx += p % w
    }
    if (!mass) continue
    const x = sx / mass
    const y = a + effective * .52
    const size = .43 * dx + .57 * effective
    const confidence = Math.min(1, mass / (ideal * ideal * .24)) *
      Math.exp(-Math.abs(Math.log(size / ideal)) * .89 -
        Math.abs(x - xHint) / ideal * .66 - Math.abs(y - targetY) / ideal * 1.06)
    if (confidence > best && confidence > .145) {
      best = confidence
      result = {
        face: [(x + .5) / w, y / h],
        faceSize: (.24 * ideal + .76 * size) / h
      }
    }
  }
  return result
}
