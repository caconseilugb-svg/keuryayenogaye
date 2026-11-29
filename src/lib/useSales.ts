import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { dayRange, soldAtFor } from './format'
import { friendlyError } from './errors'
import { SALE_COLUMNS, type Sale, type SaleInput } from '../types'

/** Ventes d'une journée (YYYY-MM-DD) + création, modification, suppression (annulable), solde. */
export function useSales(day: string) {
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Numéro de la dernière lecture : une réponse plus ancienne (changement de jour rapide) est ignorée
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    const { from, to } = dayRange(day)
    const { data, error } = await supabase
      .from('sales')
      .select(SALE_COLUMNS)
      .is('deleted_at', null)
      .gte('sold_at', from)
      .lt('sold_at', to)
      .order('sold_at', { ascending: false })
    if (id !== latest.current) return
    if (error) setError(friendlyError(error.message))
    else {
      setError(null)
      setSales(data as Sale[])
    }
    setLoading(false)
  }, [day])

  useEffect(() => {
    reload()
  }, [reload])

  /** Exécute une écriture, affiche l'erreur éventuelle, recharge, et renvoie true en cas de succès. */
  const run = useCallback(
    async (op: PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await op
      if (error) {
        setError(friendlyError(error.message))
        return false
      }
      await reload()
      return true
    },
    [reload],
  )

  const save = useCallback(
    (row: SaleInput, editId: string | null) =>
      run(
        editId
          ? supabase.from('sales').update(row).eq('id', editId)
          : supabase.from('sales').insert({ ...row, sold_at: soldAtFor(day) }),
      ),
    [day, run],
  )

  /** Suppression « douce » : la vente peut être récupérée avec restore(). */
  const softDelete = useCallback(
    (id: string) => run(supabase.from('sales').update({ deleted_at: new Date().toISOString() }).eq('id', id)),
    [run],
  )

  const restore = useCallback((id: string) => run(supabase.from('sales').update({ deleted_at: null }).eq('id', id)), [run])

  /** Marque la vente comme payée en totalité. */
  const settle = useCallback((id: string) => run(supabase.from('sales').update({ amount_paid: null }).eq('id', id)), [run])

  return { sales, loading, error, clearError: () => setError(null), save, softDelete, restore, settle }
}
