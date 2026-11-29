import { useCallback, useEffect, useState } from 'react'
import { fetchSales } from './queries'
import { dayKey } from './format'
import type { Product } from '../types'

/**
 * Historique des 90 derniers jours. Il remplace le catalogue : les produits déjà vendus
 * (avec leur dernier prix et coût) sont proposés à la saisie, les plus vendus d'abord,
 * ainsi que les noms de clientes déjà saisis.
 */
const CACHE_KEY = 'kb_history_cache'

/** Dernière liste connue, gardée sur l'appareil : les suggestions restent disponibles sans réseau. */
function readCache(): { products: Product[]; customers: string[] } {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { products?: Product[]; customers?: string[] } | null
    return { products: Array.isArray(v?.products) ? v.products : [], customers: Array.isArray(v?.customers) ? v.customers : [] }
  } catch {
    return { products: [], customers: [] }
  }
}

export function useSalesHistory() {
  const [products, setProducts] = useState<Product[]>(() => readCache().products)
  const [customers, setCustomers] = useState<string[]>(() => readCache().customers)

  const reload = useCallback(async () => {
    try {
      const sales = await fetchSales(dayKey(-89), dayKey(0)) // du plus ancien au plus récent
      const items = new Map<string, Product & { qty: number }>()
      const seen = new Map<string, { name: string; n: number }>()
      for (const s of sales) {
        const key = s.product_name.trim().toLowerCase()
        const p = items.get(key)
        // le dernier prix / coût / catégorie utilisés l'emportent
        items.set(key, {
          id: key,
          name: p?.name ?? s.product_name.trim(),
          category: s.category,
          price: s.unit_price,
          cost: s.unit_cost,
          qty: (p?.qty ?? 0) + s.qty,
        })
        const name = s.customer?.trim()
        if (name) {
          const c = seen.get(name.toLowerCase()) ?? { name, n: 0 }
          c.n += 1
          seen.set(name.toLowerCase(), c)
        }
      }
      const nextProducts = [...items.values()]
        .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'fr'))
        .map(({ qty: _qty, ...p }) => p)
      const nextCustomers = [...seen.values()].sort((a, b) => b.n - a.n).map((c) => c.name)
      setProducts(nextProducts)
      setCustomers(nextCustomers)
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ products: nextProducts, customers: nextCustomers }))
      } catch {
        /* ignoré */
      }
    } catch {
      /* sans conséquence : la saisie reste libre */
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { products, customers, reload }
}