import { supabase } from './supabase'
import { dayRange } from './format'
import { SALE_COLUMNS, type Expense, type Sale } from '../types'

const PAGE = 1000 // limite de lignes par requête Supabase

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

/** Lit toutes les pages d'une requête (Supabase renvoie au plus 1000 lignes à la fois). */
async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    all.push(...(data ?? []))
    if (!data || data.length < PAGE) return all
  }
}

/** Ventes actives (non supprimées) entre deux jours inclus (YYYY-MM-DD). */
export function fetchSales(startDay: string, endDay: string): Promise<Sale[]> {
  const { from } = dayRange(startDay)
  const { to } = dayRange(endDay)
  return fetchAll<Sale>((a, b) =>
    supabase
      .from('sales')
      .select(SALE_COLUMNS)
      .is('deleted_at', null)
      .gte('sold_at', from)
      .lt('sold_at', to)
      .order('sold_at', { ascending: true })
      .order('id', { ascending: true })
      .range(a, b) as unknown as Page<Sale>,
  )
}

/** Dépenses entre deux jours inclus. */
export function fetchExpenses(startDay: string, endDay: string): Promise<Expense[]> {
  return fetchAll<Expense>((a, b) =>
    supabase
      .from('expenses')
      .select('id,spent_on,category,label,amount')
      .gte('spent_on', startDay)
      .lte('spent_on', endDay)
      .order('spent_on', { ascending: false })
      .order('id', { ascending: true })
      .range(a, b) as unknown as Page<Expense>,
  )
}

/** Ventes non soldées (paiement partiel), tous jours confondus ; le reste à payer est calculé ensuite. */
export function fetchUnpaid(): Promise<Sale[]> {
  return fetchAll<Sale>((a, b) =>
    supabase
      .from('sales')
      .select(SALE_COLUMNS)
      .is('deleted_at', null)
      .not('amount_paid', 'is', null)
      .order('sold_at', { ascending: true })
      .order('id', { ascending: true })
      .range(a, b) as unknown as Page<Sale>,
  )
}