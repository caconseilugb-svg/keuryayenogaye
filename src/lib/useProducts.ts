import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { friendlyError } from './errors'
import { DEFAULT_PRODUCTS, type NewProduct, type Product } from '../types'

/** Charge le catalogue ; à la toute première connexion, y insère les 10 produits par défaut. */
export function useProducts() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from('products').select('id,name,category,price,cost').order('name')
    if (error) {
      setError(friendlyError(error.message))
      setLoading(false)
      return
    }
    if (data.length === 0) {
      const { error: seedError } = await supabase.from('products').insert(DEFAULT_PRODUCTS)
      if (seedError) {
        setError(seedError.message)
      } else {
        const again = await supabase.from('products').select('id,name,category,price,cost').order('name')
        setProducts((again.data as Product[]) ?? [])
      }
    } else {
      setProducts(data as Product[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const add = useCallback(
    async (p: NewProduct) => {
      const { error } = await supabase.from('products').insert(p)
      if (error) throw new Error(error.message)
      await load()
    },
    [load],
  )

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('products').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await load()
    },
    [load],
  )

  return { products, loading, error, add, remove, reload: load }
}
