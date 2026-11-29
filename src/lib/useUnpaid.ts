import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { fetchUnpaid } from './queries'
import { friendlyError } from './errors'
import { balanceOf } from './format'
import type { Sale } from '../types'

/** Toutes les ventes avec un reste à payer, tous jours confondus. */
export function useUnpaid() {
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setSales((await fetchUnpaid()).filter((s) => balanceOf(s) > 0))
      setError(null)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  /** Marque ces ventes comme payées en totalité. */
  const settle = useCallback(
    async (ids: string[]) => {
      const { error } = await supabase.from('sales').update({ amount_paid: null }).in('id', ids)
      if (error) {
        setError(friendlyError(error.message))
        return false
      }
      await reload()
      return true
    },
    [reload],
  )

  return { sales, loading, error, reload, settle }
}