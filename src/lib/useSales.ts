import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import { dayKey, dayRange, soldAtFor } from './format'
import { friendlyError, isNetworkError } from './errors'
import { addPending, getPending, getQueueUser, newId, onQueueChange, onQueueSynced, removePending, type PendingSale } from './offlineQueue'
import { SALE_COLUMNS, type Sale, type SaleInput } from '../types'

const toSale = (p: PendingSale): Sale => ({ ...p.row, id: p.id, sold_at: p.sold_at, pending: true })

/** Résultat d'un enregistrement : true = envoyé, 'queued' = gardé sur l'appareil (pas de réseau), false = échec. */
export type SaveResult = boolean | 'queued'

/** Ventes d'une journée (YYYY-MM-DD) + création, modification, suppression (annulable), solde. */
export function useSales(day: string) {
  const [saved, setSaved] = useState<Sale[]>([])
  const [pending, setPending] = useState<PendingSale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Numéro de la dernière lecture : une réponse plus ancienne (changement de jour rapide) est ignorée
  const latest = useRef(0)
  // Ventes en attente supprimées par l'utilisatrice (pour pouvoir annuler la suppression)
  const removed = useRef(new Map<string, PendingSale>())
  // Ventes supprimées définitivement (si la suppression « douce » est refusée) : gardées pour pouvoir annuler
  const erased = useRef(new Map<string, Sale>())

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
      setSaved(data as Sale[])
    }
    setLoading(false)
  }, [day])

  useEffect(() => {
    reload()
  }, [reload])

  // Ventes en attente d'envoi pour ce jour : affichées avec les autres, et rechargées quand elles partent
  useEffect(() => {
    const refresh = () => setPending(getPending().filter((p) => dayKey(0, new Date(p.sold_at)) === day))
    refresh()
    const offChange = onQueueChange(refresh)
    const offSynced = onQueueSynced(() => {
      reload()
    })
    return () => {
      offChange()
      offSynced()
    }
  }, [day, reload])

  const sales = useMemo(
    () => [...pending.map(toSale), ...saved].sort((a, b) => b.sold_at.localeCompare(a.sold_at)),
    [pending, saved],
  )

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
    async (row: SaleInput, editId: string | null): Promise<SaveResult> => {
      if (editId) return run(supabase.from('sales').update(row).eq('id', editId))

      // Nouvelle vente : identifiant créé ici, pour qu'un renvoi ne crée jamais de doublon
      const id = newId()
      const sold_at = soldAtFor(day)
      const user = getQueueUser()
      const keepOnDevice = () => {
        if (!user) return false
        addPending({ id, user_id: user, sold_at, row })
        return true
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine && keepOnDevice()) return 'queued'

      const { error } = await supabase.from('sales').insert({ ...row, id, sold_at })
      if (!error) {
        await reload()
        return true
      }
      if (isNetworkError(error.message) && keepOnDevice()) return 'queued'
      setError(friendlyError(error.message))
      return false
    },
    [day, run, reload],
  )

  /** Enregistre plusieurs produits d'un coup (une commande) : tout est envoyé en une seule requête. */
  const saveMany = useCallback(
    async (rows: SaleInput[]): Promise<SaveResult> => {
      const sold_at = soldAtFor(day)
      const items = rows.map((row) => ({ id: newId(), row }))
      const user = getQueueUser()
      const keepOnDevice = () => {
        if (!user) return false
        items.forEach((i) => addPending({ id: i.id, user_id: user, sold_at, row: i.row }))
        return true
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine && keepOnDevice()) return 'queued'

      const { error } = await supabase.from('sales').insert(items.map((i) => ({ ...i.row, id: i.id, sold_at })))
      if (!error) {
        await reload()
        return true
      }
      if (isNetworkError(error.message) && keepOnDevice()) return 'queued'
      setError(friendlyError(error.message))
      return false
    },
    [day, reload],
  )

  /** Suppression « douce » : la vente peut être récupérée avec restore(). */
  const softDelete = useCallback(
    async (id: string) => {
      const waiting = pending.find((p) => p.id === id)
      if (waiting) {
        removed.current.set(id, waiting)
        removePending(id)
        return true
      }

      // 1) suppression « douce » : la vente est marquée supprimée et peut être récupérée
      const soft = await supabase.from('sales').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id')
      if (!soft.error && (soft.data?.length ?? 0) > 0) {
        await reload()
        return true
      }
      if (soft.error && isNetworkError(soft.error.message)) {
        setError(friendlyError(soft.error.message))
        return false
      }
      // 2) secours : suppression définitive (colonne « deleted_at » absente, règle de base trop stricte…)
      const sale = saved.find((s) => s.id === id)
      const hard = await supabase.from('sales').delete().eq('id', id).select('id')
      if (!hard.error && (hard.data?.length ?? 0) > 0) {
        if (sale) erased.current.set(id, sale)
        await reload()
        return true
      }
      const reason = hard.error?.message ?? soft.error?.message
      setError(
        reason
          ? `Suppression impossible : ${friendlyError(reason)}`
          : "Suppression impossible : la base a refusé l'opération (vente introuvable ou droits insuffisants).",
      )
      return false
    },
    [pending, saved, run, reload],
  )

  const restore = useCallback(
    async (id: string) => {
      const waiting = removed.current.get(id)
      if (waiting) {
        removed.current.delete(id)
        addPending(waiting)
        return true
      }
      const gone = erased.current.get(id)
      if (gone) {
        // vente supprimée définitivement : on la recrée avec le même identifiant
        erased.current.delete(id)
        const { pending: _p, ...row } = gone
        return run(supabase.from('sales').insert(row))
      }
      return run(supabase.from('sales').update({ deleted_at: null }).eq('id', id))
    },
    [run],
  )

  /** Marque la vente comme payée en totalité. */
  const settle = useCallback((id: string) => run(supabase.from('sales').update({ amount_paid: null }).eq('id', id)), [run])

  return { sales, loading, error, clearError: () => setError(null), save, saveMany, softDelete, restore, settle }
}