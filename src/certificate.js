/* The certificate: one drawing of an A4 landscape page at 300 dots per inch, and the same picture saved as PNG, PDF or
   Word. Everything happens in the student's browser. Measurements in the drawing are millimetres. */
export const A4 = { w: 297, h: 210, px: 3508, py: 2480 }
const NAVY = '#16205c', INK = '#1d2340', SOFT = '#5b6080', GOLD = '#b58f4c', PAPER = '#fffdf8'
const SERIF = '"Newsreader Variable", Georgia, serif', SANS = '"Anek Latin Variable", "Segoe UI", Arial, sans-serif'

// The book from the logo, on a 440 × 408 grid (see components/BrandMark.jsx)
const MARK = [['#bca377', 'M69 73 206 120 352 8v73L206 150 69 103Z'], ['#293f4b', 'M12 112 205 176v222L12 317Z'], ['#68847d', 'M232 176 425 112v205L232 398Z']]
const MARK_LINES = 'M66 194 150 222M66 234 150 262M284 271 319 215h50v45'

export async function drawCertificate({ brand, student, course, teacher, date, id, verify }) {
  await Promise.all([`500 60px ${SERIF}`, `400 40px ${SANS}`, `600 40px ${SANS}`].map((f) => document.fonts.load(f, `${student} ${course} ${teacher}`).catch(() => {})))
  const canvas = document.createElement('canvas'); canvas.width = A4.px; canvas.height = A4.py
  const x = canvas.getContext('2d'), mid = A4.w / 2
  x.scale(A4.px / A4.w, A4.py / A4.h)
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'

  const font = (size, family, weight) => { x.font = `${weight} ${size}px ${family}` }
  const text = (t, cx, y, size, { family = SANS, weight = 400, color = INK, space = 0, max } = {}) => {
    x.letterSpacing = `${space}px`; x.fillStyle = color; font(size, family, weight)
    while (max && size > 2 && x.measureText(t).width > max) font(size *= 0.97, family, weight)  // a long name gets smaller, never cut
    x.fillText(t, cx + space / 2, y)
  }
  const line = (x1, y1, x2, y2, color, width) => { x.strokeStyle = color; x.lineWidth = width; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke() }
  const frame = (m, color, width) => { x.strokeStyle = color; x.lineWidth = width; x.strokeRect(m, m, A4.w - 2 * m, A4.h - 2 * m) }

  // Paper and frame
  x.fillStyle = PAPER; x.fillRect(0, 0, A4.w, A4.h)
  frame(9, NAVY, 2.2); frame(12.4, GOLD, 0.5)
  for (const [cx, cy, sx, sy] of [[12.4, 12.4, 1, 1], [A4.w - 12.4, 12.4, -1, 1], [12.4, A4.h - 12.4, 1, -1], [A4.w - 12.4, A4.h - 12.4, -1, -1]]) {
    x.fillStyle = NAVY; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 17 * sx, cy); x.lineTo(cx, cy + 17 * sy); x.fill()
    line(cx + 20 * sx, cy, cx, cy + 20 * sy, GOLD, 0.7)
  }

  // Logo and name of the academy
  x.save(); x.translate(mid - 9, 20); x.scale(18 / 440, 18 / 440)
  for (const [color, d] of MARK) { x.fillStyle = color; x.fill(new Path2D(d)) }
  x.strokeStyle = '#fff'; x.lineWidth = 12; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(MARK_LINES)); x.restore()
  text(`${brand} Academy`.toUpperCase(), mid, 45.5, 5, { weight: 600, color: NAVY, space: 1.1 })

  text('Certificate of Completion', mid, 67, 17, { family: SERIF, weight: 500, color: NAVY })
  line(mid - 34, 74, mid - 4, 74, GOLD, 0.5); line(mid + 4, 74, mid + 34, 74, GOLD, 0.5)
  x.fillStyle = GOLD; x.beginPath(); x.moveTo(mid, 72.2); x.lineTo(mid + 1.8, 74); x.lineTo(mid, 75.8); x.lineTo(mid - 1.8, 74); x.fill()

  text('This is to certify that', mid, 87, 5.6, { color: SOFT })
  text(student, mid, 105, 17, { family: SERIF, weight: 500, max: 215 })
  line(mid - 65, 110.5, mid + 65, 110.5, GOLD, 0.35)
  text('has successfully completed the course', mid, 121.5, 5.6, { color: SOFT })

  // The course title: one line, or two lines of about the same length in one size
  let size = 9.5; font(size, SANS, 600); x.letterSpacing = '0px'
  const wide = (rows) => Math.max(...rows.map((r) => x.measureText(r).width)), limit = 205, words = course.trim().split(/\s+/)
  let rows = [words.join(' ')]
  if (wide(rows) > limit) for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    if (wide(two) < wide(rows)) rows = two
  }
  size = Math.min(size, (size * limit) / wide(rows))
  rows.forEach((r, i) => text(r, mid, (rows.length > 1 ? 133 : 135) + i * 10.5, size, { weight: 600, color: NAVY }))

  // Teacher, date and ID
  for (const [cx, value, label] of [[67, teacher, 'Teacher'], [mid, date, 'Date of completion'], [A4.w - 67, id, 'Certificate ID']]) {
    text(value, cx, 167, 6, { weight: 600, max: 64 })
    line(cx - 32, 170.5, cx + 32, 170.5, SOFT, 0.3)
    text(label, cx, 176.5, 4.4, { color: SOFT })
  }
  text(`Check this certificate at ${verify} with the ID above.`, mid, 190, 3.9, { color: SOFT, max: 230 })
  return canvas
}

/* ---------------- Files ---------------- */
const bytes = (s) => new TextEncoder().encode(s)
const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
const picture = (canvas, type, quality) => new Promise((ok, no) => canvas.toBlob(async (b) => (b ? ok(new Uint8Array(await b.arrayBuffer())) : no(new Error('no picture'))), type, quality))

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
const crc = (data) => { let c = ~0; for (const b of data) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0 }
// Numbers as bytes: [value, how many bytes]
const pack = (list, little) => { const v = new DataView(new ArrayBuffer(list.reduce((n, [, s]) => n + s, 0))); let at = 0; for (const [n, s] of list) { if (s === 4) v.setUint32(at, n, little); else if (s === 2) v.setUint16(at, n, little); else v.setUint8(at, n); at += s } return new Uint8Array(v.buffer) }

export async function toPng(canvas) {
  const png = await picture(canvas, 'image/png'), perMetre = Math.round(A4.px / (A4.w / 1000))
  // Says how big the picture is, so that it prints as A4. It goes after the first 33 bytes: the signature and the header.
  const body = join([bytes('pHYs'), pack([[perMetre, 4], [perMetre, 4], [1, 1]])])
  return new Blob([png.subarray(0, 33), pack([[9, 4]]), body, pack([[crc(body), 4]]), png.subarray(33)], { type: 'image/png' })
}

export async function toPdf(canvas, title) {
  const jpg = await picture(canvas, 'image/jpeg', 0.95), W = 841.89, H = 595.28
  const hex = `<FEFF${[...title].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>`
  const draw = `q ${W} 0 0 ${H} 0 0 cm /Im Do Q`
  const objects = [['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>'], ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>`],
    [`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream'],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`], [`<< /Title ${hex} >>`]]
  const parts = [bytes('%PDF-1.4\n%'), new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 10])], at = []
  let size = parts.reduce((n, p) => n + p.length, 0)
  const put = (p) => { const b = typeof p === 'string' ? bytes(p) : p; parts.push(b); size += b.length }
  objects.forEach((o, i) => { at.push(size); put(`${i + 1} 0 obj\n`); o.forEach(put); put('\nendobj\n') })
  const xref = size
  put(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${at.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

// A Word file is a zip of XML files. Nothing needs compressing: the picture already is.
function zip(files) {
  const body = [], list = []
  let at = 0
  for (const [name, data] of files) {
    const n = bytes(name), sum = crc(data), info = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [sum, 4], [data.length, 4], [data.length, 4], [n.length, 2], [0, 2]]
    const head = join([pack([[0x04034b50, 4], ...info], true), n])
    list.push(join([pack([[0x02014b50, 4], [20, 2], ...info, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]], true), n]))
    body.push(head, data); at += head.length + data.length
  }
  const end = join(list)
  return [...body, end, pack([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [end.length, 4], [at, 4], [0, 2]], true)]
}

export async function toDocx(canvas, title) {
  const png = await picture(canvas, 'image/png'), cx = A4.w * 36000, cy = A4.h * 36000, xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const alt = title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), O = 'http://schemas.openxmlformats.org'
  const doc = `${xml}<w:document xmlns:w="${O}/wordprocessingml/2006/main" xmlns:r="${O}/officeDocument/2006/relationships" xmlns:wp="${O}/drawingml/2006/wordprocessingDrawing" xmlns:a="${O}/drawingml/2006/main" xmlns:pic="${O}/drawingml/2006/picture"><w:body><w:p><w:r><w:drawing>`
    + `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="1" name="Certificate" descr="${alt}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>`
    + `<a:graphic><a:graphicData uri="${O}/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="certificate.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor>`
    + '</w:drawing></w:r></w:p><w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>'
  const rel = (id, type, target) => `${xml}<Relationships xmlns="${O}/package/2006/relationships"><Relationship Id="${id}" Type="${O}/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`
  return new Blob(zip([
    ['[Content_Types].xml', bytes(`${xml}<Types xmlns="${O}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`)],
    ['_rels/.rels', bytes(rel('rId1', 'officeDocument', 'word/document.xml'))],
    ['word/document.xml', bytes(doc)],
    ['word/_rels/document.xml.rels', bytes(rel('rId1', 'image', 'media/certificate.png'))],
    ['word/media/certificate.png', png],
  ]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}

export function download(blob, name) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob)
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
