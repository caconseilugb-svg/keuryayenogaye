/**
 * Mini générateur de PDF, sans dépendance : texte, rectangles et traits sur pages A4.
 * Polices standard du PDF (Helvetica), donc rien à embarquer et un fichier très léger.
 * Les accents français sont gérés via l'encodage WinAnsi (cp1252).
 */

export const PAGE_W = 595.28
export const PAGE_H = 841.89

export type Font = 'regular' | 'bold'
export type Rgb = [number, number, number]

// Largeurs Helvetica / Helvetica-Bold (unités de 1/1000 em) pour les caractères ASCII 32 à 126.
const W_REGULAR = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
  556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]
const W_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667,
  611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889,
  611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
]

// Caractères hors Latin-1 présents dans WinAnsi
const WIN_ANSI_EXTRA: Record<string, number> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b,
  'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99,
  'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
}

/** Code WinAnsi d'un caractère ; les espaces insécables et fines deviennent des espaces simples. */
function toCode(ch: string): number {
  if (/\s/.test(ch)) return 32
  const extra = WIN_ANSI_EXTRA[ch]
  if (extra !== undefined) return extra
  const c = ch.charCodeAt(0)
  if (c >= 32 && c <= 126) return c
  if (c >= 160 && c <= 255) return c
  return 63 // « ? » pour tout caractère non géré (emoji, etc.)
}

/** Largeur d'un caractère : les lettres accentuées ont la largeur de leur lettre de base. */
function charWidth(code: number, font: Font): number {
  const table = font === 'bold' ? W_BOLD : W_REGULAR
  if (code >= 32 && code <= 126) return table[code - 32]
  const base = String.fromCharCode(code).normalize('NFD').charCodeAt(0)
  if (base >= 32 && base <= 126) return table[base - 32]
  return 556
}

/** Largeur d'un texte en points pour une taille de police donnée. */
export function textWidth(text: string, size: number, font: Font = 'regular'): number {
  let units = 0
  for (const ch of text) units += charWidth(toCode(ch), font)
  return (units * size) / 1000
}

/** Raccourcit un texte avec « … » pour qu'il tienne dans la largeur donnée. */
export function fitText(text: string, maxWidth: number, size: number, font: Font = 'regular'): string {
  if (textWidth(text, size, font) <= maxWidth) return text
  let t = text
  while (t.length > 1 && textWidth(t + '…', size, font) > maxWidth) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

/** Coupe un texte en lignes de largeur maximale donnée (retour à la ligne entre les mots). */
export function wrapText(text: string, maxWidth: number, size: number, font: Font = 'regular'): string[] {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word
    if (current && textWidth(next, size, font) > maxWidth) {
      lines.push(current)
      current = word
    } else current = next
  }
  if (current) lines.push(current)
  return lines
}

function escapeText(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = toCode(ch)
    const c = String.fromCharCode(code)
    out += c === '(' || c === ')' || c === '\\' ? '\\' + c : c
  }
  return out
}

const num = (n: number) => (Math.round(n * 100) / 100).toString()
const color = ([r, g, b]: Rgb) => `${num(r / 255)} ${num(g / 255)} ${num(b / 255)}`

/** Image JPEG à intégrer dans le PDF (le fichier JPEG tel quel, sans recompression). */
export interface PdfImage {
  data: Uint8Array
  width: number
  height: number
  components: number
}

/** Lit la taille et le nombre de composantes d'un JPEG ; null si ce n'est pas un JPEG exploitable. */
export function jpegInfo(bytes: Uint8Array): { width: number; height: number; components: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i++
      continue
    }
    const marker = bytes[i + 1]
    if (marker === 0xff) {
      i++
      continue
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6]
      const width = (bytes[i + 7] << 8) | bytes[i + 8]
      const components = bytes[i + 9]
      return width > 0 && height > 0 && (components === 1 || components === 3) ? { width, height, components } : null
    }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3])
  }
  return null
}

/** Une page : l'origine (0, 0) est en HAUT à gauche, y augmente vers le bas (plus simple à raisonner). */
export class PdfPage {
  ops: string[] = []

  text(x: number, y: number, text: string, opts: { size?: number; font?: Font; color?: Rgb; align?: 'left' | 'right' | 'center' } = {}) {
    const size = opts.size ?? 10
    const font = opts.font ?? 'regular'
    const w = textWidth(text, size, font)
    const px = opts.align === 'right' ? x - w : opts.align === 'center' ? x - w / 2 : x
    this.ops.push(
      `BT /${font === 'bold' ? 'F2' : 'F1'} ${num(size)} Tf ${color(opts.color ?? [31, 22, 19])} rg ${num(px)} ${num(PAGE_H - y)} Td (${escapeText(text)}) Tj ET`,
    )
  }

  /** Dessine l'image du document (celle passée à buildPdf) dans le rectangle donné. */
  image(x: number, y: number, w: number, h: number) {
    this.ops.push(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(PAGE_H - y - h)} cm /Im1 Do Q`)
  }

  rect(x: number, y: number, w: number, h: number, fill: Rgb) {
    this.ops.push(`${color(fill)} rg ${num(x)} ${num(PAGE_H - y - h)} ${num(w)} ${num(h)} re f`)
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: Rgb = [214, 211, 209], width = 0.6) {
    this.ops.push(`${color(stroke)} RG ${num(width)} w ${num(x1)} ${num(PAGE_H - y1)} m ${num(x2)} ${num(PAGE_H - y2)} l S`)
  }
}

/** Assemble les pages en un fichier PDF (octets). */
export function buildPdf(pages: PdfPage[], info: { title: string; author?: string }, image?: PdfImage): Uint8Array {
  const objects: string[] = []
  const add = (body: string) => objects.push(body) // l'objet n° i est objects[i - 1]

  // 1 catalogue, 2 pages, 3 et 4 polices, 5 infos ; puis (page, contenu) pour chaque page
  const pageIds = pages.map((_, i) => 6 + i * 2)
  const imageId = image ? 6 + pages.length * 2 : 0
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`)
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  add(`<< /Title (${escapeText(info.title)}) /Author (${escapeText(info.author ?? '')}) /Producer (Keur Yaye Nogaye) >>`)
  pages.forEach((p, i) => {
    const content = p.ops.join('\n')
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(PAGE_W)} ${num(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${imageId ? ` /XObject << /Im1 ${imageId} 0 R >>` : ''} >> /Contents ${pageIds[i] + 1} 0 R >>`,
    )
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })

  if (image) {
    let bin = ''
    for (let i = 0; i < image.data.length; i += 8192) bin += String.fromCharCode(...image.data.subarray(i, i + 8192))
    add(
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /${image.components === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n${bin}\nendstream`,
    )
  }

  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  // Tous les caractères sont dans 0–255 : un caractère = un octet
  const bytes = new Uint8Array(out.length)
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff
  return bytes
}