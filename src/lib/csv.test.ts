import { describe, expect, it } from 'vitest'
import { buildExpensesCsv, buildSalesCsv, csvCell } from './csv'
import type { Sale } from '../types'

describe('csvCell', () => {
  it('met entre guillemets et double les guillemets internes', () => {
    expect(csvCell('Huile "bio"')).toBe('"Huile ""bio"""')
  })
  it('neutralise les formules Excel', () => {
    expect(csvCell('=SOMME(A1:A9)')).toBe(`"'=SOMME(A1:A9)"`)
    expect(csvCell('+221771234567')).toBe(`"'+221771234567"`)
    expect(csvCell('@cmd')).toBe(`"'@cmd"`)
  })
  it('laisse le texte normal intact', () => {
    expect(csvCell('Awa')).toBe('"Awa"')
  })
})

describe('buildSalesCsv', () => {
  const s: Sale = {
    id: '1',
    sold_at: '2026-11-23T12:30:00.000Z',
    product_name: 'Savon; Noir',
    category: 'Soins Visage & Corps',
    qty: 2,
    unit_price: 2500,
    unit_cost: 1200,
    payment: 'Wave',
    note: null,
    customer: 'Awa',
    channel: 'Instagram',
    discount: 500,
    delivery_fee: 1000,
    amount_paid: 3000,
  }

  it('commence par un BOM puis l’en-tête complet (coût, bénéfice, reste à payer)', () => {
    const head = buildSalesCsv([]).split('\n')[0]
    expect(head.charCodeAt(0)).toBe(0xfeff)
    expect(head).toContain('Benefice (FCFA)')
    expect(head).toContain('Reste a payer (FCFA)')
    expect(head.split(';')).toHaveLength(16)
  })
  it('écrit une ligne par vente avec les bons montants', () => {
    const lines = buildSalesCsv([s]).split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[1]).toContain('"Savon; Noir"')
    expect(lines[1]).toContain('"Awa";"Instagram";2;2500;500;1000;5500;1200;3100;Wave;2500;')
  })
})

describe('buildExpensesCsv', () => {
  it('écrit date, catégorie, libellé et montant', () => {
    const csv = buildExpensesCsv([{ spent_on: '2026-11-23', category: 'Livraison', label: 'Course', amount: 1500 }])
    expect(csv.split('\n')[1]).toBe('2026-11-23;"Livraison";"Course";1500')
  })
})
