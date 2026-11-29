import { describe, expect, it } from 'vitest'
import { buildDocumentPdf, computeTotals, docFileName, docNumber } from './receipt'
import { fitText, textWidth, wrapText } from './pdf'
import type { Sale } from '../types'

const sale = (over: Partial<Sale> = {}): Sale => ({
  id: 'abcd1234-0000',
  sold_at: '2026-11-28T14:30:00Z',
  product_name: 'Beurre de Karité',
  category: 'Soins Visage & Corps',
  qty: 2,
  unit_price: 3500,
  unit_cost: null,
  payment: 'Wave',
  note: null,
  customer: 'Awa Diop',
  channel: null,
  discount: 0,
  delivery_fee: 0,
  amount_paid: null,
  ...over,
})

describe('totaux du document', () => {
  it('additionne remises, livraison et reste à payer', () => {
    const t = computeTotals([sale(), sale({ id: 'x', qty: 1, unit_price: 5000, discount: 500, delivery_fee: 1000, amount_paid: 3000 })])
    expect(t.subtotal).toBe(12000)
    expect(t.discount).toBe(500)
    expect(t.delivery).toBe(1000)
    expect(t.total).toBe(12500)
    expect(t.paid).toBe(10000)
    expect(t.due).toBe(2500)
  })
})

describe('numéro et nom de fichier', () => {
  it('est stable et préfixé selon le type', () => {
    expect(docNumber('invoice', [sale()])).toBe('F-20261128-ABCD')
    expect(docNumber('receipt', [sale()])).toBe('R-20261128-ABCD')
  })
  it('garde un nom de fichier sûr', () => {
    const name = docFileName({ kind: 'receipt', shop: { name: 'X', phone: '', address: '' }, customer: 'Awa / Diop ?', sales: [sale()] })
    expect(name).toBe('R-20261128-ABCD_Awa_Diop.pdf')
  })
})

describe('PDF', () => {
  it('produit un fichier PDF valide avec accents', () => {
    const bytes = buildDocumentPdf({ kind: 'invoice', shop: { name: 'KaisseBeauté', phone: '', address: '' }, customer: 'Awa', sales: [sale()] })
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Count 1')
  })
  it('passe à plusieurs pages quand il y a beaucoup de lignes', () => {
    const many = Array.from({ length: 60 }, (_, i) => sale({ id: `id${i}` }))
    const text = new TextDecoder('latin1').decode(buildDocumentPdf({ kind: 'receipt', shop: { name: 'X', phone: '', address: '' }, customer: '', sales: many }))
    expect(Number(/\/Count (\d+)/.exec(text)?.[1])).toBeGreaterThan(1)
  })
})

describe('mesure du texte', () => {
  it('mesure et coupe les textes', () => {
    expect(textWidth('', 10)).toBe(0)
    expect(textWidth('é', 10)).toBe(textWidth('e', 10))
    expect(fitText('Un très long nom de produit', 60, 10).endsWith('…')).toBe(true)
    expect(wrapText('un deux trois quatre cinq', 50, 10).length).toBeGreaterThan(1)
  })
})
