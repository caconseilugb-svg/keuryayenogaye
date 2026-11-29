import { describe, expect, it } from 'vitest'
import { balanceOf, dayKey, dayRange, fcfa, lineProfit, lineTotal, paidOf, parseDay, unitCostOf } from './format'

describe('fcfa', () => {
  it('formate avec séparateur de milliers et la devise', () => {
    expect(fcfa(1234567).replace(/\s/g, ' ')).toBe('1 234 567 FCFA')
  })
  it('arrondit au franc', () => {
    expect(fcfa(2499.6).replace(/\s/g, ' ')).toBe('2 500 FCFA')
  })
  it('gère zéro', () => {
    expect(fcfa(0)).toBe('0 FCFA')
  })
})

describe('dayKey / parseDay', () => {
  it('formate en YYYY-MM-DD avec zéros', () => {
    expect(dayKey(0, new Date(2026, 0, 5))).toBe('2026-01-05')
  })
  it('applique un décalage en jours, y compris à cheval sur un mois', () => {
    expect(dayKey(-1, new Date(2026, 2, 1))).toBe('2026-02-28')
    expect(dayKey(6, new Date(2026, 11, 28))).toBe('2027-01-03')
  })
  it('parseDay est l’inverse de dayKey', () => {
    expect(dayKey(0, parseDay('2026-11-23'))).toBe('2026-11-23')
  })
})

describe('dayRange', () => {
  it('couvre exactement 24 h locales (début inclus, fin exclue)', () => {
    const { from, to } = dayRange('2026-11-23')
    expect(new Date(from).getTime()).toBeLessThan(new Date(to).getTime())
    expect(dayKey(0, new Date(from))).toBe('2026-11-23')
    expect(dayKey(0, new Date(to))).toBe('2026-11-24')
  })
  it('accepte plusieurs jours', () => {
    expect(dayKey(0, new Date(dayRange('2026-11-23', 7).to))).toBe('2026-11-30')
  })
})

describe('calculs de ligne', () => {
  it('utilise le coût saisi', () => {
    const s = { qty: 2, unit_price: 3500, unit_cost: 1800 }
    expect(lineTotal(s)).toBe(7000)
    expect(lineProfit(s)).toBe(3400)
  })
  it('retombe sur une marge de 45 % sans coût', () => {
    expect(unitCostOf({ unit_price: 1000, unit_cost: null })).toBe(550)
    expect(lineProfit({ qty: 2, unit_price: 1000, unit_cost: null })).toBe(900)
  })
  it('un coût de 0 est respecté (pas traité comme absent)', () => {
    expect(unitCostOf({ unit_price: 1000, unit_cost: 0 })).toBe(0)
  })
})

describe('remise, livraison, paiement partiel', () => {
  const base = { qty: 2, unit_price: 3500, unit_cost: 1800 }

  it('la remise réduit le total, la livraison facturée l’augmente', () => {
    expect(lineTotal({ ...base, discount: 500 })).toBe(6500)
    expect(lineTotal({ ...base, delivery_fee: 1000 })).toBe(8000)
    expect(lineTotal({ ...base, discount: 500, delivery_fee: 1000 })).toBe(7500)
  })
  it('le total ne devient jamais négatif', () => {
    expect(lineTotal({ qty: 1, unit_price: 1000, discount: 5000 })).toBe(0)
  })
  it('le bénéfice tient compte de la remise', () => {
    expect(lineProfit({ ...base, discount: 500 })).toBe(6500 - 3600)
  })
  it('payé en totalité quand amount_paid est null', () => {
    expect(paidOf({ ...base, amount_paid: null })).toBe(7000)
    expect(balanceOf({ ...base, amount_paid: null })).toBe(0)
  })
  it('calcule le reste à payer', () => {
    expect(paidOf({ ...base, amount_paid: 2000 })).toBe(2000)
    expect(balanceOf({ ...base, amount_paid: 2000 })).toBe(5000)
  })
  it('un acompte de 0 est bien un impayé complet', () => {
    expect(balanceOf({ ...base, amount_paid: 0 })).toBe(7000)
  })
})
