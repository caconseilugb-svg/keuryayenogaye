import { describe, expect, it } from 'vitest'
import { aggregatePeriod, computeDayStats, filterSales, previewForm } from './stats'
import type { Expense, Sale } from '../types'

const sale = (over: Partial<Sale>): Sale => ({
  id: Math.random().toString(36).slice(2),
  sold_at: '2026-11-23T10:00:00.000Z',
  product_name: 'Beurre de Karité',
  category: 'Soins Visage & Corps',
  qty: 1,
  unit_price: 3500,
  unit_cost: 1800,
  payment: 'Wave',
  note: null,
  customer: null,
  channel: null,
  discount: 0,
  delivery_fee: 0,
  amount_paid: null,
  ...over,
})

describe('computeDayStats', () => {
  it('renvoie des zéros sans vente', () => {
    const s = computeDayStats([])
    expect(s).toMatchObject({ revenue: 0, items: 0, profit: 0, count: 0, avg: 0, topPayment: null })
  })

  it('additionne CA, quantités, bénéfice et ventilation par paiement', () => {
    const s = computeDayStats([
      sale({ qty: 2, unit_price: 3500, unit_cost: 1800, payment: 'Wave' }),
      sale({ qty: 1, unit_price: 5000, unit_cost: 3000, payment: 'Espèces' }),
    ])
    expect(s.revenue).toBe(12000)
    expect(s.items).toBe(3)
    expect(s.profit).toBe(3400 + 2000)
    expect(s.avg).toBe(6000)
    expect(s.byPay.Wave).toBe(7000)
    expect(s.byPay.Espèces).toBe(5000)
    expect(s.byPay['Orange Money']).toBe(0)
    expect(s.topPayment).toBe('Wave')
    expect(s.outstanding).toBe(0)
  })

  it('compte les encaissements réels et le reste à payer (paiement partiel)', () => {
    const s = computeDayStats([sale({ qty: 2, unit_price: 3500, payment: 'Wave', amount_paid: 2000 })])
    expect(s.revenue).toBe(7000)
    expect(s.byPay.Wave).toBe(2000)
    expect(s.outstanding).toBe(5000)
  })
})

describe('filterSales', () => {
  const sales = [
    sale({ product_name: 'Savon Noir', category: 'Soins Visage & Corps', payment: 'Wave', note: 'Awa' }),
    sale({ product_name: 'Huile de Baobab', category: 'Huiles Naturelles', payment: 'Espèces' }),
  ]
  const all = { search: '', category: 'ALL', payment: 'ALL' }

  it('ne filtre rien par défaut', () => {
    expect(filterSales(sales, all)).toHaveLength(2)
  })
  it('cherche aussi dans le nom de la cliente', () => {
    const withCustomer = [sale({ customer: 'Fatou Diop' }), sale({ customer: null })]
    expect(filterSales(withCustomer, { search: 'diop', category: 'ALL', payment: 'ALL' })).toHaveLength(1)
  })
  it('cherche dans le nom (sans casse) et dans la note', () => {
    expect(filterSales(sales, { ...all, search: 'BAOBAB' })).toHaveLength(1)
    expect(filterSales(sales, { ...all, search: 'awa' })).toHaveLength(1)
  })
  it('combine catégorie et paiement', () => {
    expect(filterSales(sales, { ...all, category: 'Huiles Naturelles', payment: 'Wave' })).toHaveLength(0)
    expect(filterSales(sales, { ...all, payment: 'Espèces' })).toHaveLength(1)
  })
})

describe('previewForm', () => {
  it('calcule total et marge avec un coût saisi', () => {
    expect(previewForm('2', '3500', '1800')).toEqual({ total: 7000, margin: 3400 })
  })
  it('applique 45 % de marge si le coût est vide', () => {
    expect(previewForm('1', '1000', '')).toEqual({ total: 1000, margin: 450 })
  })
  it('intègre remise et livraison', () => {
    expect(previewForm('2', '3500', '1800', '500', '1000')).toEqual({ total: 7500, margin: 7500 - 3600 })
  })
  it('ne plante pas sur des champs vides', () => {
    expect(previewForm('', '', '')).toEqual({ total: 0, margin: 0 })
  })
})

describe('aggregatePeriod', () => {
  const days = ['2026-11-22', '2026-11-23']
  // 12h UTC : même jour calendaire quel que soit le fuseau
  const at = (d: string) => `${d}T12:00:00.000Z`
  const expense = (over: Partial<Expense>): Expense => ({ id: 'e', spent_on: '2026-11-23', category: 'Livraison', label: 'x', amount: 1000, ...over })

  const sales = [
    sale({ sold_at: at('2026-11-22'), product_name: 'A', qty: 2, unit_price: 3000, unit_cost: 1000, customer: 'Awa', channel: 'Instagram' }),
    sale({ sold_at: at('2026-11-23'), product_name: 'A', qty: 1, unit_price: 3000, unit_cost: 1000, customer: ' awa ', channel: 'WhatsApp', payment: 'Espèces' }),
    sale({ sold_at: at('2026-11-23'), product_name: 'B', qty: 1, unit_price: 5000, unit_cost: 4000, amount_paid: 1000 }),
  ]
  const agg = aggregatePeriod(sales, [expense({ amount: 1500 }), expense({ category: 'Publicité', amount: 500 })], days)

  it('totalise CA, bénéfice brut, dépenses et bénéfice net', () => {
    expect(agg.revenue).toBe(14000)
    expect(agg.grossProfit).toBe(4000 + 2000 + 1000)
    expect(agg.expensesTotal).toBe(2000)
    expect(agg.netProfit).toBe(7000 - 2000)
  })
  it('répartit par jour', () => {
    expect(agg.perDay.map((d) => d.total)).toEqual([6000, 8000])
    expect(agg.perDay[1].count).toBe(2)
  })
  it('regroupe les produits avec leur bénéfice', () => {
    const a = agg.products.find((p) => p.name === 'A')!
    expect(a).toMatchObject({ qty: 3, revenue: 9000, profit: 6000 })
  })
  it('compte les encaissements réels et le reste à encaisser', () => {
    expect(agg.outstanding).toBe(4000)
    expect(agg.payments.Espèces).toBe(3000)
    expect(agg.payments.Wave).toBe(6000 + 1000)
  })
  it('regroupe les clientes sans tenir compte de la casse ni des espaces, et repère les fidèles', () => {
    expect(agg.customers).toHaveLength(1)
    expect(agg.customers[0]).toMatchObject({ name: 'Awa', revenue: 9000, orders: 2, days: 2 })
  })
  it('ventile par canal (« Non précisé » si vide) et par catégorie de dépense', () => {
    expect(agg.channels.map(([c]) => c)).toContain('Non précisé')
    expect(agg.channels.find(([c]) => c === 'Instagram')![1]).toBe(6000)
    expect(agg.expensesByCategory[0]).toEqual(['Livraison', 1500])
  })
  it('gère une période sans aucune donnée', () => {
    const empty = aggregatePeriod([], [], days)
    expect(empty).toMatchObject({ revenue: 0, netProfit: 0, avg: 0, count: 0 })
    expect(empty.perDay).toHaveLength(2)
  })
})
