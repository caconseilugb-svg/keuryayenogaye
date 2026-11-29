import { useCallback, useEffect, useState } from 'react'
import { fetchSales } from './queries'
import { dayKey } from './format'

/**
 * Historique des 90 derniers jours, utilisé pour proposer en premier les produits les plus vendus
 * et pour suggérer les noms de clientes déjà saisis.
 */
export function useSalesHistory() {
  const [ranking, setRanking] = useState<Record<string, number>>({})
  const [customers, setCustomers] = useState<string[]>([])

  const reload = useCallback(async () => {
    try {
      const sales = await fetchSales(dayKey(-89), dayKey(0))
      const qty: Record<string, number> = {}
      const seen = new Map<string, { name: string; n: number }>()
      for (const s of sales) {
        qty[s.product_name] = (qty[s.product_name] ?? 0) + s.qty
        const name = s.customer?.trim()
        if (name) {
          const c = seen.get(name.toLowerCase()) ?? { name, n: 0 }
          c.n += 1
          seen.set(name.toLowerCase(), c)
        }
      }
      setRanking(qty)
      setCustomers([...seen.values()].sort((a, b) => b.n - a.n).map((c) => c.name))
    } catch {
      /* sans conséquence : on garde l'ordre alphabétique */
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { ranking, customers, reload }
}
