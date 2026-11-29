import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { fetchExpenses } from './queries'
import { friendlyError } from './errors'
import type { Expense, NewExpense } from '../types'

export function useExpenses(startDay: string, endDay: string) {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setExpenses(await fetchExpenses(startDay, endDay))
      setError(null)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
    setLoading(false)
  }, [startDay, endDay])

  useEffect(() => {
    reload()
  }, [reload])

  const add = useCallback(
    async (e: NewExpense) => {
      const { error } = await supabase.from('expenses').insert(e)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('expenses').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  return { expenses, loading, error, add, remove }
}
