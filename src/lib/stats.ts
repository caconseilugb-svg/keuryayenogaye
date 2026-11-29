import { PAYMENTS, type Expense, type Payment, type Sale } from '../types'
import { balanceOf, dayKey, lineProfit, lineTotal, paidOf, unitCostOf } from './format'

// ---------------------------------------------------------------- journée

export interface DayStats {
  revenue: number
  items: number
  profit: number
  count: number
  avg: number
  /** Encaissements par moyen de paiement (montants réellement reçus) */
  byPay: Record<Payment, number>
  /** Reste à encaisser auprès des clientes */
  outstanding: number
  /** Moyen de paiement le plus utilisé (null s'il n'y a aucune vente) */
  topPayment: Payment | null
}

export function emptyByPay(): Record<Payment, number> {
  return Object.fromEntries(PAYMENTS.map((p) => [p, 0])) as Record<Payment, number>
}

export function computeDayStats(sales: Sale[]): DayStats {
  const byPay = emptyByPay()
  let revenue = 0
  let items = 0
  let profit = 0
  let outstanding = 0
  for (const s of sales) {
    revenue += lineTotal(s)
    items += s.qty
    profit += lineProfit(s)
    byPay[s.payment] += paidOf(s)
    outstanding += balanceOf(s)
  }
  const topPayment =
    sales.length === 0 ? null : PAYMENTS.reduce((best, p) => (byPay[p] > byPay[best] ? p : best), PAYMENTS[0])
  return { revenue, items, profit, count: sales.length, avg: sales.length ? revenue / sales.length : 0, byPay, outstanding, topPayment }
}

// ---------------------------------------------------------------- filtres

export interface SalesFilter {
  search: string
  category: string
  payment: string
}

export function filterSales(sales: Sale[], f: SalesFilter): Sale[] {
  const q = f.search.toLowerCase().trim()
  return sales.filter(
    (s) =>
      (!q ||
        s.product_name.toLowerCase().includes(q) ||
        (s.note ?? '').toLowerCase().includes(q) ||
        (s.customer ?? '').toLowerCase().includes(q)) &&
      (f.category === 'ALL' || s.category === f.category) &&
      (f.payment === 'ALL' || s.payment === f.payment),
  )
}

/** Aperçu « total / bénéfice » sous le formulaire. Chaînes vides = valeurs non saisies. */
export function previewForm(qtyText: string, priceText: string, costText: string, discountText = '', deliveryText = '') {
  const qty = parseInt(qtyText) || 0
  const price = Number(priceText) || 0
  const unitCost = costText === '' ? unitCostOf({ unit_price: price, unit_cost: null }) : Number(costText)
  const total = lineTotal({ qty, unit_price: price, discount: Number(discountText) || 0, delivery_fee: Number(deliveryText) || 0 })
  return { total, margin: total - unitCost * qty }
}

// ---------------------------------------------------------------- période

export interface ProductAgg {
  name: string
  qty: number
  revenue: number
  profit: number
}

export interface CustomerAgg {
  name: string
  revenue: number
  orders: number
  /** Nombre de jours distincts d'achat : ≥ 2 = cliente fidèle */
  days: number
}

export interface PeriodAgg {
  revenue: number
  grossProfit: number
  expensesTotal: number
  netProfit: number
  items: number
  count: number
  avg: number
  outstanding: number
  perDay: { day: string; total: number; items: number; count: number }[]
  products: ProductAgg[]
  categories: [string, number][]
  payments: Record<Payment, number>
  channels: [string, number][]
  customers: CustomerAgg[]
  expensesByCategory: [string, number][]
}

const sortDesc = <T,>(m: Map<string, T>, value: (v: T) => number): [string, T][] =>
  [...m.entries()].sort((a, b) => value(b[1]) - value(a[1]))

export function aggregatePeriod(sales: Sale[], expenses: Expense[], days: string[]): PeriodAgg {
  const perDay = new Map(days.map((d) => [d, { day: d, total: 0, items: 0, count: 0 }]))
  const products = new Map<string, ProductAgg>()
  const categories = new Map<string, number>()
  const channels = new Map<string, number>()
  const customers = new Map<string, CustomerAgg & { dayset: Set<string> }>()
  const payments = emptyByPay()
  let revenue = 0
  let grossProfit = 0
  let items = 0
  let outstanding = 0

  for (const s of sales) {
    const total = lineTotal(s)
    const profit = lineProfit(s)
    const day = dayKey(0, new Date(s.sold_at))
    revenue += total
    grossProfit += profit
    items += s.qty
    outstanding += balanceOf(s)
    payments[s.payment] += paidOf(s)

    const d = perDay.get(day)
    if (d) {
      d.total += total
      d.items += s.qty
      d.count += 1
    }

    const p = products.get(s.product_name) ?? { name: s.product_name, qty: 0, revenue: 0, profit: 0 }
    p.qty += s.qty
    p.revenue += total
    p.profit += profit
    products.set(s.product_name, p)

    categories.set(s.category, (categories.get(s.category) ?? 0) + total)
    const ch = s.channel ?? 'Non précisé'
    channels.set(ch, (channels.get(ch) ?? 0) + total)

    const name = s.customer?.trim()
    if (name) {
      const key = name.toLowerCase()
      const c = customers.get(key) ?? { name, revenue: 0, orders: 0, days: 0, dayset: new Set<string>() }
      c.revenue += total
      c.orders += 1
      c.dayset.add(day)
      c.days = c.dayset.size
      customers.set(key, c)
    }
  }

  const expensesTotal = expenses.reduce((t, e) => t + e.amount, 0)
  const byExpCat = new Map<string, number>()
  for (const e of expenses) byExpCat.set(e.category, (byExpCat.get(e.category) ?? 0) + e.amount)

  return {
    revenue,
    grossProfit,
    expensesTotal,
    netProfit: grossProfit - expensesTotal,
    items,
    count: sales.length,
    avg: sales.length ? revenue / sales.length : 0,
    outstanding,
    perDay: days.map((d) => perDay.get(d)!),
    products: [...products.values()],
    categories: sortDesc(categories, (v) => v),
    payments,
    channels: sortDesc(channels, (v) => v),
    customers: [...customers.values()]
      .map(({ dayset: _dayset, ...c }) => c)
      .sort((a, b) => b.revenue - a.revenue),
    expensesByCategory: sortDesc(byExpCat, (v) => v),
  }
}
