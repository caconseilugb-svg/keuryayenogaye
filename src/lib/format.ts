import type { Sale } from '../types'

export function fcfa(amount: number): string {
  return new Intl.NumberFormat('fr-FR').format(Math.round(amount)).replace(/ | /g, ' ') + ' FCFA'
}

/** Date locale au format YYYY-MM-DD, avec décalage en jours */
export function dayKey(offset = 0, from: Date = new Date()): string {
  const d = new Date(from)
  d.setDate(d.getDate() + offset)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Début (inclus) et fin (exclue) de la journée, en ISO */
export function dayRange(key: string, days = 1): { from: string; to: string } {
  const start = parseDay(key)
  const end = new Date(start)
  end.setDate(end.getDate() + days)
  return { from: start.toISOString(), to: end.toISOString() }
}

export function readableDate(key: string): string {
  return parseDay(key).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function shortDay(key: string): string {
  return parseDay(key).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
}

export function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

/** Convertit un jour (YYYY-MM-DD) + l'heure actuelle en ISO pour l'enregistrement */
export function soldAtFor(key: string): string {
  const now = new Date()
  const d = parseDay(key)
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds())
  return d.toISOString()
}

/** Coût unitaire : valeur saisie, sinon marge moyenne de 45 % */
export function unitCostOf(s: Pick<Sale, 'unit_price' | 'unit_cost'>): number {
  return s.unit_cost ?? s.unit_price * 0.55
}

type Priced = Pick<Sale, 'qty' | 'unit_price'> & Partial<Pick<Sale, 'discount' | 'delivery_fee' | 'amount_paid'>>

/** Total de la ligne : quantité × prix, moins la remise, plus les frais de livraison facturés. */
export function lineTotal(s: Priced): number {
  return Math.max(0, s.qty * s.unit_price - (s.discount ?? 0) + (s.delivery_fee ?? 0))
}

/** Bénéfice de la ligne : total encaissable moins le coût d'achat des produits. */
export function lineProfit(s: Priced & Pick<Sale, 'unit_cost'>): number {
  return lineTotal(s) - unitCostOf(s) * s.qty
}

/** Montant déjà encaissé (null = payé en totalité). */
export function paidOf(s: Priced): number {
  return s.amount_paid ?? lineTotal(s)
}

/** Reste à payer par la cliente. */
export function balanceOf(s: Priced): number {
  return Math.max(0, lineTotal(s) - paidOf(s))
}
