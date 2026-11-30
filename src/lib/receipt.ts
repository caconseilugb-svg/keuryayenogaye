import type { Sale } from '../types'
import { balanceOf, dayKey, fcfa, lineTotal, paidOf, readableDate } from './format'
import { buildPdf, fitText, jpegInfo, PAGE_H, PAGE_W, PdfPage, wrapText, type PdfImage, type Rgb } from './pdf'

export type DocKind = 'receipt' | 'invoice'

export interface Shop {
  name: string
  phone: string
  address: string
  /** Numéro Wave et Orange Money affichés pour le règlement (facultatifs) */
  wave?: string
  orange?: string
  /** Logo : image JPEG au format « data URL » (facultatif) */
  logo?: string
}

export interface DocData {
  kind: DocKind
  shop: Shop
  customer: string
  /** Lignes de vente incluses (au moins une) */
  sales: Sale[]
}

export const DOC_LABEL: Record<DocKind, string> = { receipt: 'REÇU', invoice: 'FACTURE' }

export const DEFAULT_SHOP: Shop = {
  name: 'KEUR YAYE NOGAYE COSMATIQUE',
  phone: '77 324 38 50',
  address: 'Diamaguène',
  wave: '',
  orange: '',
  logo: '',
}

/** Numéro stable : lettre + date de la vente + 4 caractères de l'identifiant de la première vente. */
export function docNumber(kind: DocKind, sales: Sale[]): string {
  const first = [...sales].sort((a, b) => a.sold_at.localeCompare(b.sold_at))[0]
  const day = dayKey(0, new Date(first.sold_at)).replace(/-/g, '')
  return `${kind === 'invoice' ? 'F' : 'R'}-${day}-${first.id.replace(/-/g, '').slice(0, 4).toUpperCase()}`
}

export function docFileName(data: DocData): string {
  const who = data.customer.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '')
  return `${docNumber(data.kind, data.sales)}${who ? '_' + who : ''}.pdf`
}

export interface Totals {
  subtotal: number
  discount: number
  delivery: number
  total: number
  paid: number
  due: number
}

export function computeTotals(sales: Sale[]): Totals {
  const t: Totals = { subtotal: 0, discount: 0, delivery: 0, total: 0, paid: 0, due: 0 }
  for (const s of sales) {
    t.subtotal += s.qty * s.unit_price
    t.discount += s.discount ?? 0
    t.delivery += s.delivery_fee ?? 0
    t.total += lineTotal(s)
    t.paid += paidOf(s)
    t.due += balanceOf(s)
  }
  return t
}

const INK: Rgb = [31, 22, 19]
const MUTED: Rgb = [120, 113, 108]
const ACCENT: Rgb = [179, 87, 60]
const SOFT: Rgb = [249, 235, 228]
const MARGIN = 48
const RIGHT = PAGE_W - MARGIN

// Colonnes du tableau (bord droit de chaque colonne numérique)
const COL_QTY = 340
const COL_PRICE = 430
const COL_AMOUNT = RIGHT

/** Décode le logo (data URL JPEG) ; null s'il est absent ou invalide. */
function decodeLogo(dataUrl: string | undefined): PdfImage | null {
  const m = /^data:image\/jpe?g;base64,(.+)$/.exec(dataUrl ?? '')
  if (!m) return null
  try {
    const bin = atob(m[1])
    const data = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i)
    const info = jpegInfo(data)
    return info ? { data, ...info } : null
  } catch {
    return null
  }
}

/** Construit le PDF d'un reçu ou d'une facture. */
export function buildDocumentPdf(data: DocData): Uint8Array {
  const { shop, sales, kind } = data
  const sorted = [...sales].sort((a, b) => a.sold_at.localeCompare(b.sold_at))
  const totals = computeTotals(sorted)
  const number = docNumber(kind, sorted)
  const dateText = readableDate(dayKey(0, new Date(sorted[0].sold_at)))
  const pages: PdfPage[] = []
  const logo = decodeLogo(shop.logo)
  // Le logo tient dans un cadre de 120 × 56 points, proportions conservées
  const logoScale = logo ? Math.min(120 / logo.width, 56 / logo.height) : 0
  const logoW = logo ? logo.width * logoScale : 0
  const logoH = logo ? logo.height * logoScale : 0

  function header(): PdfPage {
    const p = new PdfPage()
    pages.push(p)
    p.rect(0, 0, PAGE_W, 8, ACCENT)
    // Nom de la boutique : taille réduite et retour à la ligne (2 lignes max) pour les noms longs
    const tx = logo ? MARGIN + logoW + 14 : MARGIN
    const room = 300 - (tx - MARGIN)
    if (logo) p.image(MARGIN, 26, logoW, logoH)
    const nameLines = wrapText(shop.name || DEFAULT_SHOP.name, room, 17, 'bold').slice(0, 2)
    nameLines.forEach((l, i) => p.text(tx, 58 + i * 20, fitText(l, room, 17, 'bold'), { size: 17, font: 'bold' }))
    let y = 58 + (nameLines.length - 1) * 20 + 18
    for (const line of [shop.address, shop.phone ? `Tél : ${shop.phone}` : '']) {
      if (!line) continue
      p.text(tx, y, fitText(line, room, 9.5), { size: 9.5, color: MUTED })
      y += 13
    }
    p.text(RIGHT, 60, DOC_LABEL[kind], { size: 24, font: 'bold', color: ACCENT, align: 'right' })
    p.text(RIGHT, 78, `N° ${number}`, { size: 10, font: 'bold', align: 'right' })
    p.text(RIGHT, 92, dateText.charAt(0).toUpperCase() + dateText.slice(1), { size: 9.5, color: MUTED, align: 'right' })
    return p
  }

  function tableHead(p: PdfPage, y: number) {
    p.rect(MARGIN, y, RIGHT - MARGIN, 24, SOFT)
    const ty = y + 16
    p.text(MARGIN + 10, ty, 'Désignation', { size: 9, font: 'bold' })
    p.text(COL_QTY, ty, 'Qté', { size: 9, font: 'bold', align: 'right' })
    p.text(COL_PRICE, ty, 'Prix unitaire', { size: 9, font: 'bold', align: 'right' })
    p.text(COL_AMOUNT - 10, ty, 'Montant', { size: 9, font: 'bold', align: 'right' })
    return y + 24
  }

  let page = header()
  let y = 140

  // Client
  if (data.customer.trim()) {
    page.text(MARGIN, y, kind === 'invoice' ? 'FACTURÉ À' : 'CLIENTE', { size: 8, font: 'bold', color: MUTED })
    page.text(MARGIN, y + 16, fitText(data.customer.trim(), 320, 13, 'bold'), { size: 13, font: 'bold' })
    y += 40
  }

  y = tableHead(page, y)

  for (const s of sorted) {
    const nameLines = wrapText(s.product_name, COL_QTY - MARGIN - 50, 10)
    const extra: string[] = []
    if (s.discount > 0) extra.push(`Remise : -${fcfa(s.discount)}`)
    if (s.delivery_fee > 0) extra.push(`Livraison : +${fcfa(s.delivery_fee)}`)
    const rowH = 12 + nameLines.length * 13 + (extra.length ? 12 : 0) + 6

    if (y + rowH > PAGE_H - 200) {
      page = header()
      y = tableHead(page, 120)
    }
    const baseline = y + 16
    nameLines.forEach((l, i) => page.text(MARGIN + 10, baseline + i * 13, l, { size: 10 }))
    page.text(COL_QTY, baseline, String(s.qty), { size: 10, align: 'right' })
    page.text(COL_PRICE, baseline, fcfa(s.unit_price), { size: 10, align: 'right' })
    page.text(COL_AMOUNT - 10, baseline, fcfa(s.qty * s.unit_price), { size: 10, align: 'right' })
    if (extra.length) page.text(MARGIN + 10, baseline + nameLines.length * 13, extra.join('   ·   '), { size: 8.5, color: MUTED })
    y += rowH
    page.line(MARGIN, y, RIGHT, y)
  }

  // Totaux (si la page est presque pleine, on passe à la suivante)
  if (y + 190 > PAGE_H - 60) {
    page = header()
    y = 120
  }
  y += 22
  const totalsTop = y
  const labelX = 360
  const row = (label: string, value: string, opts: { bold?: boolean; color?: Rgb } = {}) => {
    page.text(labelX, y, label, { size: 10, font: opts.bold ? 'bold' : 'regular', color: opts.color ?? MUTED })
    page.text(RIGHT - 10, y, value, { size: 10, font: opts.bold ? 'bold' : 'regular', color: opts.color ?? INK, align: 'right' })
    y += 17
  }
  row('Sous-total', fcfa(totals.subtotal))
  if (totals.discount > 0) row('Remises', `-${fcfa(totals.discount)}`)
  if (totals.delivery > 0) row('Livraison', fcfa(totals.delivery))
  y += 2
  page.rect(labelX - 10, y - 14, RIGHT - labelX + 10, 28, ACCENT)
  page.text(labelX, y + 4, 'TOTAL', { size: 11, font: 'bold', color: [255, 255, 255] })
  page.text(RIGHT - 10, y + 4, fcfa(totals.total), { size: 12, font: 'bold', color: [255, 255, 255], align: 'right' })
  y += 40

  if (totals.due > 0) {
    row('Déjà payé', fcfa(totals.paid))
    row('RESTE À PAYER', fcfa(totals.due), { bold: true, color: [180, 83, 9] })
  } else {
    row(kind === 'invoice' ? 'Statut' : 'Paiement', 'PAYÉ', { bold: true, color: [72, 99, 65] })
  }

  // Moyen(s) de paiement
  const methods = [...new Set(sorted.map((s) => s.payment))]
  page.text(labelX, y + 6, `Mode de paiement : ${methods.join(', ')}`, { size: 9, color: MUTED })

  // Comment régler le reste à payer
  const payLines = [shop.wave?.trim() && `Wave : ${shop.wave.trim()}`, shop.orange?.trim() && `Orange Money : ${shop.orange.trim()}`].filter(Boolean) as string[]
  if (totals.due > 0 && payLines.length > 0) {
    page.text(MARGIN, totalsTop, 'POUR RÉGLER', { size: 8, font: 'bold', color: MUTED })
    payLines.forEach((l, i) => page.text(MARGIN, totalsTop + 18 + i * 16, l, { size: 11, font: 'bold' }))
  }

  page.line(MARGIN, PAGE_H - 70, RIGHT, PAGE_H - 70)
  page.text(PAGE_W / 2, PAGE_H - 50, 'Merci pour votre confiance !', { size: 10, font: 'bold', color: ACCENT, align: 'center' })
  const foot = [shop.name || DEFAULT_SHOP.name, shop.phone].filter(Boolean).join(' · ')
  page.text(PAGE_W / 2, PAGE_H - 36, fitText(foot, 440, 8.5), { size: 8.5, color: MUTED, align: 'center' })

  return buildPdf(pages, { title: `${DOC_LABEL[kind]} ${number}`, author: shop.name || DEFAULT_SHOP.name }, logo ?? undefined)
}

/** Téléchargement du PDF dans le navigateur. */
export function downloadPdf(filename: string, bytes: Uint8Array) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

/** Partage du PDF (WhatsApp, etc.) quand le téléphone le permet ; renvoie false sinon. */
export async function sharePdf(filename: string, bytes: Uint8Array, title: string): Promise<boolean> {
  const file = new File([bytes as BlobPart], filename, { type: 'application/pdf' })
  if (!navigator.canShare?.({ files: [file] })) return false
  try {
    await navigator.share({ files: [file], title })
    return true
  } catch (e) {
    if ((e as Error).name === 'AbortError') return true // l'utilisatrice a fermé le panneau de partage
    return false
  }
}